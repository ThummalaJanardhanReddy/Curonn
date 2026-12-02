import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useMemo, useState, useEffect } from "react";
import { Alert } from "react-native";
import axiosClient from "../../../src/api/axiosClient";
import { SafeAreaView } from "react-native-safe-area-context";
import ApiRoutes from "../../../src/api/employee/employee";
import {
  FlatList,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  StatusBar as RNStatusBar,
  StatusBar,
  Platform,
} from "react-native";
import { images } from "../../../assets";
import BackButton from "../../shared/components/BackButton";
import TextInput from "../../shared/components/FormTextInput";
import commonStyles, { colors } from "../../shared/styles/commonStyles";
import {
  getResponsiveFontSize,
  getResponsiveImageSize,
  getResponsiveSpacing,
} from "../../shared/utils/responsive";
import { useUser } from "../../shared/context/UserContext";
import { useCart } from "../../shared/context/CartContext";
import CartIcon from "../../../assets/AppIcons/Curonn_icons/carticon.svg";
import SeacrchIcon from "../../../assets/AppIcons/Curonn_icons/search.svg";
import { fonts } from "@/app/shared/styles/fonts";
import { LinearGradient } from "expo-linear-gradient";
import { Item } from "react-native-paper/lib/typescript/components/Drawer/Drawer";
import { useFocusEffect } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
type ServiceType = "medcines";
interface Medicine {
  id: string;
  name: string;
  manufacturer: string;
  price: string;
  originalPrice: string;
  discount: string;
  image: string;
  inStock: boolean;
  description: string;
  rating: number;
  reviews: number;
  // API specific
  curonnPrice?: number;
  streepBoxPrice?: number;
  streepBoxQty?: string;
  totalPrice?: number;
  drugGroup?: string;
}

