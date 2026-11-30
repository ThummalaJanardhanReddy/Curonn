import { colors } from "@/app/shared/styles/commonStyles";
import {
  getResponsiveFontSize,
  getResponsiveSpacing,
} from "@/app/shared/utils/responsive";
import CartItemsList from "@/app/shared/components/CartItemsList";
import NativeDatePickerModal from "@/app/shared/components/NativeDatePickerModal";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Image,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { images } from "../../../assets";
import PrimaryButton from "../../shared/components/PrimaryButton";
import SelectPatientModal from "../../shared/components/SelectPatientModal";
import Toast from "../../shared/components/Toast";
import {
  orderManager,
  PatientDetails,
  ServiceAddress,
} from "../../shared/utils/orderManager";
import LocationSelection from "../location/location-selection";
import AddressSelection from "../address/address-selection";
import { useUser } from "../../shared/context/UserContext";
import { useCart } from "../../shared/context/CartContext";
// import RazorpayCheckout from "../../shared/components/RazorpayCheckout";
import axiosClient from "@/src/api/axiosClient";
import ApiRoutes from "@/src/api/employee/employee";
import RazorpayPaymentScreen, {
  IS_RAZORPAY_LIVE_MODE,
} from "../razorpay/RazorpayPaymentScreen";
import { fonts } from "@/app/shared/styles/fonts";
import { useUserStore } from "@/src/store/UserStore";
import dayjs from "dayjs";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
// Guarded access to expo-router's useSearchParams hook (for medicine flow).
let maybeUseSearchParams: any = null;
try {
  const rr = require("expo-router");
  maybeUseSearchParams =
    rr && typeof rr.useSearchParams === "function" ? rr.useSearchParams : null;
} catch (e) {
  maybeUseSearchParams = null;
}

type ServiceType =
  | "lab-test"
  | "health-checks"
  | "scans"
  | "ambulance"
  | "wellness";

export default function BookingScreen() {
  const params = useLocalSearchParams<{
    serviceName?: string;
    servicePrice?: string;
    isAtHome?: string;
    masterId?: string;
    type?: string;
    reportTime?: string;
    duration?: string;
    selectedDiagCenter?: string;
    selectedDate?: string;
    selectedTimeSlot?: string;
  }>();
  const serviceName = params.serviceName ?? "";
  const servicePrice = Number(params.servicePrice ?? 0);
  const isAtHome = params.isAtHome === "true";
  const masterId = params.masterId ? Number(params.masterId) : undefined;
  const type = params.type as ServiceType | undefined;
  const reportTime = params.reportTime;
  const duration = params.duration;
  const selectedDiagCenter = params.selectedDiagCenter
    ? JSON.parse(params.selectedDiagCenter)
    : undefined;
  const propSelectedDate = params.selectedDate
    ? new Date(params.selectedDate)
    : undefined;
  const propSelectedTimeSlot = params.selectedTimeSlot ?? "";

  console.log(
    "🚀 BookingScreen Rendered - type:",
    type,
    "service:",
    serviceName,
  );
  if (type === "scans") {
    console.log("[BookingScreen] selectedDiagCenter:", selectedDiagCenter);
  }
  // ─── Shared context ────────────────────────────────────────────────
  const { userData: userDataFromHook } = useUser();
  const [userData, setUserData] = useState<any>(null);
  const insets = useSafeAreaInsets();

  const { restoreUserData, user } = useUserStore();
  useEffect(() => {
    restoreUserData();
  }, []);

  const effectiveUserData = userData ?? userDataFromHook;
  const patientId = Number(effectiveUserData?.e_id || user?.eId);

  // Fetch employee data and assign to userData
  useEffect(() => {
    if (!patientId) return;
    axiosClient
      .get(ApiRoutes.Employee.getById(patientId))
      .then((response) => {
        const pdata = response?.data ?? response;
        // console.log("Fetched employee data for booking screen:", pdata);
        setUserData(pdata);
      })
      .catch(() => setUserData(null));
  }, [patientId]);

  // ─── Medicine-flow flag (parsed from search params / global) ───────
  const [isFromMedicalFlag, setIsFromMedicalFlag] = useState(false);
  const { cartItems, updateQuantity, removeItem } = useCart();
  // ─── Shared state ──────────────────────────────────────────────────
  const [selectedDate, setSelectedDate] = useState<Date | null>(
    propSelectedDate || null,
  );
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState(
    propSelectedTimeSlot || "",
  );
  // ...existing code...
  // Edit mode state for relation form
  const [isEditMode, setIsEditMode] = useState(false);
  // Track the member being edited (if any)
  const [editingMember, setEditingMember] = useState<any>(null);

  const [patientType, setPatientType] = useState("self");
  const [fullName, setFullName] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [relationPatientId, setrelationPatientId] = useState("");
  const [showRelationDropdown, setShowRelationDropdown] = useState(false);
  const [showGenderDropdown, setShowGenderDropdown] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  // Wellness: Select Patient Modal
  const [showSelectPatientModal, setShowSelectPatientModal] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<any>(null);
  const [familyMembers, setFamilyMembers] = useState<any[]>([]);

  // ─── Lab-test flow state ───────────────────────────────────────────
  // Only use field-specific errors for relation, fullName, age, gender in LAB flow
  // All other errors (address, date, timeSlot) use a string
  const [errors, setErrors] = useState("");
  const [fieldErrors, setFieldErrors] = useState({
    relation: "",
    fullName: "",
    age: "",
    gender: "",
  });
  const [isTodayAvailable, setIsTodayAvailable] = useState(true);
  const [discountPercent, setDiscountPercent] = useState(10);
  const discountAmount = Math.round((servicePrice * discountPercent) / 100);
  const totalAmount = servicePrice - discountAmount;

  const [statusId, setStatusId] = useState<number>(0);
  const [razorpayOrderId, setRazorpayOrderId] = useState("");
  const [showConfirmExit, setShowConfirmExit] = useState(false);
  const [loading, setLoading] = useState(false);
  const [addressVisible, setAddressVisible] = useState(false);
  const [locationModalVisible, setLocationModalVisible] = useState(false);
  const [editAddressId, setEditAddressId] = useState<number | null>(null);
  const [savedAddresses, setSavedAddresses] = useState<any[]>([]);
  const [addressCount, setAddressCount] = useState(0);
  // Unified address state (shared by both flows)
  const [selectedLocation, setSelectedLocation] = useState<{
    addressId: number;
    address: string;
    houseNumber: string;
    landmark: string;
    nickname: string;
  } | null>(null);
  // Lab-test: dynamic relation types from API
  const [labRelationTypes, setLabRelationTypes] = useState<
    { masterDataId: number; name: string }[]
  >([]);
  const [selectedRelation, setSelectedRelation] = useState<{
    masterDataId: number;
    name: string;
  } | null>(null);
  // Lab-test toast has type
  const [showToastLab, setShowToastLab] = useState(false);
  const [toastMessageLab, setToastMessageLab] = useState<{
    title: string;
    subtitle: string;
    type: "success" | "error";
  }>({ title: "", subtitle: "", type: "success" });

  // ─── Medicine flow state ───────────────────────────────────────────
  const [relationType, setRelationType] = useState("");
  const [showToastMed, setShowToastMed] = useState(false);
  const [toastMessageMed, setToastMessageMed] = useState({
    title: "",
    subtitle: "",
    type: "success" as "success" | "error",
  });

  // ─── Shared constants ──────────────────────────────────────────────
  const genderOptions = ["Male", "Female", "Other"];
  // Lab-test time slots
  const labTimeSlots = [
    "07:00 AM - 08:00 AM",
    "08:00 AM - 09:00 AM",
    "09:00 AM - 10:00 AM",
    "10:00 AM - 11:00 AM",
  ];

  //const userdetails: PatientDetails = orderManager.getPatientDetails();

  // Lab-test date format: YYYY-MM-DD
  // API format: YYYY-MM-DD
  const formatDateLab = (date: Date) => {
    const day = date.getDate().toString().padStart(2, "0");
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const year = date.getFullYear();
    return `${year}-${month}-${day}`;
  };

  // Display format: DD-MM-YYYY
  const displayDateLab = (date: Date) => {
    const day = date.getDate().toString().padStart(2, "0");
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  };

  // Helper to get end time of slot
  function getSlotEndTime(slot: string): Date {
    const [, end] = slot.split("-");
    const [endTime, endPeriod] = end.trim().split(" ");
    let [hour, minute] = endTime.split(":");
    hour = String((Number(hour) % 12) + (endPeriod === "PM" ? 12 : 0));
    const now = new Date();
    const slotDate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      Number(hour),
      Number(minute),
    );
    return slotDate;
  }

  // Check if today is available
  useEffect(() => {
    const now = new Date();
    // Find latest slot end time
    const latestSlotEnd = labTimeSlots.reduce(
      (latest, slot) => {
        const end = getSlotEndTime(slot);
        return end > latest ? end : latest;
      },
      new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0),
    );
    setIsTodayAvailable(now < latestSlotEnd);
  }, []);

  // Medicine time slots
  const medTimeSlots = [
    "09:00 AM - 10:00 AM",
    "10:00 AM - 11:00 AM",
    "11:00 AM - 12:00 PM",
    "02:00 PM - 03:00 PM",
    "03:00 PM - 04:00 PM",
    "04:00 PM - 05:00 PM",
  ];

  // Medicine static relation types

  // ═══════════════════════════════════════════════════════════════════
  // LAB-TEST FLOW EFFECTS & HELPERS (only when isFromMedicalFlag === false)
  // ═══════════════════════════════════════════════════════════════════

  // Fetch discount percent from Employee API
  useEffect(() => {
    if (isFromMedicalFlag) return;
    async function fetchDiscount() {
      try {
        if (!patientId) return;
        const res: any = await axiosClient.get(
          ApiRoutes.Employee.getById(patientId),
        );
        console.log("Fetched employee details for discount:", res);
        if (res && typeof res === "object") {
          let discount = 0;
          if (type === "lab-test") {
            discount =
              typeof res.discountLabOrder === "number" &&
              res.discountLabOrder != null
                ? res.discountLabOrder
                : 0;
          } else if (type === "health-checks") {
            discount =
              typeof res.discountLabPackage === "number" &&
              res.discountLabPackage != null
                ? res.discountLabPackage
                : 0;
          } else if (type === "scans") {
            discount =
              typeof res.discountScanXray === "number" &&
              res.discountScanXray != null
                ? res.discountScanXray
                : 0;
          } else if (type === "ambulance") {
            discount =
              typeof res.discountAmbulanceService === "number" &&
              res.discountAmbulanceService != null
                ? res.discountAmbulanceService
                : 0;
          } else if (type !== "wellness") {
            discount =
              typeof res.discountMedicineOrder === "number" &&
              res.discountMedicineOrder != null
                ? res.discountMedicineOrder
                : 0;
          }
          setDiscountPercent(discount);
          console.log(`Applied discount for ${type}:`, discount, "%");
        }
      } catch (e) {
        console.error("Failed to fetch discount percent", e);
      }
    }
    fetchDiscount();
  }, [patientId, type, isFromMedicalFlag]);

  // Fetch statusId for 'Requested' from MasterData API (categoryId=7)
  useEffect(() => {
    const fetchStatusId = async () => {
      try {
        const response: any = await axiosClient.get(
          ApiRoutes.Master.getmasterdata(7),
        );
        let status = 0;
        if (Array.isArray(response)) {
          const requested = response.find(
            (item: any) => item.name === "Requested" && item.isActive,
          );
          if (requested) status = requested.masterDataId;
        } else if (response.isSuccess && Array.isArray(response.data)) {
          const requested = response.data.find(
            (item: any) => item.name === "Requested" && item.isActive,
          );
          if (requested) status = requested.masterDataId;
        }
        setStatusId(status);
      } catch (error) {
        console.error("Failed to fetch statusId for Requested", error);
      }
    };
    fetchStatusId();
  }, [isFromMedicalFlag]);

  // Fetch relationship types from MasterData API (categoryId=5)
  useEffect(() => {
    const fetchRelationTypes = async () => {
      try {
        const response: any = await axiosClient.get(
          ApiRoutes.Master.getmasterdata(5),
        );
        if (Array.isArray(response)) {
          const filtered = response
            .filter((item: any) => item.isActive)
            .map((item: any) => ({
              masterDataId: item.masterDataId,
              name: item.name,
            }));
          setLabRelationTypes(filtered);
        } else if (response.isSuccess && Array.isArray(response.data)) {
          const filtered = response.data
            .filter((item: any) => item.isActive)
            .map((item: any) => ({
              masterDataId: item.masterDataId,
              name: item.name,
            }));
          setLabRelationTypes(filtered);
        }
      } catch (error) {
        console.error("Failed to fetch relation types", error);
      }
    };
    fetchRelationTypes();
  }, [isFromMedicalFlag]);

  // Fetch addresses and set the default as selectedLocation on mount (shared by both flows)
  useEffect(() => {
    if (patientId) {
      fetchAddresses();
    }

    return () => {
      setSelectedLocation(null);
    };
  }, [patientId]);

  const fetchAddressesIfNeeded = useCallback(() => {
    if (patientId) {
      fetchAddresses();
    }
  }, [patientId, addressVisible, locationModalVisible]);

  const fetchAddresses = async () => {
    try {
      setLoading(true);
      if (!patientId) throw new Error("Patient ID is not available");
      const responcedata: any = await axiosClient.get(
        ApiRoutes.Address.getAddressByPatientId(patientId),
      );
      if (
        responcedata.isSuccess &&
        Array.isArray(responcedata.data) &&
        responcedata.data.length > 0
      ) {
        const defaultAddress = responcedata.data.find(
          (addr: any) => addr.isDefault === true,
        );
        if (defaultAddress) {
          setSelectedLocation({
            addressId: defaultAddress.addressId,
            address: defaultAddress.address,
            houseNumber: defaultAddress.hNo,
            landmark: defaultAddress.landMark,
            nickname: defaultAddress.addressNickname,
          });
        } else {
          setSelectedLocation(null);
        }
      } else {
        setSelectedLocation(null);
      }
    } catch (error) {
      console.error("Fetch address error:", error);
      setSelectedLocation(null);
    } finally {
      setLoading(false);
    }
  };

  const fetchAddressById = async (addressId: string) => {
    try {
      setLoading(true);
      const response: any = await axiosClient.get(
        ApiRoutes.Address.getAddressById(addressId),
      );
      if (response.isSuccess && response.data) {
        const addr = response.data;
        setSelectedLocation({
          addressId: addr.addressId,
          address: addr.address,
          houseNumber: addr.hNo,
          landmark: addr.landMark,
          nickname: addr.addressNickname,
        });
      }
    } catch (error) {
      console.error("Fetch address by ID error:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchRelationDetails = async (relationId: number) => {
    try {
      console.log(
        "Fetching relation details for relationId:",
        relationId,
        "patientId:",
        patientId,
      );
      setLoading(true);
      if (!patientId) return;
      const response: any = await axiosClient.get(
        ApiRoutes.Employee.getRelation(relationId, patientId),
      );
      console.log("Fetched relation details:", response);

      // Handle both wrapped response { isSuccess: true, data: {...} } and raw response {...}
      const detail =
        response && response.isSuccess && response.data
          ? response.data
          : response;
      console.log("Using Details relation detail:", detail);
      if (detail && (detail.relationName || detail.fullName)) {
        setFullName(detail.relationName || detail.fullName || "");
        setAge(detail.age ? detail.age.toString() : "");
        // Capitalize gender if it's 'male'/'female'
        const g = detail.gender || "";
        setGender(g.charAt(0).toUpperCase() + g.slice(1).toLowerCase());
        setIsEditMode(true);
      } else {
        // Clear fields if no detail found for this relation type
        setFullName("");
        setAge("");
        setGender("");
        setIsEditMode(false);
      }
    } catch (error) {
      // console.error('Fetch relation details error:', error);
      setFullName("");
      setAge("");
      setGender("");
      setIsEditMode(false);
    } finally {
      setLoading(false);
    }
  };

  // Build lab order payload
  const buildLabOrderPayload = (paymentData?: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) => {
    // Get current date in yyyy-mm-dd format
    const isSelfService = patientType === "self";
    const today = new Date();
    // const formattedDate = today.toISOString().split('T')[0];

    // Prefer relationPatientId from selectedRelation if available
    let medPatientId = Number(patientId);
    if (selectedRelation && typeof selectedRelation === "object") {
      // Find the matching family member by relationId
      const familyMember = Array.isArray(familyMembers)
        ? familyMembers.find(
            (m) =>
              m.relationId === selectedRelation.masterDataId &&
              m.relationName === fullName &&
              String(m.age) === String(age) &&
              m.gender.toLowerCase() === gender.toLowerCase(),
          )
        : null;
      console.log(
        "Matching family member for selected relation:",
        familyMember,
      );
      if (familyMember && familyMember.relationPatientId) {
        medPatientId = familyMember.relationPatientId;
        console.log(
          "Using relationPatientId from familyMembers:",
          medPatientId,
        );
      } else if (relationPatientId) {
        medPatientId = Number(relationPatientId);
        console.log("Using relationPatientId from state:", medPatientId);
      }
    } else if (relationPatientId) {
      medPatientId = Number(relationPatientId);
      console.log("Using relationPatientId from state:", medPatientId);
    }

    const payload: any = {
      labOrderId: 0,
      testName: serviceName,
      patientId: medPatientId || 0,
      address: selectedLocation?.address || "",
      hNo: selectedLocation?.houseNumber || "",
      landMark: selectedLocation?.landmark || "",
      addressNickname: selectedLocation?.nickname
        ? selectedLocation.nickname.charAt(0).toUpperCase() +
          selectedLocation.nickname.slice(1)
        : "",
      serviceDate: selectedDate ? formatDateLab(selectedDate) : "",
      timeSlot: selectedTimeSlot,
      isSelfService,
      paymentDetails: String(totalAmount),
      isPaymentDone: !!paymentData,
      createdBy: patientId,
      labPartnerId: 0,
      statusId: statusId,
      paymentAmount: totalAmount,
      razorpayOrderId: paymentData?.razorpayOrderId || "",
      razorpayPaymentId: paymentData?.razorpayPaymentId || "",
      razorpaySignature: paymentData?.razorpaySignature || "",
    };
    if (isSelfService) {
      payload.relationId = 0;
      payload.relationName = "";
      payload.relationAge = 0;
      payload.relationGender = "";
    } else if (selectedRelation) {
      payload.relationId = selectedRelation.masterDataId;
      payload.relationName = fullName;
      payload.relationAge = age ? Number(age) : 0;
      payload.relationGender = gender;
    }
    if (type === "lab-test") {
      payload.testType = "Single Test";
      payload.labTestMasterId = masterId || 0;
      payload.labPackageMasterId = 0;
      payload.xrayMasterId = 0;
    } else if (type === "health-checks") {
      payload.testType = "Package";
      payload.labTestMasterId = 0;
      payload.labPackageMasterId = masterId || 0;
      payload.xrayMasterId = 0;
    } else if (type === "scans") {
      payload.testType = "Xray";
      payload.labTestMasterId = 0;
      payload.labPackageMasterId = 0;
      payload.xrayMasterId = masterId || 0;
    }

    return payload;
  };
  //console.log("📤 Lab Order Payload Preview:", JSON.stringify(buildLabOrderPayload, null, 2));
  // Save lab order after payment
  const saveLabOrder = async (paymentData: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) => {
    const payload = buildLabOrderPayload(paymentData);
    payload.createdBy = patientId;
    payload.req = "web";
    console.log(
      "📤 Lab Save Order Request Payload:",
      JSON.stringify(payload, null, 2),
    );
    try {
      const response: any = await axiosClient.post(
        ApiRoutes.LabOrders.saveUpdate,
        payload,
      );
      console.log(
        "📥 Lab Save Order Response:",
        JSON.stringify(response, null, 2),
      );
      if (response && (response.success || response.isSuccess)) {
        setToastMessageLab({
          title: "Order Success",
          subtitle:
            response.message || "Your lab order was placed successfully!",
          type: "success",
        });
        setShowToastLab(true);
        setTimeout(() => {
          setShowToastLab(false);
          setShowPayment(false);
          if (patientType === "others") {
            setSelectedRelation(null);
            setFullName("");
            setAge("");
            setGender("");
            setrelationPatientId("");
            setIsEditMode(false);
            setEditingMember(null); // if you use this state
          }
          router.replace("/(main)/orders");
        }, 1500);
      } else {
        setToastMessageLab({
          title: "Order Failed",
          subtitle: response.message || "Failed to place order.",
          type: "error",
        });
        setShowToastLab(true);
      }
    } catch (error) {
      console.error("[Booking] saveLabOrder error:", error);
      setToastMessageLab({
        title: "Order Error",
        subtitle: "Something went wrong.",
        type: "error",
      });
      setShowToastLab(true);
    }
  };

  const saveAmbulanceOrder = async (paymentData: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) => {
    // Build ambulance order payload (customize as needed)
    const payload: any = {
      ambulanceBookingId: 0,
      patientId: patientId,
      serviceName: serviceName,
      serviceId: masterId || 0,
      address: selectedLocation?.address || "",
      hNo: selectedLocation?.houseNumber || "",
      landMark: selectedLocation?.landmark || "",
      addressNickname: selectedLocation?.nickname
        ? selectedLocation.nickname.charAt(0).toUpperCase() +
          selectedLocation.nickname.slice(1)
        : "",
      serviceDate: selectedDate ? formatDateLab(selectedDate) : "",
      timeSlot: selectedTimeSlot,
      isSelfService: patientType === "self",
      paymentDetails: String(totalAmount),
      isPaymentDone: !!paymentData,
      createdBy: patientId,
      statusId: statusId,
      paymentAmount: totalAmount,
      razorpayOrderId: paymentData?.razorpayOrderId || "",
      razorpayPaymentId: paymentData?.razorpayPaymentId || "",
      razorpaySignature: paymentData?.razorpaySignature || "",
      req: "web",
    };
    // Add relation info if for others
    if (patientType === "others" && selectedRelation) {
      payload.relationId = selectedRelation.masterDataId;
      payload.relationName = fullName;
      payload.relationAge = age ? Number(age) : 0;
      payload.relationGender = gender;
    }
    try {
      const response: any = await axiosClient.post(
        ApiRoutes.Ambulance.saveUpdate,
        payload,
      );
      console.log(
        "📥 Ambulance Save Order Response:",
        JSON.stringify(response, null, 2),
      );
      if (response && (response.success || response.isSuccess)) {
        setToastMessageLab({
          title: "Your ambulance booking has been completed successfully",
          subtitle:
            response.message || "Your ambulance order was placed successfully!",
          type: "success",
        });
        setShowToastLab(true);
        setTimeout(() => {
          setShowToastLab(false);
          setShowPayment(false);
          if (patientType === "others") {
            setSelectedRelation(null);
            setFullName("");
            setAge("");
            setGender("");
            setrelationPatientId("");
            setIsEditMode(false);
            setEditingMember(null); // if you use this state
          }
          router.replace("/(main)/orders");
        }, 1500);
      } else {
        setToastMessageLab({
          title: "Order Failed",
          subtitle: response?.message || "Failed to place ambulance order.",
          type: "error",
        });
        setShowToastLab(true);
      }
    } catch (error) {
      console.error("[Booking] saveAmbulanceOrder error:", error);
      setToastMessageLab({
        title: "Order Error",
        subtitle: "Something went wrong.",
        type: "error",
      });
      setShowToastLab(true);
    }
  };

  const saveWellnessOrder = async (paymentData: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) => {
    // Build ambulance order payload (customize as needed)
    const isSelfService = patientType === "self";
    const payload: any = {
      programId: masterId,
      programName: serviceName,
      patientId: relationPatientId || patientId,
      address: "",
      timeSlot: "",
      createdBy: patientId,
      paymentAmount: totalAmount,
      isSelfService,
      duration: duration || "",
      razorpayOrderId: paymentData?.razorpayOrderId || "",
      razorpayPaymentId: paymentData?.razorpayPaymentId || "",
      razorpaySignature: paymentData?.razorpaySignature || "",
    };

    if (isSelfService) {
      payload.relationId = 0;
      payload.relationName = "";
      payload.relationAge = 0;
      payload.relationGender = "";
    } else if (patientType === "others" && selectedRelation) {
      payload.relationId = selectedRelation.masterDataId;
      payload.relationName = fullName;
      payload.relationAge = age ? Number(age) : 0;
      payload.relationGender = gender;
    }

    // Add relation info if for others
    console.log(
      "📤 Wellness Save Order Payload:",
      JSON.stringify(payload, null, 2),
    );
    try {
      const response: any = await axiosClient.post(
        ApiRoutes.WellnessData.saveUpdate,
        payload,
      );
      console.log(
        "📥 Wellness Save Order Response:",
        JSON.stringify(response, null, 2),
      );
      if (
        (typeof response === "number" && response > 0) ||
        (response && (response.success || response.isSuccess))
      ) {
        setToastMessageLab({
          title: "Your wellness booking has been completed successfully",
          subtitle:
            response.message || "Your wellness order was placed successfully!",
          type: "success",
        });
        setShowToastLab(true);
        setTimeout(() => {
          setShowToastLab(false);
          setShowPayment(false);
          router.replace("/(main)/orders");
        }, 1500);
      } else {
        setToastMessageLab({
          title: "Order Failed",
          subtitle: response?.message || "Failed to place ambulance order.",
          type: "error",
        });
        setShowToastLab(true);
      }
    } catch (error) {
      console.error("[Booking] saveAmbulanceOrder error:", error);
      setToastMessageLab({
        title: "Order Error",
        subtitle: "Something went wrong.",
        type: "error",
      });
      setShowToastLab(true);
    }
  };

  // Lab-test: handleBookNow
  const handleBookNowLab = async () => {
    // Validate address, date, timeSlot as string errors
    if (!selectedLocation) {
      setErrors("Please select or add new address");
      setFieldErrors({ relation: "", fullName: "", age: "", gender: "" });
      return;
    }
    if (!selectedDate || !formatDateLab(selectedDate).trim()) {
      setErrors("Please select service start date");
      setFieldErrors({ relation: "", fullName: "", age: "", gender: "" });
      return;
    }
    if (!selectedTimeSlot.trim()) {
      setErrors("Please select time slot");
      setFieldErrors({ relation: "", fullName: "", age: "", gender: "" });
      return;
    }
    // Validate only relation, fullName, age, gender as field errors
    if (patientType === "others") {
      let newFieldErrors = { relation: "", fullName: "", age: "", gender: "" };
      let hasError = false;
      if (!selectedRelation) {
        newFieldErrors.relation = "Please select relation type";
        hasError = true;
      }
      if (!fullName.trim()) {
        newFieldErrors.fullName = "Please enter full name";
        hasError = true;
      }
      if (!age.trim()) {
        newFieldErrors.age = "Please enter age";
        hasError = true;
      }
      if (!gender.trim()) {
        newFieldErrors.gender = "Please select gender";
        hasError = true;
      }
      setFieldErrors(newFieldErrors);
      setErrors("");
      if (hasError) return;
    } else {
      setFieldErrors({ relation: "", fullName: "", age: "", gender: "" });
      setErrors("");
    }

    const relationObj = labRelationTypes.find(
      (r) => r.name === (selectedRelation?.name || ""),
    );
    const relationId = relationObj ? relationObj.masterDataId : 0;
    let newRelationPatientId = null;

    // Always check if we need to save/update family member
    let shouldSaveOrUpdate = false;
    let oldMember = null;
    if (relationId !== 0 && Array.isArray(familyMembers)) {
      oldMember = familyMembers.find((m) => m.relationId === relationId);
      if (oldMember) {
        // Compare old and new data
        if (
          oldMember.fullName !== fullName ||
          String(oldMember.age) !== String(age) ||
          (oldMember.gender || "").toLowerCase() !== gender.toLowerCase()
        ) {
          shouldSaveOrUpdate = true;
        }
      } else {
        // No old member found, treat as new
        shouldSaveOrUpdate = true;
      }
    } else {
      // New member (relationId === 0)
      shouldSaveOrUpdate = false;
    }

    if (shouldSaveOrUpdate) {
      const payload = {
        empRelationId:
          isEditMode && editingMember
            ? editingMember.id
            : oldMember
              ? oldMember.empRelationId || oldMember.id || 0
              : 0,
        relationId,
        relationName: fullName,
        patientId: patientId,
        gender: gender,
        age: age ? Number(age) : 0,
        createdOn: new Date().toISOString(),
      };
      console.log("Payload for save/update handleBookNowLab: ", payload);
      try {
        const saveResponse = await axiosClient.post(
          ApiRoutes.Employee.saveandupdaterelative,
          payload,
        );
        // Fetch updated family members
        console.log("Saved Responsive data:", saveResponse);
        const response = await axiosClient.get(
          ApiRoutes.Employee.GetPatientRelations(patientId),
        );
        console.log("Updated family members response:", response);
        let familyList = [];
        if (Array.isArray(response)) {
          familyList = response;
        } else if (response && response.data && Array.isArray(response.data)) {
          familyList = response.data;
        }
        // Try to find the just-saved/updated member by name, age, gender
        const match = familyList.find(
          (m) =>
            m.fullName === fullName &&
            String(m.age) === String(age) &&
            m.gender === gender,
        );
        if (match && match.patientId) {
          setrelationPatientId(match.patientId);
          newRelationPatientId = match.patientId;
        }
        setFamilyMembers(familyList);
        setToastMessageMed({
          title:
            isEditMode && editingMember
              ? "Family Member Updated"
              : "Family Member Added",
          subtitle:
            saveResponse?.data?.message ||
            (isEditMode && editingMember
              ? "Updated successfully!"
              : "Added successfully!"),
          type: "success",
        });
        setShowToastMed(true);
      } catch (error) {
        let errorMsg = "Something went wrong";
        if (error && typeof error === "object") {
          if (
            "response" in error &&
            error.response &&
            error.response.data &&
            error.response.data.message
          ) {
            errorMsg = error.response.data.message;
          } else if ("message" in error) {
            errorMsg = error.message;
          }
        }
        setToastMessageMed({
          title: "Save Failed",
          subtitle: errorMsg,
          type: "error",
        });
        setShowToastMed(true);
        return;
      }
    } else {
      // No changes, just use existing data
      if (relationId !== 0) {
        const response = await axiosClient.get(
          ApiRoutes.Employee.GetPatientRelations(patientId),
        );
        console.log("Updated family members response:", response);
        let familyList = [];
        if (Array.isArray(response)) {
          familyList = response;
        } else if (response && response.data && Array.isArray(response.data)) {
          familyList = response.data;
        }
        // Try to find the just-saved/updated member by name, age, gender
        const match = familyList.find(
          (m) =>
            m.fullName === fullName &&
            String(m.age) === String(age) &&
            m.gender === gender,
        );
        if (match && match.patientId) {
          setrelationPatientId(match.patientId);
          newRelationPatientId = match.patientId;
        }
        setFamilyMembers(familyList);
        // Optionally show a toast for no changes
        // setToastMessageMed({
        //   title: "No Changes",
        //   subtitle: "No changes detected in family member details.",
        //   type: "success"
        // });
        // setShowToastMed(true);
      }
      newRelationPatientId = relationId;
    }

    try {
      setLoading(true);
      const query = `?amount=${Math.round(totalAmount * 100)}&patientId=${patientId || 0}&islivemode=${IS_RAZORPAY_LIVE_MODE}`;
      console.log(
        "📤 Lab Razorpay Order Request:",
        ApiRoutes.LabOrders.RazopayOrder + query,
      );
      const orderRes: any = await axiosClient.get(
        ApiRoutes.LabOrders.RazopayOrder + query,
      );
      console.log(
        "📥 Lab Razorpay Order Response:",
        JSON.stringify(orderRes, null, 2),
      );
      if (orderRes && orderRes.isSuccess && orderRes.order_id) {
        setRazorpayOrderId(orderRes.order_id);
        setShowPayment(true);
      } else {
        setToastMessageLab({
          title: "Order Error",
          subtitle: orderRes?.message || "Failed to create payment order.",
          type: "error",
        });
        setShowToastLab(true);
      }
    } catch (err) {
      setToastMessageLab({
        title: "Order Error",
        subtitle: "Failed to create payment order.",
        type: "error",
      });
      setShowToastLab(true);
    } finally {
      setLoading(false);
    }
  };

  // Lab-test: handleBookNow
  const handleBookWellness = async () => {
    // Always clear selection and form fields before opening modal
    setSelectedPatient(null);
    setFullName("");
    setAge("");
    setGender("");
    setrelationPatientId("");
    setSelectedRelation(null);
    setFieldErrors({ relation: "", fullName: "", age: "", gender: "" });
    setErrors("");
    setPatientType("self");

    // If only one patient/member, auto-select and proceed
    if (Array.isArray(savedAddresses) && savedAddresses.length === 1) {
      const member = savedAddresses[0];
      await handlePatientSelected(member);
    } else {
      // Always open modal with cleared selection
      setShowSelectPatientModal(false);
      setTimeout(() => {
        setSelectedPatient(null);
        setShowSelectPatientModal(true);
      }, 0);
    }
  };

  const handleBookNowScan = async () => {
    // Validate address, date, timeSlot as string errors
    if (!selectedLocation) {
      setErrors("Please select or add new address");
      setFieldErrors({ relation: "", fullName: "", age: "", gender: "" });
      return;
    }
    if (!selectedDate || !formatDateLab(selectedDate).trim()) {
      setErrors("Please select service start date");
      setFieldErrors({ relation: "", fullName: "", age: "", gender: "" });
      return;
    }
    if (!selectedTimeSlot.trim()) {
      setErrors("Please select time slot");
      setFieldErrors({ relation: "", fullName: "", age: "", gender: "" });
      return;
    }
    // Validate only relation, fullName, age, gender as field errors
    if (patientType === "others") {
      let newFieldErrors = { relation: "", fullName: "", age: "", gender: "" };
      let hasError = false;
      if (!selectedRelation) {
        newFieldErrors.relation = "Please select relation type";
        hasError = true;
      }
      if (!fullName.trim()) {
        newFieldErrors.fullName = "Please enter full name";
        hasError = true;
      }
      if (!age.trim()) {
        newFieldErrors.age = "Please enter age";
        hasError = true;
      }
      if (!gender.trim()) {
        newFieldErrors.gender = "Please select gender";
        hasError = true;
      }
      setFieldErrors(newFieldErrors);
      setErrors("");
      if (hasError) return;
    } else {
      setFieldErrors({ relation: "", fullName: "", age: "", gender: "" });
      setErrors("");
    }

    const relationObj = labRelationTypes.find(
      (r) => r.name === (selectedRelation?.name || ""),
    );
    const relationId = relationObj ? relationObj.masterDataId : 0;
    let newRelationPatientId = null;

    // Always check if we need to save/update family member
    let shouldSaveOrUpdate = false;
    let oldMember = null;
    if (relationId !== 0 && Array.isArray(familyMembers)) {
      oldMember = familyMembers.find((m) => m.relationId === relationId);
      if (oldMember) {
        // Compare old and new data
        if (
          oldMember.fullName !== fullName ||
          String(oldMember.age) !== String(age) ||
          (oldMember.gender || "").toLowerCase() !== gender.toLowerCase()
        ) {
          shouldSaveOrUpdate = true;
        }
      } else {
        // No old member found, treat as new
        shouldSaveOrUpdate = true;
      }
    } else {
      // New member (relationId === 0)
      shouldSaveOrUpdate = false;
    }

    if (shouldSaveOrUpdate) {
      const payload = {
        empRelationId:
          isEditMode && editingMember
            ? editingMember.id
            : oldMember
              ? oldMember.empRelationId || oldMember.id || 0
              : 0,
        relationId,
        relationName: fullName,
        patientId: patientId,
        gender: gender,
        age: age ? Number(age) : 0,
        createdOn: new Date().toISOString(),
      };
      console.log("Payload for save/update handleBookNowScan: ", payload);
      try {
        const saveResponse = await axiosClient.post(
          ApiRoutes.Employee.saveandupdaterelative,
          payload,
        );
        // Fetch updated family members
        console.log("Saved Responsive data:", saveResponse);
        const response = await axiosClient.get(
          ApiRoutes.Employee.GetPatientRelations(patientId),
        );
        console.log("Updated family members response:", response);
        let familyList = [];
        if (Array.isArray(response)) {
          familyList = response;
        } else if (response && response.data && Array.isArray(response.data)) {
          familyList = response.data;
        }
        // Try to find the just-saved/updated member by name, age, gender
        const match = familyList.find(
          (m) =>
            m.fullName === fullName &&
            String(m.age) === String(age) &&
            m.gender === gender,
        );
        if (match && match.patientId) {
          setrelationPatientId(match.patientId);
          newRelationPatientId = match.patientId;
        }
        setFamilyMembers(familyList);
        setToastMessageMed({
          title:
            isEditMode && editingMember
              ? "Family Member Updated"
              : "Family Member Added",
          subtitle:
            saveResponse?.data?.message ||
            (isEditMode && editingMember
              ? "Updated successfully!"
              : "Added successfully!"),
          type: "success",
        });
        setShowToastMed(true);
      } catch (error) {
        let errorMsg = "Something went wrong";
        if (error && typeof error === "object") {
          if (
            "response" in error &&
            error.response &&
            error.response.data &&
            error.response.data.message
          ) {
            errorMsg = error.response.data.message;
          } else if ("message" in error) {
            errorMsg = error.message;
          }
        }
        setToastMessageMed({
          title: "Save Failed",
          subtitle: errorMsg,
          type: "error",
        });
        setShowToastMed(true);
        return;
      }
    } else {
      // No changes, just use existing data
      if (relationId !== 0) {
        const response = await axiosClient.get(
          ApiRoutes.Employee.GetPatientRelations(patientId),
        );
        console.log("Updated family members response:", response);
        let familyList = [];
        if (Array.isArray(response)) {
          familyList = response;
        } else if (response && response.data && Array.isArray(response.data)) {
          familyList = response.data;
        }
        // Try to find the just-saved/updated member by name, age, gender
        const match = familyList.find(
          (m) =>
            m.fullName === fullName &&
            String(m.age) === String(age) &&
            m.gender === gender,
        );
        if (match && match.patientId) {
          setrelationPatientId(match.patientId);
          newRelationPatientId = match.patientId;
        }
        setFamilyMembers(familyList);
        // Optionally show a toast for no changes
        // setToastMessageMed({
        //   title: "No Changes",
        //   subtitle: "No changes detected in family member details.",
        //   type: "success"
        // });
        // setShowToastMed(true);
      }
      newRelationPatientId = relationId;
    }

    try {
      setLoading(true);
      const query = `?amount=${Math.round(totalAmount * 100)}&patientId=${patientId || 0}&islivemode=${IS_RAZORPAY_LIVE_MODE}`;
      console.log(
        "📤 Lab Razorpay Order Request:",
        ApiRoutes.LabOrders.RazopayOrder + query,
      );
      const orderRes: any = await axiosClient.get(
        ApiRoutes.LabOrders.RazopayOrder + query,
      );
      console.log(
        "📥 Lab Razorpay Order Response:",
        JSON.stringify(orderRes, null, 2),
      );
      if (orderRes && orderRes.isSuccess && orderRes.order_id) {
        setRazorpayOrderId(orderRes.order_id);
        setShowPayment(true);
      } else {
        setToastMessageLab({
          title: "Order Error",
          subtitle: orderRes?.message || "Failed to create payment order.",
          type: "error",
        });
        setShowToastLab(true);
      }
    } catch (err) {
      setToastMessageLab({
        title: "Order Error",
        subtitle: "Failed to create payment order.",
        type: "error",
      });
      setShowToastLab(true);
    } finally {
      setLoading(false);
    }
  };

  const saveBookNowScan = async (paymentData: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) => {
    // Build ambulance order payload (customize as needed)
    // Get current date in yyyy-mm-dd format
    const isSelfService = patientType === "self";
    const today = new Date();
    // const formattedDate = today.toISOString().split('T')[0];

    // Prefer relationPatientId from selectedRelation if available
    let medPatientId = Number(patientId);
    if (selectedRelation && typeof selectedRelation === "object") {
      // Find the matching family member by relationId
      const familyMember = Array.isArray(familyMembers)
        ? familyMembers.find(
            (m) =>
              m.relationId === selectedRelation.masterDataId &&
              m.relationName === fullName &&
              String(m.age) === String(age) &&
              m.gender.toLowerCase() === gender.toLowerCase(),
          )
        : null;
      console.log(
        "Matching family member for selected relation:",
        familyMember,
      );
      if (familyMember && familyMember.relationPatientId) {
        medPatientId = familyMember.relationPatientId;
        console.log(
          "Using relationPatientId from familyMembers:",
          medPatientId,
        );
      } else if (relationPatientId) {
        medPatientId = Number(relationPatientId);
        console.log("Using relationPatientId from state:", medPatientId);
      }
    } else if (relationPatientId) {
      medPatientId = Number(relationPatientId);
      console.log("Using relationPatientId from state:", medPatientId);
    }
    const payload: any = {
      labOrderId: 0,
      testName: serviceName,
      patientId: medPatientId | patientId || 0,
      address: "",
      hNo: "",
      landMark: "",
      addressNickname: "",
      serviceDate: selectedDate ? formatDateLab(selectedDate) : "",
      timeSlot: selectedTimeSlot,
      isSelfService: patientType === "self",
      createdBy: patientId,
      xrayMasterId: masterId || 0,
      testType: "Xray",
      diagnosisCenter: selectedDiagCenter.centerName || "",
      centerAddress: selectedDiagCenter.address || "",
      statusId: statusId,
      paymentDetails: String(totalAmount),
      paymentAmount: totalAmount,
      razorpayOrderId: paymentData?.razorpayOrderId || "",
      razorpayPaymentId: paymentData?.razorpayPaymentId || "",
      razorpaySignature: paymentData?.razorpaySignature || "",
      req: "web",
      centerid: selectedDiagCenter.id || 0,
    };
    if (patientType === "others" && selectedRelation) {
      payload.relationId = selectedRelation.masterDataId;
      payload.relationName = fullName;
      payload.relationAge = age ? Number(age) : 0;
      payload.relationGender = gender;
    }
    console.log(
      "📤 Xray Save Order Request Payload:",
      JSON.stringify(payload, null, 2),
    );
    try {
      const response: any = await axiosClient.post(
        ApiRoutes.DiagCenter.saveUpdate,
        payload,
      );
      console.log(
        "📥 Xray Save Order Response:",
        JSON.stringify(response, null, 2),
      );
      if (response && (response.success || response.isSuccess)) {
        setToastMessageLab({
          title: "Your scan booking has been completed successfully",
          subtitle:
            response.message || "Your scan order was placed successfully!",
          type: "success",
        });
        setShowToastLab(true);
        setTimeout(() => {
          setShowToastLab(false);
          setShowPayment(false);
          if (patientType === "others") {
            setSelectedRelation(null);
            setFullName("");
            setAge("");
            setGender("");
            setrelationPatientId("");
            setIsEditMode(false);
            setEditingMember(null); // if you use this state
          }
          router.replace("/(main)/orders");
        }, 1500);
      } else {
        setToastMessageLab({
          title: "Order Failed",
          subtitle: response?.message || "Failed to place ambulance order.",
          type: "error",
        });
        setShowToastLab(true);
      }
    } catch (error) {
      console.error("[Booking] savescanbookin error:", error);
      setToastMessageLab({
        title: "Order Error",
        subtitle: "Something went wrong.",
        type: "error",
      });
      setShowToastLab(true);
    }
  };

  const handleViewAddress = () => {
    setAddressVisible(true);
  };

  const handleAddAddress = () => {
    setEditAddressId(null);
    setAddressVisible(false);
    setLocationModalVisible(true);
  };

  const handleEditAddress = () => {
    if (selectedLocation && selectedLocation.addressId) {
      setEditAddressId(selectedLocation.addressId);
      setLocationModalVisible(true);
    }
  };

  const handleConfirmLabDate = (date: Date) => {
    setShowDatePicker(false);
    setSelectedDate(date);
    if (errors === "Please select service start date") setErrors("");
  };

  const handleEdit = () => {
    closeHandler();
  };

  // ═══════════════════════════════════════════════════════════════════
  // MEDICINE FLOW EFFECTS & HELPERS (only when isFromMedicalFlag === true)
  // ═══════════════════════════════════════════════════════════════════

  // Parse search params for cart items / isFromMedical
  const searchParams = maybeUseSearchParams ? maybeUseSearchParams() : null;

  useEffect(() => {
    try {
      const sp = searchParams;
      console.log("🔍 Search Params received:", JSON.stringify(sp));
      const flag =
        sp?.isFromMedical === "true" ||
        sp?.isFromMedical === true ||
        sp?.isFromMedical === "1";
      console.log("🚩 Setting isFromMedicalFlag to:", !!flag);
      setIsFromMedicalFlag(!!flag);
      if (sp?.cartItems) {
        try {
          const decoded = decodeURIComponent(sp.cartItems as string);
          const parsed = JSON.parse(decoded);
          if (Array.isArray(parsed)) {
            const normalized = parsed.map((it: any) => ({
              ...it,
              medicineName:
                it.medicineName ?? it.name ?? it.title ?? it.subtitle ?? "",
              medicineId: it.medicineId ?? it.id ?? it.productId ?? null,
            }));
            // Since we use the global Cart Context, we do not need to populate incoming cart items.
          }
        } catch (e) {
          console.warn("Failed to parse cartItems from query params", e);
        }
      }
    } catch (e) {
      console.warn("Error parsing search params", e);
    }
  }, [searchParams?.isFromMedical, searchParams?.cartItems]);

  // Fallback: global cart
  useEffect(() => {
    try {
      const g = (global as any).__BOOKING_CART;
      if (g && Array.isArray(g) && g.length > 0) {
        setIsFromMedicalFlag(true);
        try {
          (global as any).__BOOKING_CART = null;
        } catch (e) {}
      }
    } catch (e) {
      // ignore
    }
  }, []);

  // Called after patient is selected in modal
  const handlePatientSelected = async (member: any) => {
    // Normalize member object for consistent field usage
    const normalized = {
      relationId: member.relationId || member.empRelationId || 0,
      relationName: member.fullName || member.name || member.relationName || "",
      patientId: member.patientId || member.e_id || member.id || "",
      gender: member.gender || "",
      age: member.age || "",
      relationPatientId: member.relationPatientId || member.patientId || "",
    };
    console.log("Selected member normalized:", normalized);

    setSelectedPatient(null);
    setShowSelectPatientModal(false);
    setSelectedPatient(normalized);
    setFullName(normalized.relationName);
    setAge(normalized.age ? String(normalized.age) : "");
    setGender(normalized.gender);
    setrelationPatientId(normalized.relationPatientId);

    if (normalized.relationId && normalized.relationName) {
      setSelectedRelation({
        masterDataId: normalized.relationId,
        name: normalized.relationName,
      });
      setPatientType("others");
    } else {
      setSelectedRelation(null);
      setPatientType("self");
    }

    // Validate only relation, fullName, age, gender as field errors
    let newFieldErrors = { relation: "", fullName: "", age: "", gender: "" };
    let hasError = false;
    // Accept relationId === 0 if relationName is 'Self' or matches user's name
    const normalizedRelationName = (normalized.relationName || "")
      .trim()
      .toLowerCase();
    const userName = (userData?.fullName || userDataFromHook?.fullName || "")
      .trim()
      .toLowerCase();
    if (
      normalized.relationId === 0 &&
      normalizedRelationName !== "self" &&
      normalizedRelationName !== userName
    ) {
      newFieldErrors.relation = "Please select relation type";
      hasError = true;
    }
    if (!normalized.relationName) {
      newFieldErrors.fullName = "Please enter full name";
      hasError = true;
    }
    if (!normalized.age) {
      newFieldErrors.age = "Please enter age";
      hasError = true;
    }
    if (!normalized.gender) {
      newFieldErrors.gender = "Please select gender";
      hasError = true;
    }
    setFieldErrors(newFieldErrors);
    setErrors("");
    if (hasError) return;

    // Always trigger API call for new selection
    try {
      setLoading(true);
      const query = `?amount=${Math.round(totalAmount * 100)}&patientId=${normalized.patientId || patientId || 0}&islivemode=${IS_RAZORPAY_LIVE_MODE}`;
      const orderRes: any = await axiosClient.get(
        ApiRoutes.LabOrders.RazopayOrder + query,
      );
      if (orderRes && orderRes.isSuccess && orderRes.order_id) {
        setRazorpayOrderId(orderRes.order_id);
        setShowPayment(true);
      } else {
        setToastMessageLab({
          title: "Wellness Order Error",
          subtitle: orderRes?.message || "Failed to create payment order.",
          type: "error",
        });
        setShowToastLab(true);
      }
    } catch (err) {
      setToastMessageLab({
        title: "Order Error",
        subtitle: "Failed to create payment order.",
        type: "error",
      });
      setShowToastLab(true);
    } finally {
      setLoading(false);
    }
  };

  // Medicine cart totals
  const itemsTotal = useMemo(() => {
    return cartItems.reduce((sum: number, it: any) => {
      const p = Number(it.price || 0);
      const q = Number(it.quantity || 1);
      return sum + p * q;
    }, 0);
  }, [cartItems]);

  const deliveryCharges = useMemo(() => {
    if (itemsTotal === 0) return 0;
    return itemsTotal < 500 ? 50 : 0;
  }, [itemsTotal]);

  const safeItemsTotal =
    typeof itemsTotal === "number" && !isNaN(itemsTotal) ? itemsTotal : 0;
  const safeDiscountPercent =
    typeof discountPercent === "number" && !isNaN(discountPercent)
      ? discountPercent
      : 0;
  const medicineDiscountAmount =
    Math.round(((safeItemsTotal * safeDiscountPercent) / 100) * 100) / 100;

  const medicineTotalAmount = safeItemsTotal - medicineDiscountAmount;

  const displayedTotal = useMemo(
    () => medicineTotalAmount,
    [medicineTotalAmount],
  );
  // Quantity handlers for medical cart items
  const handleIncreaseQuantity = async (index: number) => {
    const item = cartItems[index];
    if (item && item.cartId) {
      await updateQuantity(item.cartId, item.quantity + 1, item.id);
    }
  };

  const handleDecreaseQuantity = async (index: number) => {
    const item = cartItems[index];
    if (!item) return;

    const currentQty = Number(item.quantity || 1);

    if (currentQty <= 1) {
      if (item.cartId) {
        await removeItem(item.cartId, item.id);
        setToastMessageMed({
          title: "Item Removed",
          subtitle: "Medicine removed from cart.",
          type: "success",
        });
        setShowToastMed(true);
      }
    } else {
      if (item.cartId) {
        await updateQuantity(item.cartId, currentQty - 1, item.id);
      }
    }
  };

  // Medicine: build order payload for /api/medicine-orders/save-order
  const buildMedOrderPayload = (paymentData?: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) => {
    // console.log("🛠️ buildMedOrderPayload called with paymentData:", !!paymentData);
    const isSelfService = patientType === "self";

    // Get current date in yyyy-mm-dd format
    const today = new Date();
    const formattedDate = today.toISOString().split("T")[0];

    // Prefer relationPatientId from selectedRelation if available
    let medPatientId = Number(patientId);
    if (selectedRelation && typeof selectedRelation === "object") {
      // Find the matching family member by relationId
      const familyMember = Array.isArray(familyMembers)
        ? familyMembers.find(
            (m) =>
              m.relationId === selectedRelation.masterDataId &&
              m.relationName === fullName &&
              String(m.age) === String(age) &&
              m.gender.toLowerCase() === gender.toLowerCase(),
          )
        : null;
      console.log(
        "Matching family member for selected relation:",
        familyMember,
      );
      if (familyMember && familyMember.relationPatientId) {
        medPatientId = familyMember.relationPatientId;
        console.log(
          "Using relationPatientId from familyMembers:",
          medPatientId,
        );
      } else if (relationPatientId) {
        medPatientId = Number(relationPatientId);
        console.log("Using relationPatientId from state:", medPatientId);
      }
    } else if (relationPatientId) {
      medPatientId = Number(relationPatientId);
      console.log("Using relationPatientId from state:", medPatientId);
    }

    const payload: any = {
      medicineOrderId: 0,
      orderType: "Medicine",
      patientId: medPatientId || 0,
      address: selectedLocation?.address || "",
      hNo: selectedLocation?.houseNumber || "",
      landMark: selectedLocation?.landmark || "",
      addressNickname: selectedLocation?.nickname
        ? selectedLocation.nickname.charAt(0).toUpperCase() +
          selectedLocation.nickname.slice(1)
        : "",
      deliveryDate: formattedDate,
      timeSlot: selectedTimeSlot || "",
      isSelfService,
      paymentDetails: displayedTotal.toFixed(2),
      isPaymentDone: !!paymentData,
      createdBy: patientId,
      statusId: statusId,
      handlingFee: 0,
      deliveryCharges: deliveryCharges,
      expectedDeliveryDate: formattedDate,
      deliveryNotes: "",
      razorpayOrderId: paymentData?.razorpayOrderId || "",
      razorpayPaymentId: paymentData?.razorpayPaymentId || "",
      razorpaySignature: paymentData?.razorpaySignature || "",
      paymentAmount: Number(displayedTotal.toFixed(2)),
      cartItems: cartItems.map((ci: any) => ({
        cartId: ci.cartId || 0,
        medicineOrderId: 0,
        medicineId: ci.medicineId || 0,
        patientId: patientId,
        medicineName: ci.medicineName || ci.name || "",
        quantity: ci.quantity || 1,
        price: ci.price || 0,
        offer: ci.offer || 0,
        discount: ci.discount || 0,
        totalPrice: Number(((ci.price || 0) * (ci.quantity || 1)).toFixed(2)),
        description: ci.description || "",
      })),
    };
    if (isSelfService) {
      payload.relationId = 0;
      payload.relationName = "";
      payload.relationAge = 0;
      payload.relationGender = "";
    } else if (selectedRelation) {
      payload.relationId = selectedRelation.masterDataId;
      payload.relationName = fullName;
      payload.relationAge = age ? Number(age) : 0;
      payload.relationGender = gender;
    }
    return payload;
  };
  // console.log("buildMedOrderPayload:", JSON.stringify(buildMedOrderPayload(), null, 2));
  // Medicine: save order after payment
  const saveMedOrder = async (paymentData: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) => {
    const payload = buildMedOrderPayload(paymentData);
    console.log(
      " Medicine Save Order Request Payload:",
      JSON.stringify(payload, null, 2),
    );
    try {
      const response: any = await axiosClient.post(
        ApiRoutes.MedicalOrders.saveOrder,
        payload,
      );
      console.log(
        "Medicine Save Order Response:",
        JSON.stringify(response, null, 2),
      );
      if (response && (response.isSuccess || response.success)) {
        console.log(
          "✅ Medicine Order Success. Showing toast and starting timeout...",
        );
        setToastMessageMed({
          title: "Order Success",
          subtitle:
            response.message || "Your medicine order was placed successfully!",
          type: "success",
        });
        setShowToastMed(true);
        setTimeout(() => {
          console.log("🕒 Timeout finished. Closing modal and navigating...");
          setShowToastMed(false);
          setShowPayment(false);
          if (patientType === "others") {
            setSelectedRelation(null);
            setFullName("");
            setAge("");
            setGender("");
            setrelationPatientId("");
            setIsEditMode(false);
            setEditingMember(null); // if you use this state
          }
          console.log("Navigating to orders screen...");
          router.replace("/(main)/orders");
        }, 1500);
      } else {
        console.log("❌ Medicine Order Failed:", response?.message);
        setToastMessageMed({
          title: "Order Failed",
          subtitle: response?.message || "Failed to place order.",
          type: "error",
        });
        setShowToastMed(true);
      }
    } catch (error) {
      console.error("[Booking] saveMedOrder error:", error);
      setToastMessageMed({
        title: "Order Error",
        subtitle: "Something went wrong.",
        type: "error",
      });
      setShowToastMed(true);
    }
  };

  // Medicine: handleBookNow (now like lab flow)
  const handleBookNowMed = async () => {
    // Validate only relation, fullName, age, gender as field errors
    if (patientType === "others") {
      let newFieldErrors = { relation: "", fullName: "", age: "", gender: "" };
      let hasError = false;
      if (!selectedRelation) {
        newFieldErrors.relation = "Please select relation type";
        hasError = true;
      }
      if (!fullName.trim()) {
        newFieldErrors.fullName = "Please enter full name";
        hasError = true;
      }
      if (!age.trim()) {
        newFieldErrors.age = "Please enter age";
        hasError = true;
      }
      if (!gender.trim()) {
        newFieldErrors.gender = "Please select gender";
        hasError = true;
      }
      setFieldErrors(newFieldErrors);
      setErrors("");
      if (hasError) return;
    } else {
      setFieldErrors({ relation: "", fullName: "", age: "", gender: "" });
      setErrors("");
    }

    const relationObj = labRelationTypes.find(
      (r) => r.name === (selectedRelation?.name || ""),
    );
    const relationId = relationObj ? relationObj.masterDataId : 0;
    let newRelationPatientId = null;

    // Always check if we need to save/update family member
    let shouldSaveOrUpdate = false;
    let oldMember = null;
    if (relationId !== 0 && Array.isArray(familyMembers)) {
      oldMember = familyMembers.find((m) => m.relationId === relationId);
      if (oldMember) {
        // Compare old and new data
        if (
          oldMember.fullName !== fullName ||
          String(oldMember.age) !== String(age) ||
          (oldMember.gender || "").toLowerCase() !== gender.toLowerCase()
        ) {
          shouldSaveOrUpdate = true;
        }
      } else {
        // No old member found, treat as new
        shouldSaveOrUpdate = true;
      }
    } else {
      // New member (relationId === 0)
      shouldSaveOrUpdate = false;
    }

    if (shouldSaveOrUpdate) {
      const payload = {
        empRelationId:
          isEditMode && editingMember
            ? editingMember.id
            : oldMember
              ? oldMember.empRelationId || oldMember.id || 0
              : 0,
        relationId,
        relationName: fullName,
        patientId: patientId,
        gender: gender,
        age: age ? Number(age) : 0,
        createdOn: new Date().toISOString(),
      };
      console.log("Payload for save/update handleBookNowMed :", payload);
      try {
        const saveResponse = await axiosClient.post(
          ApiRoutes.Employee.saveandupdaterelative,
          payload,
        );
        // Fetch updated family members
        console.log("Saved Responsive data:", saveResponse);
        const response = await axiosClient.get(
          ApiRoutes.Employee.GetPatientRelations(patientId),
        );
        console.log("Updated family members response:", response);
        let familyList = [];
        if (Array.isArray(response)) {
          familyList = response;
        } else if (response && response.data && Array.isArray(response.data)) {
          familyList = response.data;
        }
        // Try to find the just-saved/updated member by name, age, gender
        const match = familyList.find(
          (m) =>
            m.fullName === fullName &&
            String(m.age) === String(age) &&
            m.gender === gender,
        );
        if (match && match.patientId) {
          setrelationPatientId(match.patientId);
          newRelationPatientId = match.patientId;
        }
        setFamilyMembers(familyList);
        setToastMessageMed({
          title:
            isEditMode && editingMember
              ? "Family Member Updated"
              : "Family Member Added",
          subtitle:
            saveResponse?.data?.message ||
            (isEditMode && editingMember
              ? "Updated successfully!"
              : "Added successfully!"),
          type: "success",
        });
        setShowToastMed(true);
      } catch (error) {
        let errorMsg = "Something went wrong";
        if (error && typeof error === "object") {
          if (
            "response" in error &&
            error.response &&
            error.response.data &&
            error.response.data.message
          ) {
            errorMsg = error.response.data.message;
          } else if ("message" in error) {
            errorMsg = error.message;
          }
        }
        setToastMessageMed({
          title: "Save Failed",
          subtitle: errorMsg,
          type: "error",
        });
        setShowToastMed(true);
        return;
      }
    } else {
      // No changes, just use existing data
      if (relationId !== 0) {
        const response = await axiosClient.get(
          ApiRoutes.Employee.GetPatientRelations(patientId),
        );
        console.log("Updated family members response:", response);
        let familyList = [];
        if (Array.isArray(response)) {
          familyList = response;
        } else if (response && response.data && Array.isArray(response.data)) {
          familyList = response.data;
        }
        // Try to find the just-saved/updated member by name, age, gender
        const match = familyList.find(
          (m) =>
            m.fullName === fullName &&
            String(m.age) === String(age) &&
            m.gender === gender,
        );
        if (match && match.patientId) {
          setrelationPatientId(match.patientId);
          newRelationPatientId = match.patientId;
        }
        setFamilyMembers(familyList);
        // Optionally show a toast for no changes
        // setToastMessageMed({
        //   title: "No Changes",
        //   subtitle: "No changes detected in family member details.",
        //   type: "success"
        // });
        // setShowToastMed(true);
      }
      newRelationPatientId = relationId;
    }

    try {
      setLoading(true);
      const query = `?amount=${Math.round(displayedTotal * 100)}&patientId=${newRelationPatientId || patientId}&islivemode=${IS_RAZORPAY_LIVE_MODE}`;
      console.log(
        "\uD83D\uDCE4 Razorpay Order Request:",
        ApiRoutes.LabOrders.RazopayOrder + query,
      );
      const orderRes: any = await axiosClient.get(
        ApiRoutes.LabOrders.RazopayOrder + query,
      );
      console.log(
        "\uD83D\uDCE5 Razorpay Order Response:",
        JSON.stringify(orderRes, null, 2),
      );
      if (orderRes && orderRes.isSuccess && orderRes.order_id) {
        setRazorpayOrderId(orderRes.order_id);
        setShowPayment(true);
      } else {
        setToastMessageMed({
          title: "Order Error",
          subtitle: orderRes?.message || "Failed to create payment order.",
          type: "error",
        });
        setShowToastMed(true);
      }
    } catch (err) {
      setToastMessageMed({
        title: "Order Error",
        subtitle: "Failed to create payment order.",
        type: "error",
      });
      setShowToastMed(true);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmMedDate = (date: Date) => {
    setShowDatePicker(false);
    setSelectedDate(date);
    if (errors === "Please select delivery date") setErrors("");
  };

  const closeHandler = () => {
    router.back();
  };

  // ═══════════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════════
  function convertTo24HourFormat(time12hr: string): string {
    const [time, modifier] = time12hr.split(" ");
    let [hours, minutes] = time.split(":").map(Number);
    if (modifier === "PM" && hours !== 12) {
      hours += 12;
    }
    if (modifier === "AM" && hours === 12) {
      hours = 0;
    }
    return `${hours.toString().padStart(2, "0")}:${minutes.toString().padStart(2, "0")}`;
  }

  function isSlotCompleted(slot: string) {
    const [, end] = slot.split(" - ");
    //console.log("End Time to Parse:", end);
    const convertedEndTime = convertTo24HourFormat(end);
    // console.log("Converted End Time (24-hour):", convertedEndTime);
    const fullEndTime = `${dayjs(selectedDate).format("YYYY-MM-DD")} ${convertedEndTime}`;
    const endTime = dayjs(fullEndTime, "YYYY-MM-DD HH:mm");
    // console.log("Parsed End Time:", endTime.toString());
    const now = dayjs();
    // console.log("End Time:", endTime.format("YYYY-MM-DD HH:mm"));
    // console.log("Now Time:", now.format("YYYY-MM-DD HH:mm"));
    return endTime.isBefore(now);
  }
  if (isFromMedicalFlag) {
    // ─── MEDICINE FLOW RENDER ─────────────────────────────────────────
    const content = (
      <View
        style={{
          flex: 1,
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
          backgroundColor: "#fff",
        }}
      >
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.headerRow}>
            <Text style={styles.headerTitle}>Order Info</Text>
            <TouchableOpacity onPress={closeHandler} style={styles.closeButton}>
              <Image source={images.icons.close} style={styles.closeIcon} />
            </TouchableOpacity>
          </View>

          <KeyboardAwareScrollView
            style={styles.content}
            showsVerticalScrollIndicator={false}
            bottomOffset={10}
          >
            {/* Patient Details */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Patient Details</Text>
              <View style={styles.patientCard}>
                <View style={styles.radioGroup}>
                  <TouchableOpacity
                    style={[
                      styles.radioOption,
                      patientType === "self" && styles.selectedRadioOption,
                    ]}
                    onPress={() => setPatientType("self")}
                  >
                    <View
                      style={[
                        styles.customRadio,
                        patientType === "self" && styles.customRadioSelected,
                      ]}
                    >
                      {patientType === "self" && (
                        <View style={styles.customRadioInner} />
                      )}
                    </View>
                    <Text
                      style={[
                        styles.radioLabel,
                        patientType === "self" && styles.selectedRadioLabel,
                      ]}
                    >
                      Self Service
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.radioOption,
                      patientType === "others" && styles.selectedRadioOption,
                    ]}
                    onPress={() => setPatientType("others")}
                  >
                    <View
                      style={[
                        styles.customRadio,
                        patientType === "others" && styles.customRadioSelected,
                      ]}
                    >
                      {patientType === "others" && (
                        <View style={styles.customRadioInner} />
                      )}
                    </View>
                    <Text
                      style={[
                        styles.radioLabel,
                        patientType === "others" && styles.selectedRadioLabel,
                      ]}
                    >
                      For Others
                    </Text>
                  </TouchableOpacity>
                </View>

                {patientType === "others" && (
                  <View style={styles.othersForm}>
                    <View style={styles.formField}>
                      <Text style={styles.fieldLabel}>Relation Type</Text>
                      <TouchableOpacity
                        style={styles.dropdown}
                        onPress={() => setShowRelationDropdown(true)}
                      >
                        <Text style={styles.dropdownText}>
                          {selectedRelation
                            ? selectedRelation.name
                            : "Select Relation"}
                        </Text>
                        <Image
                          source={images.arrowdown as any}
                          style={styles.dropdownIcon}
                        />
                      </TouchableOpacity>
                      {fieldErrors.relation ? (
                        <Text
                          style={{
                            color: "#ff0000",
                            fontSize: 13,
                            marginTop: 4,
                          }}
                        >
                          {fieldErrors.relation}
                        </Text>
                      ) : null}
                    </View>
                    <View style={styles.formField}>
                      <Text style={styles.fieldLabel}>Full Name</Text>
                      <TextInput
                        style={styles.textInput}
                        value={fullName}
                        onChangeText={(text) => {
                          setFullName(text);
                          if (fieldErrors.fullName) {
                            setFieldErrors((prev) => ({
                              ...prev,
                              fullName: "",
                            }));
                          }
                        }}
                        placeholder="Enter"
                        placeholderTextColor="#999"
                      />
                      {fieldErrors.fullName ? (
                        <Text
                          style={{
                            color: "#ff0000",
                            fontSize: 13,
                            marginTop: 4,
                          }}
                        >
                          {fieldErrors.fullName}
                        </Text>
                      ) : null}
                    </View>
                    <View style={styles.formField}>
                      <Text style={styles.fieldLabel}>Age</Text>
                      <TextInput
                        style={styles.textInput}
                        value={age}
                        onChangeText={(text) => {
                          setAge(text);
                          if (fieldErrors.age) {
                            setFieldErrors((prev) => ({ ...prev, age: "" }));
                          }
                        }}
                        placeholder="Enter"
                        placeholderTextColor="#999"
                        keyboardType="numeric"
                      />
                      {fieldErrors.age ? (
                        <Text
                          style={{
                            color: "#ff0000",
                            fontSize: 13,
                            marginTop: 4,
                          }}
                        >
                          {fieldErrors.age}
                        </Text>
                      ) : null}
                    </View>
                    <View style={styles.formField}>
                      <Text style={styles.fieldLabel}>Gender</Text>
                      <TouchableOpacity
                        style={styles.dropdown}
                        onPress={() => setShowGenderDropdown(true)}
                      >
                        <Text style={styles.dropdownText}>
                          {gender || "Select"}
                        </Text>
                        <Image
                          source={images.arrowdown as any}
                          style={styles.dropdownIcon}
                        />
                      </TouchableOpacity>
                      {fieldErrors.gender ? (
                        <Text
                          style={{
                            color: "#ff0000",
                            fontSize: 13,
                            marginTop: 4,
                          }}
                        >
                          {fieldErrors.gender}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                )}
              </View>
            </View>

            {/* Service Address */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Service Address</Text>

              {selectedLocation ? (
                <View style={styles.addressCard}>
                  <View style={styles.addressHeader}>
                    <View style={styles.addressInfo}>
                      <Text style={styles.addressNickname}>
                        {selectedLocation.nickname.charAt(0).toUpperCase() +
                          selectedLocation.nickname.slice(1)}
                      </Text>
                      <Text style={styles.addressText}>
                        {selectedLocation.houseNumber &&
                          `${selectedLocation.houseNumber}, `}
                        {selectedLocation.address}
                      </Text>
                      {selectedLocation.landmark && (
                        <Text style={styles.landmarkText}>
                          Near {selectedLocation.landmark}
                        </Text>
                      )}
                    </View>
                    <TouchableOpacity
                      style={styles.editAddressButton}
                      onPress={handleEditAddress}
                    >
                      <Text style={styles.editAddressText}>Edit</Text>
                    </TouchableOpacity>
                  </View>
                  <TouchableOpacity
                    style={styles.addnewaddressButton}
                    onPress={handleViewAddress}
                  >
                    <Text style={styles.AddressText}> Change Address</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View style={styles.addressCard}>
                  <Text
                    style={{
                      color: "#999",
                      fontSize: 12,
                      marginBottom: 10,
                      fontFamily: fonts.regular,
                    }}
                  >
                    No address found. Please add a new address.
                  </Text>
                  <TouchableOpacity
                    style={styles.addnewaddressButton}
                    onPress={handleViewAddress}
                  >
                    <Text style={styles.AddressText}>+ Add New Address</Text>
                  </TouchableOpacity>
                </View>
              )}
              {errors === "Please select or add new address" && (
                <Text style={{ color: "#ff0000", fontSize: 13, marginTop: 4 }}>
                  {errors}
                </Text>
              )}
            </View>

            {/* Medicine List */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Medicine List</Text>
              <View style={styles.medicineListCard}>
                <CartItemsList
                  noPadding
                  showPricingDetails={false}
                  items={cartItems.map((it: any, idx: number) => ({
                    id: (it.medicineId ?? it.id ?? idx).toString(),
                    name: it.medicineName || it.name || "",
                    price: Number(it.price || 0),
                    originalPrice: it.originalPrice,
                    quantity: Number(it.quantity || 1),
                    subtitle: it.pack || it.subtitle || "",
                    description: it.description || "",
                    cartId: it.cartId,
                  }))}
                  onIncreaseQuantity={(id) => {
                    const idx = cartItems.findIndex(
                      (it: any, i: number) =>
                        (it.medicineId ?? it.id ?? i).toString() === id,
                    );
                    if (idx !== -1) handleIncreaseQuantity(idx);
                  }}
                  onDecreaseQuantity={(id) => {
                    const idx = cartItems.findIndex(
                      (it: any, i: number) =>
                        (it.medicineId ?? it.id ?? i).toString() === id,
                    );
                    if (idx !== -1) handleDecreaseQuantity(idx);
                  }}
                  itemsTotal={itemsTotal}
                  deliveryCharges={deliveryCharges}
                  displayedTotal={displayedTotal}
                />
              </View>
            </View>

            {/* Delivery Charges */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Pricing Info</Text>
              <View style={styles.deliveryCardNew}>
                {/* Delivery Charges row hidden */}
                {/* <View style={styles.chargeRow}>
                  <Text
                    style={{
                      fontSize: 14,
                      color: "#333",
                      fontFamily: fonts.regular,
                    }}
                  >
                    Delivery Charges
                  </Text>
                  <Text style={styles.chargeValue}>₹{deliveryCharges}</Text>
                </View> */}
                {/* Local discount calculation for Pricing Info only */}
                {(() => {
                  return (
                    <View
                      style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                        marginBottom: 0,
                        marginTop: 5,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 14,
                          color: "#333",
                          fontFamily: fonts.regular,
                        }}
                      >
                        Offer Discount ({safeDiscountPercent}%)
                      </Text>
                      <Text
                        style={{
                          fontSize: 14,
                          color: colors.primary,
                          fontFamily: fonts.medium,
                        }}
                      >
                        -{"\u20B9"}
                        {medicineDiscountAmount.toFixed(2)}
                      </Text>
                    </View>
                  );
                })()}
                {/* <View style={styles.chargeRow}>
                  <Text style={styles.chargeLabel}>Delivery Charges</Text>
                  <Text style={styles.chargeValue}>₹{deliveryCharges}</Text>
                </View> */}
                <View style={styles.dividerSolid} />
                <View style={[styles.chargeRow, { marginTop: 5 }]}>
                  <Text style={styles.totalLabelNew}>TO PAY</Text>
                  <Text style={styles.totalValueNew}>
                    ₹{displayedTotal.toFixed(2)}
                  </Text>
                </View>
              </View>
            </View>

            {/* Cancellation Policy */}

            <View style={styles.cancellsection}>
              <Text style={styles.sectionTitle}>Cancellation Policy</Text>
              <View style={styles.policyCard}>
                <Text style={styles.policyText}>
                  Free cancellation is done more than 2 hrs before the service
                  or if a professional isn&apos;t assigned. A fee will be
                  charged otherwise.
                </Text>
                <TouchableOpacity style={styles.learnMoreButton}>
                  <Text style={styles.learnMoreText}>Learn more</Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAwareScrollView>

          {/* Book Now Button */}
          <View style={styles.footer}>
            <PrimaryButton
              title={`Confirm & Pay \u20B9${displayedTotal.toFixed(2)}`}
              onPress={handleBookNowMed}
              style={{ width: "100%" }}
              disabled={loading}
              loading={loading}
            />
          </View>

          {/* Payment Gateway Modal for Medicine (like lab flow) */}
          <Modal
            visible={showPayment}
            animationType="slide"
            presentationStyle="fullScreen"
            onRequestClose={() => {
              setShowPayment(false);
              setToastMessageMed({
                title: "Payment Not Completed",
                subtitle: "You exited before completing the payment.",
                type: "error",
              });
              setShowToastMed(true);
            }}
          >
            <View style={{ flex: 1 }}>
              <RazorpayPaymentScreen
                key={razorpayOrderId}
                amount={Math.round(displayedTotal * 100)}
                name={userData?.fullName || ""}
                email={userData?.emailAddress || ""}
                contact={userData?.mobileNo || ""}
                orderId={razorpayOrderId}
                onSuccess={(data) => {
                  setShowPayment(false);
                  saveMedOrder({
                    razorpayOrderId:
                      data.razorpay_order_id || razorpayOrderId || "",
                    razorpayPaymentId: data.razorpay_payment_id || "",
                    razorpaySignature: data.razorpay_signature || "",
                  });
                }}
                onFailure={(err) => {
                  setShowConfirmExit(false);
                  setTimeout(() => {
                    setShowPayment(false);
                    if (err?.cancelled) {
                      if (isFromMedicalFlag) {
                        setToastMessageMed({
                          title: "Payment Cancelled",
                          subtitle: "Payment not completed.",
                          type: "error",
                        });
                        setShowToastMed(true);
                      } else {
                        setToastMessageLab({
                          title: "Payment Cancelled",
                          subtitle: "Payment not completed.",
                          type: "error",
                        });
                        setShowToastLab(true);
                      }
                    } else {
                      if (isFromMedicalFlag) {
                        setToastMessageMed({
                          title: "Payment Failed",
                          subtitle: "Your payment was not completed.",
                          type: "error",
                        });
                        setShowToastMed(true);
                      } else {
                        setToastMessageLab({
                          title: "Payment Failed",
                          subtitle: "Your payment was not completed.",
                          type: "error",
                        });
                        setShowToastLab(true);
                      }
                    }
                  }, 300);
                }}
              />
            </View>
          </Modal>

          {/* Relation Type Dropdown Modal */}
          <Modal
            visible={showRelationDropdown}
            transparent={true}
            animationType="fade"
            onRequestClose={() => setShowRelationDropdown(false)}
          >
            <TouchableOpacity
              style={styles.modalOverlay}
              onPress={() => setShowRelationDropdown(false)}
            >
              <View style={styles.dropdownModal}>
                {labRelationTypes.map((relation, index) => (
                  <TouchableOpacity
                    key={relation.masterDataId}
                    style={styles.dropdownOption}
                    onPress={() => {
                      setSelectedRelation(relation);
                      if (fieldErrors && typeof setFieldErrors === "function") {
                        setFieldErrors((prev) => ({ ...prev, relation: "" }));
                      }
                      fetchRelationDetails(relation.masterDataId);
                      setShowRelationDropdown(false);
                    }}
                  >
                    <Text style={styles.dropdownOptionText}>
                      {relation.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </TouchableOpacity>
          </Modal>

          {/* Gender Dropdown Modal */}
          <Modal
            visible={showGenderDropdown}
            transparent={true}
            animationType="fade"
            onRequestClose={() => setShowGenderDropdown(false)}
          >
            <TouchableOpacity
              style={styles.modalOverlay}
              onPress={() => setShowGenderDropdown(false)}
            >
              <View style={styles.dropdownModal}>
                {genderOptions.map((genderOption, index) => (
                  <TouchableOpacity
                    key={index}
                    style={styles.dropdownOption}
                    onPress={() => {
                      setGender(genderOption);
                      if (fieldErrors && typeof setFieldErrors === "function") {
                        setFieldErrors((prev) => ({ ...prev, gender: "" }));
                      }
                      setShowGenderDropdown(false);
                    }}
                  >
                    <Text style={styles.dropdownOptionText}>
                      {genderOption}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </TouchableOpacity>
          </Modal>

          {/* Date Picker */}
          <NativeDatePickerModal
            visible={showDatePicker}
            value={selectedDate || new Date()}
            onCancel={() => setShowDatePicker(false)}
            onConfirm={handleConfirmMedDate}
            minimumDate={new Date()}
          />

          {/* All Address View Modal */}
          {patientId && (
            <AddressSelection
              visible={addressVisible}
              patientId={patientId || 0}
              onSelect={(addressId) => {
                setAddressVisible(false);
                if (addressId) {
                  fetchAddressById(addressId.toString());
                }
              }}
              onAddNew={() => {
                setEditAddressId(null);
                setAddressVisible(false);
                setLocationModalVisible(true);
              }}
              onEdit={(addressId) => {
                setAddressVisible(false);
                setEditAddressId(addressId);
                setLocationModalVisible(true);
              }}
              onClose={() => setAddressVisible(false)}
              onAddressChanged={() => {
                // Refresh addresses in Booking screen when changed from AddressSelection
                if (typeof fetchAddresses === "function") fetchAddresses();
              }}
              getCount={(count) => {
                setAddressCount(count);
              }}
            />
          )}

          {/* Location Selection Modal */}
          <LocationSelection
            visible={locationModalVisible}
            addressId={editAddressId}
            onClose={() => setLocationModalVisible(false)}
             count={addressCount} // Pass the count of addresses to LocationSelection
            setCount={(count) => {
              console.log(
                "Address count updated from LocationSelection:",
                count,
              );
              setAddressCount(count); // Update the address count in Booking screen
              if (count > 1) setAddressVisible(true);
            }}
            onLocationSelected={(newAddress) => {
               const addressWithId = {
                id: Date.now().toString(),
                ...newAddress,
              };
              const addressId = {
                addressId: Number(addressWithId.id),
                address: newAddress.address,
                houseNumber: newAddress.houseNumber ?? "",
                landmark: newAddress.landmark ?? "",
                nickname: newAddress.nickname ?? "",
              };

              // setSavedAddresses((prev) => [
              //   ...prev,
              //   { id: Date.now().toString(), ...newAddress },
              // ]);
              // setLocationModalVisible(false);
              // setAddressVisible(true);

              setSavedAddresses((prev) => [...prev, addressWithId]);
              setLocationModalVisible(false);
              fetchAddresses();
            }}
          />

          {/* Toast Notification */}
          <Toast
            visible={showToastMed}
            title={toastMessageMed.title}
            subtitle={toastMessageMed.subtitle}
            type={toastMessageMed.type}
            onHide={() => setShowToastMed(false)}
            duration={3000}
          />
        </View>
      </View>
    );

    return content;
  }

  // ─── LAB TEST FLOW RENDER ───────────────────────────────────────────
  return (
    <>
      <View
        style={{
          flex: 1,
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
          backgroundColor: "#fff",
        }}
      >
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.headerRow}>
            <Text style={styles.headerTitle}>Order Info</Text>
            <TouchableOpacity onPress={closeHandler} style={styles.closeButton}>
              <Image source={images.icons.close} style={styles.closeIcon} />
            </TouchableOpacity>
          </View>

          <KeyboardAwareScrollView
            style={styles.content}
            showsVerticalScrollIndicator={false}
            bottomOffset={10}
          >
            {/* Service Information */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Service Information</Text>
              <View style={styles.serviceCard}>
                <View style={styles.serviceHeader}>
                  <Text style={styles.serviceName}>{serviceName}</Text>
                  {type !== "ambulance" && type !== "wellness" && (
                    <View style={{ flexDirection: "column", gap: 2 }}>
                      <Text style={styles.serviceLocation}>
                        {isAtHome ? "AT-HOME" : "AT-LAB"}
                      </Text>
                      {/* <TouchableOpacity
                        style={styles.editAddressButton1}
                        onPress={handleEdit}
                      >
                        <Text style={styles.editAddressText}>Edit</Text>
                      </TouchableOpacity> */}
                    </View>
                  )}
                </View>
                {type !== "ambulance" &&
                  type !== "wellness" &&
                  type !== "scans" && (
                    <Text
                      style={{
                        fontSize: 10,
                        color: "#000000",
                        fontFamily: fonts.regular,
                      }}
                    >
                      Report within {reportTime}
                    </Text>
                  )}

                <View style={styles.serviceDivider} />

                <View style={styles.serviceFooter}>
                  {type === "scans" && selectedDiagCenter && (
                    <>
                      <View
                        style={{ alignItems: "flex-start", marginBottom: 8 }}
                      >
                        <View style={{ marginBottom: 8 }}>
                          <Text style={styles.serviceCenter}>
                            {selectedDiagCenter.centerName} - <Text style={styles.centerDistance}>
                              {selectedDiagCenter.distanceKm?.toFixed(2)} km away
                            </Text>
                          </Text>
                          <Text style={styles.centerAddress}>
                            {selectedDiagCenter.address}
                          </Text>
                          {/* <Text style={styles.centerDistance}>
                            {selectedDiagCenter.distanceKm?.toFixed(2)} km away
                          </Text> */}
                        </View>
                      </View>
                    </>
                  )}
                  {type !== "scans" && (
                    <>
                      <Text style={styles.servicePrice}>
                        {"\u20B9"}
                        {servicePrice}
                      </Text>
                    </>
                  )}
                </View>
              </View>
            </View>

            {/* Service Address */}
            {type !== "scans" && type !== "wellness" && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Service Address</Text>
                {selectedLocation ? (
                  <View style={styles.addressCard}>
                    <View style={styles.addressHeader}>
                      <View style={styles.addressInfo}>
                        <Text style={styles.addressNickname}>
                          {selectedLocation.nickname.charAt(0).toUpperCase() +
                            selectedLocation.nickname.slice(1)}
                        </Text>
                        <Text style={styles.addressText}>
                          {selectedLocation.houseNumber &&
                            `${selectedLocation.houseNumber}, `}
                          {selectedLocation.address}
                        </Text>
                        {selectedLocation.landmark && (
                          <Text style={styles.landmarkText}>
                            Near {selectedLocation.landmark}
                          </Text>
                        )}
                      </View>
                      <TouchableOpacity
                        style={styles.editAddressButton}
                        onPress={handleEditAddress}
                      >
                        <Text style={styles.editAddressText}>Edit</Text>
                      </TouchableOpacity>
                    </View>
                    <TouchableOpacity
                      style={styles.addnewaddressButton}
                      onPress={handleViewAddress}
                    >
                      <Text style={styles.AddressText}>Change Address</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={styles.addressCard}>
                    <Text
                      style={{
                        color: "#999",
                        fontSize: 12,
                        marginBottom: 0,
                        fontFamily: fonts.regular,
                      }}
                    >
                      No address found. Please add a new address.
                    </Text>
                    <TouchableOpacity
                      style={styles.addnewaddressButton}
                      onPress={handleViewAddress}
                    >
                      <Text style={styles.AddressText}>+ Add New Address</Text>
                    </TouchableOpacity>
                  </View>
                )}
                {errors === "Please select or add new address" && (
                  <Text
                    style={{ color: "#ff0000", fontSize: 13, marginTop: 4 }}
                  >
                    {errors}
                  </Text>
                )}
              </View>
            )}

            {type !== "wellness" && (
              <>
                {/* Sample Pickup Date & Time */}
                <View style={styles.section}>
                  {type === "scans" ? (
                    <Text style={styles.sectionTitle}>
                      Schedule Date & Time
                    </Text>
                  ) : (
                    <Text style={styles.sectionTitle}>
                      Sample Pickup Date & Time
                    </Text>
                  )}

                  <View style={styles.dateTimeCard}>
                    <View style={styles.dateSection}>
                      <Text style={styles.fieldLabel}>Service Start Date</Text>
                      <TouchableOpacity
                        style={styles.dateInput}
                        onPress={() => setShowDatePicker(true)}
                      >
                        <Text
                          style={[
                            styles.dateText,
                            !selectedDate && styles.placeholderText,
                          ]}
                        >
                          {selectedDate
                            ? displayDateLab(selectedDate)
                            : "dd/mm/yyyy"}
                        </Text>
                        <Image
                          source={images.icons.calendar}
                          style={styles.calendarIcon}
                        />
                      </TouchableOpacity>
                      {errors === "Please select service start date" && (
                        <Text
                          style={{
                            color: "#ff0000",
                            fontSize: 13,
                            marginTop: 4,
                            fontFamily: fonts.regular,
                          }}
                        >
                          {errors}
                        </Text>
                      )}
                    </View>

                    <View style={styles.timeSection}>
                      <Text style={styles.fieldLabel}>Select Time Slot</Text>
                      <View style={styles.timeSlotsContainer}>
                        {labTimeSlots.map((slot, index) => (
                          <TouchableOpacity
                            key={index}
                            style={[
                              styles.timeSlot,
                              selectedTimeSlot === slot &&
                                styles.selectedTimeSlot,
                              isSlotCompleted(slot) && { opacity: 0.5 },
                            ]}
                            onPress={() => {
                              if (!isSlotCompleted(slot)) {
                                setSelectedTimeSlot(slot);
                                if (errors === "Please select time slot")
                                  setErrors("");
                              }
                            }}
                            disabled={isSlotCompleted(slot)}
                          >
                            <Text
                              style={[
                                styles.timeSlotText,
                                selectedTimeSlot === slot &&
                                  styles.selectedTimeSlotText,
                              ]}
                            >
                              {selectedTimeSlot === slot ? `${slot}` : slot}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                      {errors === "Please select time slot" && (
                        <Text
                          style={{
                            color: "#ff0000",
                            fontSize: 13,
                            marginTop: 4,
                          }}
                        >
                          {errors}
                        </Text>
                      )}
                    </View>
                  </View>
                </View>

                {/* Patient Details */}
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Patient Details</Text>
                  <View style={styles.patientCard}>
                    <View style={styles.radioGroup}>
                      <TouchableOpacity
                        style={[
                          styles.radioOption,
                          patientType === "self" && styles.selectedRadioOption,
                        ]}
                        onPress={() => setPatientType("self")}
                      >
                        <View
                          style={[
                            styles.customRadio,
                            patientType === "self" &&
                              styles.customRadioSelected,
                          ]}
                        >
                          {patientType === "self" && (
                            <View style={styles.customRadioInner} />
                          )}
                        </View>
                        <Text
                          style={[
                            styles.radioLabel,
                            patientType === "self" && styles.selectedRadioLabel,
                          ]}
                        >
                          Self Service
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.radioOption,
                          patientType === "others" &&
                            styles.selectedRadioOption,
                        ]}
                        onPress={() => setPatientType("others")}
                      >
                        <View
                          style={[
                            styles.customRadio,
                            patientType === "others" &&
                              styles.customRadioSelected,
                          ]}
                        >
                          {patientType === "others" && (
                            <View style={styles.customRadioInner} />
                          )}
                        </View>
                        <Text
                          style={[
                            styles.radioLabel,
                            patientType === "others" &&
                              styles.selectedRadioLabel,
                          ]}
                        >
                          For Others
                        </Text>
                      </TouchableOpacity>
                    </View>

                    {patientType === "others" && (
                      <View style={styles.othersForm}>
                        <View style={styles.formField}>
                          <Text style={styles.fieldLabel}>Relation Type</Text>
                          <TouchableOpacity
                            style={styles.dropdown}
                            onPress={() => setShowRelationDropdown(true)}
                          >
                            <Text style={styles.dropdownText}>
                              {selectedRelation
                                ? selectedRelation.name
                                : "Select Relation"}
                            </Text>
                            <Image
                              source={images.arrowdown as any}
                              style={styles.dropdownIcon}
                            />
                          </TouchableOpacity>
                          {fieldErrors.relation ? (
                            <Text
                              style={{
                                color: "#ff0000",
                                fontSize: 13,
                                marginTop: 4,
                              }}
                            >
                              {fieldErrors.relation}
                            </Text>
                          ) : null}
                        </View>
                        <View style={styles.formField}>
                          <Text style={styles.fieldLabel}>Full Name</Text>
                          <TextInput
                            style={styles.textInput}
                            value={fullName}
                            onChangeText={(text) => {
                              setFullName(text);
                              if (fieldErrors.fullName) {
                                setFieldErrors((prev) => ({
                                  ...prev,
                                  fullName: "",
                                }));
                              }
                            }}
                            placeholder="Enter"
                            placeholderTextColor="#999"
                          />
                          {fieldErrors.fullName ? (
                            <Text
                              style={{
                                color: "#ff0000",
                                fontSize: 13,
                                marginTop: 4,
                              }}
                            >
                              {fieldErrors.fullName}
                            </Text>
                          ) : null}
                        </View>
                        <View style={styles.formField}>
                          <Text style={styles.fieldLabel}>Age</Text>
                          <TextInput
                            style={styles.textInput}
                            value={age}
                            onChangeText={(text) => {
                              setAge(text);
                              if (fieldErrors.age) {
                                setFieldErrors((prev) => ({
                                  ...prev,
                                  age: "",
                                }));
                              }
                            }}
                            placeholder="Enter"
                            placeholderTextColor="#999"
                            keyboardType="numeric"
                          />
                          {fieldErrors.age ? (
                            <Text
                              style={{
                                color: "#ff0000",
                                fontSize: 13,
                                marginTop: 4,
                              }}
                            >
                              {fieldErrors.age}
                            </Text>
                          ) : null}
                        </View>
                        <View style={styles.formField}>
                          <Text style={styles.fieldLabel}>Gender</Text>
                          <TouchableOpacity
                            style={styles.dropdown}
                            onPress={() => setShowGenderDropdown(true)}
                          >
                            <Text style={styles.dropdownText}>
                              {gender || "Select"}
                            </Text>
                            <Image
                              source={images.arrowdown as any}
                              style={styles.dropdownIcon}
                            />
                          </TouchableOpacity>
                          {fieldErrors.gender ? (
                            <Text
                              style={{
                                color: "#ff0000",
                                fontSize: 13,
                                marginTop: 4,
                              }}
                            >
                              {fieldErrors.gender}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    )}
                  </View>
                </View>
              </>
            )}
            {/* Order Summary */}

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Order Summary</Text>
              <View style={styles.deliveryCard}>
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    marginBottom: 8,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 14,
                      color: "#333",
                      fontFamily: fonts.regular,
                    }}
                  >
                    Item Price
                  </Text>
                  <Text
                    style={{
                      fontSize: 14,
                      color: "#333",
                      fontFamily: fonts.medium,
                    }}
                  >
                    {"\u20B9"}
                    {servicePrice}
                  </Text>
                </View>
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    marginBottom: 8,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 14,
                      color: colors.primaryText,
                      fontFamily: fonts.regular,
                    }}
                  >
                    Offer Discount ({discountPercent}%)
                  </Text>
                  <Text
                    style={{
                      fontSize: 14,
                      color: colors.primary,
                      fontFamily: fonts.medium,
                    }}
                  >
                    -{"\u20B9"}
                    {discountAmount}
                  </Text>
                </View>
                <View
                  style={{
                    height: 1,
                    backgroundColor: "#eee",
                    marginVertical: 8,
                  }}
                />
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 14,
                      color: "#333",
                      fontFamily: fonts.bold,
                    }}
                  >
                    To Pay
                  </Text>
                  <Text
                    style={{
                      fontFamily: fonts.bold,
                      fontSize: 14,
                      color: colors.primary,
                    }}
                  >
                    {"\u20B9"}
                    {totalAmount}
                  </Text>
                </View>
              </View>
              {/* {(type === "scans") && (
                <View style={styles.paydiacontainer}>
                  <Text style={styles.paytext}>Pay at Diagnstic Center</Text>
                </View>
              )} */}
            </View>

            <View style={styles.cancellsection}>
              <Text style={styles.sectionTitle}>Cancellation Policy</Text>
              <View style={styles.policyCard}>
                <Text style={styles.policyText}>
                  Free cancellation is done more than 2 hrs before the service
                  or if a professional isn&apos;t assigned. A fee will be
                  charged otherwise.
                </Text>
                <TouchableOpacity style={styles.learnMoreButton}>
                  <Text style={styles.learnMoreText}>Learn more</Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAwareScrollView>

          {/* Book Now Button */}
          {type === "scans" ? (
            <View style={styles.footer}>
              <PrimaryButton
                title={`Confirm & Pay \u20B9${totalAmount}`}
                onPress={handleBookNowScan}
                style={{ width: "100%" }}
                disabled={loading}
                loading={loading}
              />
            </View>
          ) : type === "wellness" ? (
            <View style={styles.footer}>
              <PrimaryButton
                title={`Confirm & Pay wellness \u20B9${totalAmount}`}
                onPress={handleBookWellness}
                style={{ width: "100%" }}
                loading={loading}
              />
              {/* Select Patient Modal for Wellness */}
              <SelectPatientModal
                visible={showSelectPatientModal}
                onClose={() => setShowSelectPatientModal(false)}
                onSelect={handlePatientSelected}
                patientId={patientId}
              />
            </View>
          ) : (
            <View style={styles.footer}>
              <PrimaryButton
                title={`Confirm & Pay \u20B9${totalAmount}`}
                onPress={handleBookNowLab}
                style={{ width: "100%" }}
                disabled={loading}
                loading={loading}
              />
            </View>
          )}

          {/* Relation Type Dropdown Modal */}
          <Modal
            visible={showRelationDropdown}
            transparent={true}
            animationType="fade"
            onRequestClose={() => setShowRelationDropdown(false)}
          >
            <TouchableOpacity
              style={styles.modalOverlay}
              onPress={() => setShowRelationDropdown(false)}
            >
              <View style={styles.dropdownModal}>
                {labRelationTypes.map((relation, index) => (
                  <TouchableOpacity
                    key={relation.masterDataId}
                    style={styles.dropdownOption}
                    onPress={() => {
                      setSelectedRelation(relation);
                      if (fieldErrors && typeof setFieldErrors === "function") {
                        setFieldErrors((prev) => ({ ...prev, relation: "" }));
                      }
                      fetchRelationDetails(relation.masterDataId);
                      setShowRelationDropdown(false);
                    }}
                  >
                    <Text style={styles.dropdownOptionText}>
                      {relation.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </TouchableOpacity>
          </Modal>

          {/* Gender Dropdown Modal */}
          <Modal
            visible={showGenderDropdown}
            transparent={true}
            animationType="fade"
            onRequestClose={() => setShowGenderDropdown(false)}
          >
            <TouchableOpacity
              style={styles.modalOverlay}
              onPress={() => setShowGenderDropdown(false)}
            >
              <View style={styles.dropdownModal}>
                {genderOptions.map((genderOption, index) => (
                  <TouchableOpacity
                    key={index}
                    style={styles.dropdownOption}
                    onPress={() => {
                      setGender(genderOption);
                      if (fieldErrors && typeof setFieldErrors === "function") {
                        setFieldErrors((prev) => ({ ...prev, gender: "" }));
                      }
                      setShowGenderDropdown(false);
                    }}
                  >
                    <Text style={styles.dropdownOptionText}>
                      {genderOption}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </TouchableOpacity>
          </Modal>

          {/* Razorpay Payment Modal */}
          <Modal
            visible={showPayment}
            animationType="slide"
            presentationStyle="fullScreen"
            onRequestClose={() => {
              setShowPayment(false);
              if (isFromMedicalFlag) {
                setToastMessageMed({
                  title: "Payment Not Completed",
                  subtitle: "You exited before completing the payment.",
                  type: "error",
                });
                setShowToastMed(true);
              } else {
                setToastMessageLab({
                  title: "Payment Not Completed",
                  subtitle: "You exited before completing the payment.",
                  type: "error",
                });
                setShowToastLab(true);
              }
            }}
          >
            <View style={{ flex: 1 }}>
              <RazorpayPaymentScreen
                key={razorpayOrderId}
                amount={
                  isFromMedicalFlag
                    ? Math.round(displayedTotal * 100)
                    : totalAmount * 100
                }
                name={userData?.fullName || ""}
                email={userData?.emailAddress || ""}
                contact={userData?.mobileNo || ""}
                orderId={razorpayOrderId}
                onSuccess={(data) => {
                  setShowPayment(false);
                  if (isFromMedicalFlag) {
                    saveMedOrder({
                      razorpayOrderId:
                        data.razorpay_order_id || razorpayOrderId || "",
                      razorpayPaymentId: data.razorpay_payment_id || "",
                      razorpaySignature: data.razorpay_signature || "",
                    });
                  } else if (type === "ambulance") {
                    saveAmbulanceOrder({
                      razorpayOrderId:
                        data.razorpay_order_id || razorpayOrderId || "",
                      razorpayPaymentId: data.razorpay_payment_id || "",
                      razorpaySignature: data.razorpay_signature || "",
                    });
                  } else if (type === "scans") {
                    saveBookNowScan({
                      razorpayOrderId:
                        data.razorpay_order_id || razorpayOrderId || "",
                      razorpayPaymentId: data.razorpay_payment_id || "",
                      razorpaySignature: data.razorpay_signature || "",
                    });
                  } else if (type === "wellness") {
                    saveWellnessOrder({
                      razorpayOrderId:
                        data.razorpay_order_id || razorpayOrderId || "",
                      razorpayPaymentId: data.razorpay_payment_id || "",
                      razorpaySignature: data.razorpay_signature || "",
                    });
                  } else {
                    saveLabOrder({
                      razorpayOrderId:
                        data.razorpay_order_id || razorpayOrderId || "",
                      razorpayPaymentId: data.razorpay_payment_id || "",
                      razorpaySignature: data.razorpay_signature || "",
                    });
                  }
                }}
                onFailure={(err) => {
                  setShowConfirmExit(false);
                  setTimeout(() => {
                    setShowPayment(false);
                    if (err?.cancelled) {
                      if (isFromMedicalFlag) {
                        setToastMessageMed({
                          title: "Payment Cancelled",
                          subtitle: "Payment not completed.",
                          type: "error",
                        });
                        setShowToastMed(true);
                      } else {
                        setToastMessageLab({
                          title: "Payment Cancelled",
                          subtitle: "Payment not completed.",
                          type: "error",
                        });
                        setShowToastLab(true);
                      }
                    } else {
                      if (isFromMedicalFlag) {
                        setToastMessageMed({
                          title: "Payment Failed",
                          subtitle: "Your payment was not completed.",
                          type: "error",
                        });
                        setShowToastMed(true);
                      } else {
                        setToastMessageLab({
                          title: "Payment Failed",
                          subtitle: "Your payment was not completed.",
                          type: "error",
                        });
                        setShowToastLab(true);
                      }
                    }
                  }, 300);
                }}
              />
            </View>
          </Modal>

          {/* Date Picker */}
          <NativeDatePickerModal
            visible={showDatePicker}
            value={selectedDate || new Date()}
            onCancel={() => setShowDatePicker(false)}
            onConfirm={handleConfirmLabDate}
            minimumDate={
              isTodayAvailable
                ? new Date()
                : (() => {
                    let d = new Date();
                    d.setDate(d.getDate() + 1);
                    return d;
                  })()
            }
          />

          {/* All Address View Modal */}
          {patientId && (
            <AddressSelection
              visible={addressVisible}
              patientId={patientId || 0}
              onSelect={(addressId) => {
                setAddressVisible(false);
                if (addressId) {
                  fetchAddressById(addressId.toString());
                }
              }}
              onAddNew={() => {
                setEditAddressId(null);
                setAddressVisible(false);
                setLocationModalVisible(true);
              }}
              onEdit={(addressId) => {
                setAddressVisible(false);
                setEditAddressId(addressId);
                setLocationModalVisible(true);
              }}
              onClose={() => setAddressVisible(false)}
              onAddressChanged={() => {
                console.log("Address changed, refreshing addresses...");
                // Refresh addresses in Booking screen when changed from AddressSelection
                if (typeof fetchAddresses === "function") fetchAddresses();
              }}
              getCount={(count) => {
                setAddressCount(count);
              }}
            />
          )}

          {/* Location Selection Modal */}
          <LocationSelection
            visible={locationModalVisible}
            addressId={editAddressId}
            onClose={() => setLocationModalVisible(false)}
            count={addressCount} // Pass the count of addresses to LocationSelection
            setCount={(count) => {
              console.log(
                "Address count updated from LocationSelection:",
                count,
              );
              setAddressCount(count); // Update the address count in Booking screen
              if (count > 1) setAddressVisible(true);
            }}
            onLocationSelected={(newAddress) => {
              console.log("New address selected:", newAddress);
              const addressWithId = {
                id: Date.now().toString(),
                ...newAddress,
              };
              const addressId = {
                addressId: Number(addressWithId.id),
                address: newAddress.address,
                houseNumber: newAddress.houseNumber ?? "",
                landmark: newAddress.landmark ?? "",
                nickname: newAddress.nickname ?? "",
              };

              setSavedAddresses((prev) => [...prev, addressWithId]);
              setLocationModalVisible(false);
              fetchAddresses();
              // setAddressVisible(true);
            }}
          />
        </View>
      </View>

      {/* Toast Notification */}
      <Toast
        visible={showToastLab}
        title={toastMessageLab.title}
        subtitle={toastMessageLab.subtitle}
        type={toastMessageLab.type}
        onHide={() => setShowToastLab(false)}
        duration={3000}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg_rest,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: getResponsiveSpacing(20),
    // paddingTop: getResponsiveSpacing(20),
    paddingBottom: getResponsiveSpacing(15),
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
    justifyContent: "space-between",
  },
  headerTitle: {
    fontWeight: "700",
    fontSize: getResponsiveFontSize(16),
    color: colors.black,
  },
  backButton: {
    padding: 4,
  },
  content: {
    flex: 1,
    paddingHorizontal: getResponsiveSpacing(20),
    // backgroundColor: '#fff',
  },
  section: {
    marginTop: getResponsiveSpacing(0),
    // backgroundColor: '#fff',
  },
  paydiacontainer: {
    marginTop: getResponsiveSpacing(2),
  },
  paytext: {
    fontSize: 11,
    color: colors.primary,
    fontFamily: fonts.medium,
  },

  cancellsection: {
    marginTop: getResponsiveSpacing(10),
    marginBottom: getResponsiveSpacing(10),
  },
  sectionTitle: {
    fontSize: 14,
    color: colors.primaryText,
    marginBottom: getResponsiveSpacing(5),
    marginTop: getResponsiveSpacing(10),
    fontWeight: "700",
  },
  serviceCard: {
    backgroundColor: "#fff",
    borderRadius: getResponsiveSpacing(12),
    padding: getResponsiveSpacing(16),
    borderWidth: 1,
    borderColor: "#dbdbdb",
    marginBottom: getResponsiveSpacing(5),
    // shadowColor: '#000',
    // shadowOffset: {
    //   width: 0,
    //   height: 2,
    // },
    // shadowOpacity: 0.1,
    // shadowRadius: 3.84,
    // elevation: 3,
  },
  serviceHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  serviceName: {
    fontSize: 15,
    color: "#000000",
    flex: 1,
    fontWeight: "700",
  },
  serviceLocation: {
    fontSize: 11,
    fontWeight: "400",
    color: colors.primaryText,
    fontFamily: fonts.regular,
  },
  serviceDivider: {
    height: 1,
    backgroundColor: "#f0f0f0",
    marginVertical: 12,
  },
  serviceFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  servicePrice: {
    fontSize: 16,
    color: colors.primaryText,
    fontWeight: "700",
  },
  serviceCenter: {
    fontSize: 15,
    color: colors.primary,
    fontWeight: "700",
  },
  centerAddress: {
    fontSize: 12,
    color: colors.primaryText,
    marginTop: 2,
    fontFamily: fonts.regular,
  },
  centerDistance: {
    fontSize: 15,
    color: colors.primaryText,
    marginTop: 2,
    fontFamily: fonts.regular,
  },
  dateTimeCard: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#dbdbdb",
    marginBottom: getResponsiveSpacing(5),
    // shadowColor: '#000',
    // shadowOffset: {
    //   width: 0,
    //   height: 2,
    // },
    // shadowOpacity: 0.1,
    // shadowRadius: 3.84,
    // elevation: 3,
  },
  dateSection: {
    marginBottom: 12,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: "400",
    color: "#333",
    marginBottom: 0,
    fontFamily: fonts.medium,
  },
  dateInput: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 6,
    backgroundColor: "#fff",
  },
  dateText: {
    fontSize: 13,
    color: "#333",
    fontFamily: fonts.regular,
  },
  placeholderText: {
    color: "#999",
  },
  calendarIcon: {
    width: 20,
    height: 20,
    tintColor: "#666",
  },
  timeSection: {
    marginTop: 6,
  },
  timeSlotsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 6,
  },
  timeSlot: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#ddd",
    backgroundColor: "#fff",
    color: colors.primaryText,
    fontFamily: fonts.regular,
  },
  selectedTimeSlot: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  timeSlotText: {
    fontSize: 11,
    color: colors.primaryText,
    fontFamily: fonts.regular,
  },
  selectedTimeSlotText: {
    color: "#fff",
  },
  patientCard: {
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#dbdbdb",
    marginBottom: getResponsiveSpacing(5),
    padding: 16,
  },
  deliveryCard: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#dbdbdb",
    marginBottom: getResponsiveSpacing(5),
    // shadowColor: '#000',
    // shadowOffset: {
    //   width: 0,
    //   height: 2,
    // },
    // shadowOpacity: 0.1,
    // shadowRadius: 3.84,
    // elevation: 3,
  },
  radioGroup: {
    flexDirection: "row",
    gap: 8,
  },
  radioOption: {
    flexDirection: "row",
    alignItems: "center",
    borderColor: "#D9DEE6",
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 5,
    paddingHorizontal: 12,
    width: "48%",
  },
  customRadio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#D9DEE6",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  customRadioSelected: {
    borderColor: colors.primary,
  },
  customRadioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.primary,
  },
  radioLabel: {
    fontSize: 13,
    color: "#2B2B2B",
    fontFamily: fonts.regular,
  },
  othersForm: {
    //marginTop: 16,
    paddingTop: 10,
    // borderTopWidth: 1,
    // borderTopColor: "#f0f0f0",
  },
  selectedRadioOption: {
    borderColor: colors.primary,
  },
  selectedRadioLabel: {
    fontWeight: "700",
  },
  medicineListCard: {
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#dbdbdb",
    overflow: "hidden",
  },
  deliveryCardNew: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#dbdbdb",
    marginBottom: getResponsiveSpacing(5),
  },
  chargeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  chargeLabel: {
    fontWeight: "700",
    fontSize: getResponsiveFontSize(14),
    color: "#3B2032",
  },
  chargeValue: {
    fontFamily: fonts.bold,
    fontSize: getResponsiveFontSize(14),
    color: "#000",
  },
  dividerSolid: {
    height: 1,
    backgroundColor: "#F0F0F0",
    marginVertical: 12,
  },
  totalLabelNew: {
    fontFamily: fonts.bold,
    fontSize: getResponsiveFontSize(14),
    color: "#000",
  },
  totalValueNew: {
    fontFamily: fonts.bold,
    fontSize: getResponsiveFontSize(18),
    color: colors.primary,
  },
  addressInfoNew: {
    flex: 1,
  },
  addressNameBold: {
    fontSize: 16,
    fontFamily: fonts.bold,
    color: colors.primaryText,
    marginBottom: 6,
  },
  addressTextNew: {
    fontSize: 13,
    color: colors.primaryText,
    lineHeight: 18,
    fontFamily: fonts.regular,
    marginBottom: 12,
  },
  editAddressButtonNew: {
    alignSelf: "flex-start",
    paddingHorizontal: 15,
    paddingVertical: 6,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  editAddressTextNew: {
    fontSize: 13,
    color: colors.primary,
    fontFamily: fonts.medium,
  },
  formField: {
    marginBottom: 10,
  },
  textInput: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingBottom: 8,
    paddingTop: 10,
    color: "#333",
    backgroundColor: "#fff",
    fontSize: 13,
    fontFamily: fonts.regular,
  },
  dropdown: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingBottom: 8,
    paddingTop: 10,
    backgroundColor: "#fff",
  },
  dropdownText: {
    fontSize: 13,
    color: "#333",
    fontFamily: fonts.regular,
  },
  dropdownIcon: {
    width: 16,
    height: 16,
    tintColor: "#666",
  },
  policyCard: {},
  policyText: {
    fontSize: 12,
    color: "#666",
    lineHeight: 20,
    marginBottom: 8,
    fontFamily: fonts.regular,
  },
  learnMoreButton: {
    alignSelf: "flex-start",
  },
  learnMoreText: {
    fontSize: 13,
    color: "#0881FC",
    fontWeight: "500",
    textDecorationLine: "underline",
    fontFamily: fonts.medium,
  },
  addressCard: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#dbdbdb",
    marginBottom: getResponsiveSpacing(5),
  },
  addressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  addressInfo: {
    flex: 1,
    marginRight: 12,
  },
  addressNickname: {
    fontSize: 14,
    color: colors.primary,
    marginBottom: 4,
    fontWeight: "700",
  },
  addressText: {
    fontSize: 12,
    color: "#000",
    lineHeight: 18,
    marginBottom: 4,
    fontFamily: fonts.regular,
  },
  landmarkText: {
    fontSize: 12,
    color: "#666",
    fontFamily: fonts.regular,
  },
  editAddressButton: {
    paddingHorizontal: 12,
    paddingVertical: 2,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  addnewaddressButton: {
    borderRadius: 8,
    // maxWidth: "45%",
    borderColor: "#0580FA",
    borderWidth: 1,
    paddingVertical: 4,
    paddingHorizontal: 12,
    // textAlign: "center",
    alignSelf: "flex-start",
    marginTop: 12,
    height: 30,
    justifyContent: "center",
  },
  AddressText: {
    color: "#0580FA",
    fontSize: 13,
    fontWeight: "500",
    fontFamily: fonts.medium,
  },
  editAddressButton1: {
    paddingHorizontal: 12,
    paddingVertical: 2,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  editAddressText: {
    fontSize: 12,
    color: colors.primary,
    fontWeight: "500",
    fontFamily: fonts.regular,
  },
  footer: {
    padding: 20,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#eee",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  dropdownModal: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 8,
    minWidth: 200,
    maxHeight: 400,
    overflow: "hidden",
  },
  dropdownOption: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  dropdownOptionText: {
    fontSize: 14,
    color: "#333",
    fontFamily: fonts.regular,
  },
  razorpaycloseButton: {
    position: "relative",
    top: 40,
    backgroundColor: "#fff",
    left: 20,
    zIndex: 10,
    borderRadius: 20,
    padding: 8,
  },
  contentt: {
    flex: 1,
    paddingHorizontal: getResponsiveSpacing(0),
  },
  closeButton: {
    padding: 4,
  },

  closeIcon: {
    width: 28,
    height: 28,
    tintColor: "black",
  },
});