export default function MedicineListScreen() {
  // State for medicines fetched from API
  const params = useLocalSearchParams();
  const category = params.category;
  const search = params.search;
  const groupNameInParams = params.groupName as string | undefined;

  // Categorization of the current mode: Browse (by category/group) vs Search Entry
  const isBrowseMode =
    (!!groupNameInParams || !!params.categoryId || !!category) && !search;

  const [medicines, setMedicines] = useState<Medicine[]>([]);
  // Get drugGroup ONLY when we are in browse mode (not in global search mode)
  const drugGroup =
    isBrowseMode && (medicines?.length ?? 0) > 0
      ? (medicines[0]?.drugGroup ?? "")
      : "";
  const [searchQuery, setSearchQuery] = useState(
    (search as string) || (groupNameInParams as string) || "",
  );
  const { userData } = useUser();
  const {
    refreshCart,
    cartCount,
    cartItems,
    addItem,
    updateQuantity,
    removeItem,
  } = useCart();

  // Sync searchQuery state when search param changes
  useEffect(() => {
    if (search !== undefined) {
      setSearchQuery(search as string);
    } else if (groupNameInParams !== undefined) {
      setSearchQuery(groupNameInParams as string);
    }
  }, [search, groupNameInParams]);

  useFocusEffect(
    useCallback(() => {
      refreshCart();
      // if (Platform.OS === "android") {
      //   const timeout = setTimeout(() => {
      //     RNStatusBar.setBackgroundColor("#ffffff", true);
      //   }, 400);
      //   return () => clearTimeout(timeout);
      // }
    }, [refreshCart]),
  );

  // Per-item loading state to prevent duplicate rapid clicks
  const [cartLoading, setCartLoading] = useState<{ [key: string]: boolean }>(
    {},
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [hasMore, setHasMore] = useState(true);

  const group = groupNameInParams;

  // Map API item to our UI model
  const mapApiToMedicine = (item: any): Medicine => {
    // Sanitize prices by removing currency symbols and non-numeric characters
    const sanitizePrice = (val: any) => {
      if (val === null || val === undefined) return 0;
      const str = val.toString().replace(/[^0-9.]/g, "");
      const num = parseFloat(str);
      return isNaN(num) ? 0 : num;
    };

    const curPrice = sanitizePrice(
      item.curonnPrice ?? item.offerPrice ?? item.totalPrice ?? 0,
    );
    const original = sanitizePrice(
      item.streepBoxPrice ?? item.originalPrice ?? 0,
    );
    const medId = (
      item.id ??
      item.medicineMasterId ??
      item.medicineId ??
      Math.random().toString()
    ).toString();
    const medName =
      item.medicineName ?? item.name ?? item.drugName ?? "Unknown";
    const desc = item.streepBoxQty ?? item.shortDescription ?? "";
    const groupName = item.drugGroup ?? item.groupName ?? "";
    const imgProp = item.imageUrl ?? item.image ?? "";

    // Handle Google Drive links to make them direct image URLs
    let imgUrl = imgProp;
    if (imgUrl.includes("drive.google.com")) {
      const match = imgUrl.match(/(?:\/d\/|id=)([a-zA-Z0-9_-]+)/);
      if (match && match[1]) {
        imgUrl = `https://drive.google.com/thumbnail?id=${match[1]}&sz=w400`;
      }
    }

    return {
      id: medId,
      name: medName,
      manufacturer: item.manufacturer ?? item.brand ?? "",
      price: `₹${curPrice}`,
      originalPrice: original ? `₹${original}` : "",
      discount: item.discount ?? item.discountText ?? "",
      image: imgUrl,
      inStock: item.instock ?? item.inStock ?? item.available ?? true,
      description: desc,
      rating: item.rating ?? 0,
      reviews: item.reviews ?? 0,
      curonnPrice: curPrice,
      streepBoxPrice: original,
      streepBoxQty: desc,
      totalPrice: curPrice,
      drugGroup: groupName,
    };
  };

  const loadMedicines = async (opts?: { reset?: boolean }) => {
    const groupName =
      group || (category ? category.toString().replace(/-/g, " ") : "");
    const currentPage = opts?.reset ? 1 : page;

    try {
      setLoading(true);
      setError(null);

      let url = "";
      // Only treat searchQuery as a user-level filter if it's NOT just the breadcrumb group name
      const isCustomSearch = !!searchQuery && searchQuery !== groupNameInParams;

      if (isCustomSearch) {
        if (groupName) {
          // Filter within group
          url = ApiRoutes.MedicalOrders.getMedicinesByGroup(
            groupName,
            currentPage,
            pageSize,
            searchQuery,
          );
        } else {
          // Global search
          url = ApiRoutes.MedicalOrders.getAllMedicines(
            currentPage,
            pageSize,
            searchQuery,
          );
        }
      } else {
        if (groupName) {
          // Regular group fetch (includes case where searchQuery === groupNameInParams)
          url = ApiRoutes.MedicalOrders.getMedicinesByGroup(
            groupName,
            currentPage,
            pageSize,
          );
        } else if (searchQuery) {
          // Global list fetch with searchQuery (if no group)
          url = ApiRoutes.MedicalOrders.getAllMedicines(
            currentPage,
            pageSize,
            searchQuery,
          );
        } else {
          // Basic list fetch
          url = ApiRoutes.MedicalOrders.getAllMedicines(currentPage, pageSize);
        }
      }

      const res: any = await axiosClient.get(url);

      // Handle different response structures
      let list: any[] = [];
      if (Array.isArray(res)) {
        list = res;
      } else if (res?.data?.items) {
        list = res.data.items;
      } else if (res?.items) {
        list = res.items;
      } else if (res?.data) {
        list = Array.isArray(res.data) ? res.data : [];
      }

      const mapped = list.map(mapApiToMedicine);

      setMedicines((prev) =>
        currentPage === 1 ? mapped : [...prev, ...mapped],
      );
      setHasMore(mapped.length >= pageSize);
      if (opts?.reset) setPage(1);
    } catch (err: any) {
      setError(err?.message || "Failed to load medicines");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
    loadMedicines({ reset: true });
  }, [category, groupNameInParams, searchQuery]);

  useEffect(() => {
    if (page === 1) return;
    loadMedicines();
  }, [page]);

  const filteredMedicines = useMemo(() => {
    // If search is just the breadcrumb group name, don't filter the group's results locally
    const isCustomSearch = !!searchQuery && searchQuery !== groupNameInParams;
    if (!isCustomSearch) return medicines;

    return medicines.filter(
      (medicine) =>
        medicine.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        medicine.manufacturer
          .toLowerCase()
          .includes(searchQuery.toLowerCase()) ||
        medicine.description.toLowerCase().includes(searchQuery.toLowerCase()),
    );
  }, [medicines, searchQuery, groupNameInParams]);

  const handleBack = useCallback(() => {
    router.back();
  }, []);

  const handleIncrement = useCallback(
    async (medicine: Medicine) => {
      const medicineId = medicine.id;
      if (cartLoading[medicineId]) return;

      setCartLoading((prev) => ({ ...prev, [medicineId]: true }));
      try {
        const itemInCart = cartItems.find((i) => i.id === medicineId);
        if (itemInCart) {
          if (itemInCart.cartId) {
            await updateQuantity(
              itemInCart.cartId,
              itemInCart.quantity + 1,
              medicineId,
            );
          } else {
            await addItem(medicine, 1);
          }
        } else {
          await addItem(medicine, 1);
        }
      } finally {
        setCartLoading((prev) => ({ ...prev, [medicineId]: false }));
      }
    },
    [cartItems, cartLoading, addItem, updateQuantity],
  );

  const handleDecrement = useCallback(
    async (medicineId: string) => {
      if (cartLoading[medicineId]) return;
      setCartLoading((prev) => ({ ...prev, [medicineId]: true }));
      try {
        const itemInCart = cartItems.find((i) => i.id === medicineId);
        if (!itemInCart) return;

        if (itemInCart.quantity > 1) {
          if (itemInCart.cartId) {
            await updateQuantity(
              itemInCart.cartId,
              itemInCart.quantity - 1,
              medicineId,
            );
          }
        } else {
          if (itemInCart.cartId) {
            await removeItem(itemInCart.cartId, medicineId);
          }
        }
      } finally {
        setCartLoading((prev) => ({ ...prev, [medicineId]: false }));
      }
    },
    [cartItems, cartLoading, updateQuantity, removeItem],
  );

  const getCategoryTitle = useCallback(() => {
    switch (category) {
      case "vitamins-supplements":
        return "Vitamins & Supplements";
      case "pain-relief":
        return "Pain Relief";
      case "skin-hair-care":
        return "Skin & Hair Care";
      case "sexual-wellness":
        return "Sexual Wellness";
      case "digestive-health":
        return "Digestive Health";
      case "diabetes-care":
        return "Diabetes Care";
      default:
        return "Medicines";
    }
  }, [category]);

  const renderMedicineCard = useCallback(
    ({ item }: { item: Medicine }) => {
      // console.log('Rendering medicine:', item.id);
      const itemInCart = cartItems.find((i) => i.id === item.id);
      const quantity = itemInCart?.quantity || 0;
      const isInCart = quantity > 0;

      const displayPrice = item.curonnPrice ?? item.totalPrice ?? 0;
      const displayOriginal = item.streepBoxPrice ?? 0;

      return (
        <View style={styles.medicineCardLarge}>
          <View style={styles.cardRow}>
            <View style={styles.imageColumn}>
              <TouchableOpacity
                onPress={() =>
                  router.push({
                    pathname: "/viewdetails",
                    params: {
                      id: item.id,
                      type: "medicine",
                    },
                  })
                }
              >
                {item.image ? (
                  <Image
                    source={{ uri: item.image }}
                    style={styles.cardImage}
                  />
                ) : (
                  <View
                    style={[styles.cardImage, { backgroundColor: "#f5f5f5" }]}
                  />
                )}
              </TouchableOpacity>
              <View style={styles.imagePriceContainer}>
                {displayOriginal && displayOriginal > displayPrice ? (
                  <Text style={styles.imageOriginalPrice}>
                    ₹{displayOriginal}
                  </Text>
                ) : null}
                <Text style={styles.imagePrice}>₹{displayPrice}</Text>
              </View>
            </View>

            <View style={styles.cardBody}>
              <Text style={styles.cardTitle} numberOfLines={2}>
                {item.name}
              </Text>
              <Text style={styles.cardSubtitle} numberOfLines={1}>
                {item.streepBoxQty}
              </Text>

              <View style={styles.actionUnderSubtitle}>
                {!item.inStock ? (
                  <View style={styles.outOfStockPill}>
                    <Text style={styles.outOfStockText}>Out of Stock</Text>
                  </View>
                ) : isInCart ? (
                  <View style={styles.quantityPill}>
                    <TouchableOpacity onPress={() => handleDecrement(item.id)}>
                      <Text style={styles.quantitySign}>-</Text>
                    </TouchableOpacity>
                    <Text style={styles.quantityNumber}>{quantity}</Text>
                    <TouchableOpacity onPress={() => handleIncrement(item)}>
                      <Text style={styles.quantitySign}>+</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={styles.addPill}
                    onPress={() => handleIncrement(item)}
                  >
                    <Text style={styles.addPillText}>Add to Cart</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>
        </View>
      );
    },
    [cartItems, handleIncrement, handleDecrement],
  );

  // Removed redundant getTotalCartItems as we use cartCount from useCart()

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#ffffff" }}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <TouchableOpacity onPress={() => router.back()}>
              <Ionicons name="arrow-back" size={24} color="#000" />
            </TouchableOpacity>

            <Text style={styles.headerTitle}>{getCategoryTitle()}</Text>
          </View>

          {/* <View style={styles.headerLeft}>
            <BackButton
              title={getCategoryTitle()}
              onPress={handleBack}
              style={styles.backButton}
              textStyle={styles.headerTitle}
              arrowColor={colors.black}
            />
          </View> */}
          <View style={styles.headerRight}>
            <TouchableOpacity
              style={styles.cartButton}
              onPress={() => router.push("/cart" as unknown as any)}
            >
              {/* <Image source={images.icons.cart} style={styles.cartIcon} /> */}
              <CartIcon style={styles.cartIcon} width={15} height={15} />
              {cartCount > 0 && (
                <View style={styles.cartBadge}>
                  <Text style={styles.cartBadgeText}>{cartCount}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>

        <View
          style={{
            paddingHorizontal: 20,
            paddingTop: 5,
            paddingBottom: 5,
          }}
        >
          {/* Search Field */}
          <View style={styles.searchContainer}>
            <View style={styles.searchInputContainer}>
              <SeacrchIcon width={18} height={18} style={styles.searchIcon} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search for Medicine"
                placeholderTextColor="#A0A0A0"
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity
                  style={styles.clearButton}
                  onPress={() => {
                    if (groupNameInParams) {
                      handleBack();
                    } else {
                      setSearchQuery("");
                    }
                  }}
                >
                  <Image
                    source={images.icons.close}
                    style={styles.clearIcon}
                    resizeMode="contain"
                  />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Show drugGroup title ONLY when browsing a category and NOT actively searching */}
          {isBrowseMode && !searchQuery && drugGroup ? (
            <Text style={styles.dragtitle}>{drugGroup}</Text>
          ) : null}
        </View>
        {/* Medicines List */}
        <FlatList
          style={{ flex: 1, backgroundColor: colors.bg_rest }}
          data={filteredMedicines}
          renderItem={renderMedicineCard}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.medicinesList}
          showsVerticalScrollIndicator={false}
        />

        {/* Continue button fixed at bottom */}
        <View style={styles.continueContainer}>
          <TouchableOpacity
            style={styles.continueButton}
            onPress={() => router.push("/cart" as unknown as any)}
          >
            <Text style={styles.continueButtonText}>Continue</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.bg_rest,
    // ...commonStyles.containercontent_layout,
    flex: 1,
    //backgroundColor: colors.white,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: getResponsiveSpacing(20),
    paddingVertical: getResponsiveSpacing(5),
    borderBottomWidth: 1,
    borderBottomColor: "#ddd",
    backgroundColor: "#fff",
    height: 56,
  },

  headerLeft: {
    flexDirection: "row",
    color: colors.black,
  },
  headerRight: {
    alignItems: "center",
    justifyContent: "center",
  },
  backButton: {
    alignSelf: "flex-start",
    color: colors.black,
  },
  headerTitle: {
    fontWeight: "700",
    fontSize: getResponsiveFontSize(16),
    color: colors.black,
    marginLeft: 8,
  },
  cartButton: {
    padding: getResponsiveSpacing(3),
    backgroundColor: "#FED8EC",
    width: getResponsiveSpacing(30),
    height: getResponsiveSpacing(30),
    borderRadius: getResponsiveSpacing(15),
    justifyContent: "center",
    alignItems: "center",
  },
  cartIcon: {
    ...getResponsiveImageSize(28, 28),
  },
  cartBadge: {
    position: "absolute",
    top: getResponsiveSpacing(-8),
    right: getResponsiveSpacing(-2),
    backgroundColor: "#FF4444",
    borderRadius: getResponsiveSpacing(10),
    minWidth: getResponsiveSpacing(20),
    height: getResponsiveSpacing(20),
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: getResponsiveSpacing(4),
  },
  cartBadgeText: {
    color: "#fff",
    fontSize: getResponsiveFontSize(9),
    fontFamily: fonts.bold,
  },
  searchContainer: {
    marginBottom: 5,
  },
  searchInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    backgroundColor: "#fff",
    paddingHorizontal: 12,
    paddingVertical: 4,
    height: 40,
    marginTop: 5,
  },
  searchIcon: {
    ...getResponsiveImageSize(20, 20),
    marginRight: getResponsiveSpacing(8),
    tintColor: "#999",
  },
  searchInput: {
    flex: 1,
    fontSize: 12,
    paddingVertical: 4,
    color: "#000",
    paddingTop: 4,
    fontFamily: fonts.regular,
  },
  content: {
    marginHorizontal: getResponsiveSpacing(20),
  },
  dragtitle: {
    fontWeight: "700",
    fontSize: getResponsiveFontSize(16),
    color: "#3B2032",
    marginTop: getResponsiveSpacing(15),
    marginBottom: getResponsiveSpacing(5),
  },
  clearButton: {
    padding: getResponsiveSpacing(4),
    marginLeft: getResponsiveSpacing(8),
  },
  clearIcon: {
    width: 20,
    height: 20,
    tintColor: colors.black,
  },
  medicinesList: {
    paddingBottom: getResponsiveSpacing(160),
    paddingHorizontal: getResponsiveSpacing(20),
    paddingTop: 10,
  },
  medicineCard: {
    backgroundColor: "#fff",
    borderRadius: getResponsiveSpacing(12),
    padding: getResponsiveSpacing(12),
    marginBottom: getResponsiveSpacing(12),
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
  },
  /* Large card to match design */
  medicineCardLarge: {
    backgroundColor: "#fff",
    borderRadius: getResponsiveSpacing(12),
    padding: getResponsiveSpacing(16),
    paddingBottom: getResponsiveSpacing(8),
    marginBottom: getResponsiveSpacing(10),
    borderWidth: 1,
    borderColor: "#DBDBDB",
    paddingTop: 5,
    // elevation: 2,
    // shadowColor: '#000',
    // shadowOffset: { width: 0, height: 6 },
    // shadowOpacity: 0.06,
    // shadowRadius: 10,
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  cardImage: {
    //...getResponsiveImageSize(54, 54),
    borderRadius: getResponsiveSpacing(8),
    marginRight: getResponsiveSpacing(12),
    backgroundColor: "#fff",
    height: getResponsiveSpacing(54),
    minWidth: getResponsiveSpacing(54),
  },
  cardBody: {
    flex: 1,
    alignSelf: "flex-start",
    // borderWidth: 1,
    // borderColor: '#DBDBDB',
    paddingTop: 5,
    gap: 4
  },
  cardTitle: {
    fontSize: getResponsiveFontSize(13),
    color: colors.primaryText,
    marginBottom: getResponsiveSpacing(0),
    fontWeight: "700",
  },
  cardSubtitle: {
    fontSize: getResponsiveFontSize(12),
    color: colors.primaryText,
    fontFamily: fonts.regular,
  },
  cardBottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: getResponsiveSpacing(12),
  },
  cardOriginalPrice: {
    fontSize: getResponsiveFontSize(12),
    color: "#999",
    textDecorationLine: "line-through",
  },
  cardPrice: {
    fontSize: getResponsiveFontSize(16),
    color: "#E04F85",
    fontWeight: "700",
    marginTop: getResponsiveSpacing(4),
  },
  cardAction: {
    marginLeft: getResponsiveSpacing(12),
  },
  actionUnderSubtitle: {
    marginTop: getResponsiveSpacing(12),
    alignItems: "flex-start",
  },
  imageColumn: {
    width: getResponsiveSpacing(80),
    alignItems: "center",
    marginRight: getResponsiveSpacing(12),
  },
  imagePriceContainer: {
    marginTop: getResponsiveSpacing(8),
    alignItems: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 3
  },
  imageOriginalPrice: {
    fontSize: getResponsiveFontSize(12),
    color: "#887f8b",
    textDecorationLine: "line-through",
    textDecorationStyle: "solid",
    // marginRight: getResponsiveSpacing(4),
    fontFamily: fonts.regular,
  },
  imagePrice: {
    fontSize: getResponsiveFontSize(12),
    color: colors.primary,
    fontFamily: fonts.bold,
    // marginLeft: 2,
  },
  quantityPill: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: getResponsiveSpacing(20),
    borderWidth: 1,
    borderColor: colors.primary,
    paddingHorizontal: getResponsiveSpacing(10),
    paddingVertical: getResponsiveSpacing(3),
    paddingBottom: getResponsiveSpacing(2),
  },
  quantitySign: {
    color: colors.primary,
    fontSize: getResponsiveFontSize(15),
    paddingHorizontal: getResponsiveSpacing(8),
  },
  quantityNumber: {
    color: colors.primary,
    fontSize: getResponsiveFontSize(14),
    fontWeight: "500",
    fontFamily: fonts.regular,
  },
  addPill: {
    // backgroundColor: colors.primary,
    alignItems: 'center',
    borderColor: colors.primary,
    borderWidth:1,
    borderRadius: getResponsiveSpacing(20),
    paddingHorizontal: getResponsiveSpacing(14),
    paddingVertical: getResponsiveSpacing(6),
    // paddingBottom: getResponsiveSpacing(5),
  },
  addPillText: {
    color: colors.primary,
    fontSize: getResponsiveFontSize(12),
    fontWeight: "500",
    fontFamily: fonts.regular,
  },
  outOfStockPill: {
    alignItems: "center",
    borderColor: "#cccccc",
    borderWidth: 1,
    borderRadius: getResponsiveSpacing(20),
    paddingHorizontal: getResponsiveSpacing(14),
    paddingVertical: getResponsiveSpacing(6),
  },
  outOfStockText: {
    color: "#999999",
    fontSize: getResponsiveFontSize(12),
    fontWeight: "500",
    fontFamily: fonts.regular,
  },
  medicineInfo: {
    flexDirection: "row",
    marginBottom: getResponsiveSpacing(8),
  },
  medicineImage: {
    ...getResponsiveImageSize(60, 60),
    borderRadius: getResponsiveSpacing(8),
    marginRight: getResponsiveSpacing(12),
  },
  // compact row layout for list items
  medicineInfoRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  medicineImageSmall: {
    ...getResponsiveImageSize(72, 72),
    borderRadius: getResponsiveSpacing(8),
    marginRight: getResponsiveSpacing(12),
  },
  medicineDetailsSmall: {
    flex: 1,
    justifyContent: "center",
  },
  medicineNameSmall: {
    fontSize: getResponsiveFontSize(14),
    fontWeight: "700",
    color: "#3B2032",
  },
  descriptionSmall: {
    fontSize: getResponsiveFontSize(12),
    color: "#7A6B78",
    marginTop: getResponsiveSpacing(4),
  },
  priceRow: {
    marginTop: getResponsiveSpacing(6),
  },
  priceLarge: {
    fontSize: getResponsiveFontSize(16),
    fontWeight: "700",
    color: "#E04F85",
  },
  originalPriceSmall: {
    fontSize: getResponsiveFontSize(12),
    color: "#999",
    textDecorationLine: "line-through",
  },
  actionRight: {
    marginLeft: getResponsiveSpacing(8),
    alignItems: "flex-end",
    justifyContent: "center",
  },
  quantityContainerSmall: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: getResponsiveSpacing(20),
    paddingHorizontal: getResponsiveSpacing(6),
    paddingVertical: getResponsiveSpacing(4),
    borderWidth: 1,
    borderColor: colors.primary,
  },
  quantityButtonSmall: {
    width: getResponsiveSpacing(28),
    height: getResponsiveSpacing(28),
    borderRadius: getResponsiveSpacing(14),
    backgroundColor: "transparent",
    borderWidth: 0,
    justifyContent: "center",
    alignItems: "center",
  },
  quantityTextSmall: {
    color: colors.primary,
    fontSize: getResponsiveFontSize(14),
    fontWeight: "600",
    marginHorizontal: getResponsiveSpacing(8),
  },
  addToCartButtonSmall: {
    backgroundColor: colors.primary,
    borderRadius: getResponsiveSpacing(20),
    paddingHorizontal: getResponsiveSpacing(12),
    paddingVertical: getResponsiveSpacing(8),
  },
  addToCartButtonTextSmall: {
    color: "#fff",
    fontSize: getResponsiveFontSize(12),
    fontWeight: "600",
  },
  medicineDetails: {
    flex: 1,
  },
  medicineName: {
    fontSize: getResponsiveFontSize(14),
    fontWeight: "bold",
    color: "#333",
    marginBottom: getResponsiveSpacing(2),
  },
  manufacturer: {
    fontSize: getResponsiveFontSize(12),
    color: colors.primary,
    marginBottom: getResponsiveSpacing(2),
  },
  description: {
    fontSize: getResponsiveFontSize(10),
    color: "#666",
    marginBottom: getResponsiveSpacing(4),
  },
  priceContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  price: {
    fontSize: getResponsiveFontSize(14),
    fontWeight: "bold",
    color: "#333",
    marginRight: getResponsiveSpacing(6),
  },
  originalPrice: {
    fontSize: getResponsiveFontSize(12),
    color: "#999",
    textDecorationLine: "line-through",
    marginRight: getResponsiveSpacing(6),
  },
  discountBadge: {
    backgroundColor: "#4CAF50",
    paddingHorizontal: getResponsiveSpacing(4),
    paddingVertical: getResponsiveSpacing(1),
    borderRadius: getResponsiveSpacing(3),
  },
  discountText: {
    fontSize: getResponsiveFontSize(8),
    color: "#fff",
    fontWeight: "bold",
  },
  actionContainer: {
    alignItems: "flex-end",
  },
  addToCartButton: {
    backgroundColor: colors.primary,
    borderRadius: getResponsiveSpacing(20),
    paddingHorizontal: getResponsiveSpacing(16),
    paddingVertical: getResponsiveSpacing(8),
  },
  addToCartButtonText: {
    color: "#fff",
    fontSize: getResponsiveFontSize(12),
    fontWeight: "600",
  },
  quantityContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: getResponsiveSpacing(20),
    paddingHorizontal: getResponsiveSpacing(8),
    paddingVertical: getResponsiveSpacing(4),
    borderWidth: 1,
    borderColor: colors.primary,
  },
  quantityButton: {
    width: getResponsiveSpacing(28),
    height: getResponsiveSpacing(28),
    borderRadius: getResponsiveSpacing(14),
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: colors.primary,
    justifyContent: "center",
    alignItems: "center",
  },
  quantityButtonText: {
    color: colors.primary,
    fontSize: getResponsiveFontSize(16),
    fontWeight: "bold",
  },
  quantityText: {
    color: colors.primary,
    fontSize: getResponsiveFontSize(14),
    fontWeight: "600",
    marginHorizontal: getResponsiveSpacing(12),
    minWidth: getResponsiveSpacing(20),
    textAlign: "center",
  },
  continueContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#ffffff",
    borderTopWidth: 1,
    borderTopColor: "#E0E0E0",
    paddingTop: getResponsiveSpacing(15),
    paddingBottom: Platform.OS === "ios" ? 25 : 15,
    alignItems: "center",
  },
  continueButton: {
    width: "90%",
    backgroundColor: colors.primary,
    borderRadius: getResponsiveSpacing(30),
    paddingVertical: getResponsiveSpacing(10),
    alignItems: "center",
    justifyContent: "center",
    fontWeight: "700",
    fontSize: getResponsiveFontSize(15),
    // elevation: 4,
  },
  continueButtonText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: getResponsiveFontSize(15),
  },
});
