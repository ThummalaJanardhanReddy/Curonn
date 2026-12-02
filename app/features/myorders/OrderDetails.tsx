import React, { useEffect, useState } from "react";
import { WebView } from "react-native-webview";
import { useNavigation } from "@react-navigation/native";
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Image,
  Alert,
  ActivityIndicator,
} from "react-native";
import { RadioButton, Checkbox } from "react-native-paper";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { Platform, StatusBar } from "react-native";
import { images } from "../../../assets";
import axiosClient from "@/src/api/axiosClient";
import NativeDatePickerModal from "@/app/shared/components/NativeDatePickerModal";
import ApiRoutes from "@/src/api/employee/employee";
import { fontStyles, fonts } from "../../shared/styles/fonts";
import { Button } from "react-native-paper";
import { getResponsiveSpacing } from "@/app/shared/utils/responsive";
import Toast from "../../shared/components/Toast";
import {
  colors,
  statusColors,
  statusTextColors,
} from "../..//shared/styles/commonStyles";
import VideoOrderDetails from "@/app/shared/components/doctor/VideoOrderDetails";
import { Linking } from "react-native";
import ChatConsultationDetails from "@/app/shared/components/doctor/ChatConsultationDetails";
import RazorpayPaymentScreen, {
  IS_RAZORPAY_LIVE_MODE,
} from "../razorpay/RazorpayPaymentScreen";
import { useUser } from "@/app/shared/context/UserContext";
import { useUserStore } from "@/src/store/UserStore";
import dayjs from "dayjs";
import { router } from "expo-router";
interface OrderDetailsProps {
  visible: boolean;
  order: any;
  statusName: string;
  onClose: () => void;
  refreshOrders?: () => void | Promise<void>;
}
interface LabOrderDetails {
  success: boolean;
  data: {
    gender: string;
    age: number;
    patientName: string;
    labOrderId: number;
    bookingId: number;
    testName: string;
    patientId: number;
    address: string;
    hNo: string;
    landMark: string;
    addressNickname: string;
    serviceDate: string;
    timeSlot: string;
    isSelfService: boolean;
    relationId: number;
    relationName: string;
    relationAge: number;
    relationGender: string;
    paymentDetails: string;
    isPaymentDone: boolean;
    createdBy: number;
    labPartnerId: number;
    labTestMasterId: number;
    requestNo: string;
    statusId: number;
    cancelBooking: boolean;
    cancelReason: string | null;
    scaId: number | null;
    scaname: string | null;
    sampleCollectionDateTime: string | null;
    isVerified: boolean;
    createdOn: string;
  };
}

function OrderDetails({
  visible,
  order,
  onClose,
  refreshOrders,
}: OrderDetailsProps) {
  // Calculate total price for all medicines (prescription orders)
  const [orderDetails, setOrderDetails] = useState<any>(null);
  // ...existing code...
  // totalPrice is always derived from orderDetails
  const totalPrice =
    orderDetails &&
    orderDetails.data &&
    Array.isArray(orderDetails.data.medicines)
      ? orderDetails.data.medicines.reduce(
          (sum: number, med: any) => sum + (med.totalPrice || 0),
          0,
        )
      : 0;

  // Helper: Resolve statusName from statusId if statusName is missing
  const [statusName, setstatusName] = useState<string | null>(null);
  const { userData } = useUser();


  const { restoreUserData, user } = useUserStore();
  useEffect(() => {
    restoreUserData();
  }, []);
  //console.log("Order received in OrderDetails component:", order);
  const insets = useSafeAreaInsets();

  const handleViewWellnessDetailsPress = () => {
    // Close this Modal first and let its dismiss animation finish before
    // pushing the next screen — on iOS, presenting a new route while this
    // Modal is still visible queues the navigation until the modal closes,
    // which looks like "View Details opens only after the modal closes".
    if (onClose) onClose();
    setTimeout(() => {
      router.push({
        pathname: "/wellnessdetails",
        params: {
          wellnessMasterId:
            orderDetails.data.programId || orderDetails.data.id,
          bookingId: orderDetails.data.wellnessBookingId || null,
          enrolled: "true",
          startDate: orderDetails.data.startFrom ?? "",
          endDate: orderDetails.data.endFrom ?? "",
        },
      });
    }, 300);
  };

  const handleCancelPress = () => {
    setShowCancelModal(true);
  };
  // PDF preview state
  const [pdfModalVisible, setPdfModalVisible] = useState(false);
  const [selectedPdfUrl, setSelectedPdfUrl] = useState<string | null>(null);
  const [encodedPdfUrl, setEncodedPdfUrl] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [labReports, setLabReports] = useState<any[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [razorpayOrderId, setRazorpayOrderId] = useState("");
  const [showPayment, setShowPayment] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [useDirectUrl, setUseDirectUrl] = useState(false);
  const consultationTimeSlots = [
    "08:00 AM - 12:00 PM",
    "12:00 PM - 05:00 PM",
    "05:00 PM - 08:00 PM",
  ];
  const [showToastMed, setShowToastMed] = useState(false);
  const [toastMessageMed, setToastMessageMed] = useState({
    title: "",
    subtitle: "",
    type: "success" as "success" | "error",
  });
  const [showConfirmExit, setShowConfirmExit] = useState(false);

  const labTimeSlots = [
    "07:00 AM - 08:00 AM",
    "08:00 AM - 09:00 AM",
    "09:00 AM - 10:00 AM",
    "10:00 AM - 11:00 AM",
  ];
  // Helper: get reports array from labReports (API)
  function getReports() {
    return labReports;
  }
  // Helper: get category and icon for report orderType
  function getCategoryAndIcon(orderType: string) {
    let category = "";
    let iconSource = null;
    switch (orderType) {
      case "Single Test":
        category = "Lab Test";
        iconSource = images.labicon;
        break;
      case "Package":
        category = "Health Check Up";
        iconSource = images.labicon;
        break;
      case "Xray":
        category = "Xray";
        iconSource = images.labicon;
        break;
      case "Medicine":
        category = "Medicine";
        iconSource = images.medicalicon;
        break;

      case "Consultation":
        category = "Consultation";
        iconSource = images.consultationicon;
        break;
      default:
        category = orderType || "";
        iconSource = null;
    }
    return { category, iconSource };
  }
  // ...existing code...
  const [loading, setLoading] = useState(false);
  const [showRescheduleModal, setShowRescheduleModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [rescheduleReason, setRescheduleReason] = useState(
    "Professional not assigned",
  );
  const [cancelReason, setCancelReason] = useState<string | undefined>();
  const [newRescheduleDate, setNewRescheduleDate] = useState(
    "Professionals not assigned",
  );
  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState<{
    title: string;
    subtitle: string;
    type: "success" | "error";
  }>({ title: "", subtitle: "", type: "success" });
  const [errors, setErrors] = useState("");
  const [selectedSlot, setSelectedSlot] = useState<any>(null);
  // For patient profile
  const [patientProfile, setPatientProfile] = useState<any>(null);
  const [patientId, setPatientId] = useState<number | null>(null);
  // Status color maps based on serviceName
  useEffect(() => {
    if (showRescheduleModal) {
      // Reset data when the modal is opened
      setSelectedDate(null);
      setSelectedSlot(null);
      setRescheduleReason("");
      setErrors("");
    }
  }, [showRescheduleModal]);
  const handleConfirmDate = (date: Date) => {
    setShowDatePicker(false);
    setSelectedDate(date);
    setNewRescheduleDate(formatDateLab(date));
    if (errors === "Please select reschedule date") setErrors("");
  };

  const formatDateLab = (date: Date) => {
    const day = date.getDate().toString().padStart(2, "0");
    const month = (date.getMonth() + 1).toString().padStart(2, "0");
    const year = date.getFullYear();
    return `${year}-${month}-${day}`;
  };

  const statusKey =
    (order && (order.serviceName || order.statusName)) ||
    (orderDetails && orderDetails.data ? orderDetails.data.statusName : "") ||
    "";
  const statusColor = statusColors[statusKey] || "#666";
  const statusTextColor = statusTextColors[statusKey] || colors.primaryText;
  //console.log("Status Color:", statusColor);
  //console.log("Status Text Color:", statusTextColor);

  const selectedFile =
    orderDetails && orderDetails.data && orderDetails.data.prescriptions
      ? orderDetails.data.prescriptions.find(
          (p: any) => p.fileUrl === selectedPdfUrl,
        )
      : null;

  const candocReschedule =
    orderDetails && orderDetails.data && orderDetails.data.statusName
      ? ["Pending", "Inprogress", "Assigned"].includes(
          orderDetails.data.statusName,
        )
      : false;
  const canReschedule =
    orderDetails && orderDetails.data && orderDetails.data.statusName
      ? ["Requested", "Inprogress"].includes(orderDetails.data.statusName)
      : false;
  const canCancelMed =
    orderDetails && orderDetails.data && orderDetails.data.statusName
      ? ["Requested", "Inprogress"].includes(orderDetails.data.statusName)
      : false;
  const canCompleted =
    orderDetails && orderDetails.data && orderDetails.data.statusName
      ? ["Completed"].includes(orderDetails.data.statusName)
      : false;
  const canOngoing =
    orderDetails && orderDetails.data && orderDetails.data.statusName
      ? ["Ongoing", "ongoing", "Completed"].includes(
          orderDetails.data.statusName,
        )
      : false;

  const isImageFile =
    selectedFile && selectedFile.mimeType
      ? selectedFile.mimeType.startsWith("image")
      : false;
  useEffect(() => {
    //  console.log("Order in useEffect1:", order);
    if (!order) return;
    console.log(
      "Checking statusName and patientId:",
      order.statusName,
      order.patientId,
    );
    setLoading(true);
    // Fetch order details as before
    if (["Package", "Single Test", "Xray"].includes(order.orderType)) {
      fetchLabOrderById(order.masterId).then((data) => {
        // Ensure statusName is always present in data
        const labData = data.data || data || {};
        if (!labData.statusName && order.statusName) {
          labData.statusName = order.statusName;
        }
        setOrderDetails({ type: "lab", data: labData });
        setLoading(false);
      });
    } else if (order.orderType === "Medicine") {
      fetchMedicineOrderById(order.masterId).then((data) => {
        const details = data?.data ? data.data : data;
        // Ensure statusName is always present in details
        if (!details.statusName && order.statusName) {
          details.statusName = order.statusName;
        }
        // Detect if prescription exists
        if (
          Array.isArray(details.prescriptions) &&
          details.prescriptions.length > 0
        ) {
          setOrderDetails({
            type: "prescription",
            data: details,
          });
        } else {
          setOrderDetails({
            type: "medicine",
            data: details,
          });
        }
        // (Removed duplicate/incorrect totalPrice declaration from inside fetchMedicineOrderById)
        if (details?.patientId) {
          const pid = details.patientId;
          setPatientId(pid);
          axiosClient
            .get(ApiRoutes.Employee.getById(pid))
            .then((response) => {
              const pdata = response?.data ?? response;
              setPatientProfile(pdata);
            })
            .catch(() => setPatientProfile(null));
        }
        setLoading(false);
      });
    } else if (
      order.orderType === "Consultation" &&
      order.referenceType !== "chat_request"
    ) {
      console.log(
        "Fetching consultation booking details for masterId:",
        order.masterId,
      );
      fetchConsultationById(order.masterId).then((data) => {
        console.log("Consultation data Details:", data);
        setOrderDetails({
          type: "consultation",
          data: data.data || data || {},
        });
        setLoading(false);
      });
    } else if (
      order.orderType === "Consultation" &&
      order.referenceType === "chat_request"
    ) {
      console.log(
        "Fetching chat request for notificationId:",
        order.notificationId,
      );
      fetchConsultationchatById(order.notificationId).then((data) => {
        console.log("Chat Consultation data Details:", data);
        setOrderDetails({
          type: "chatconsultation",
          data: data.data || data || {},
        });
        setLoading(false);
      });
    } else if (order.orderType === "Ambulance") {
      console.log(
        "Fetching ambulance booking details for masterId:",
        order.masterId,
      );
      fetchAmulanceOrderById(order.masterId).then((data) => {
        console.log("Ambulance Booking Details:", data);
        const ambData = data.data || data || {};
        if (!ambData.statusName && order.statusName) {
          ambData.statusName = order.statusName;
        }
        setOrderDetails({ type: "ambulance", data: ambData });
        setLoading(false);
      });
    } else if (order.orderType === "Wellness Program") {
      console.log(
        "Fetching Wellness Program booking details for masterId:",
        order.masterId,
      );
      fetchWellnesseOrderById(order.masterId).then((data) => {
        console.log("Wellness Booking Details:", data);
        const wellnessData = data.data || data || {};
        if (!wellnessData.statusName && order.statusName) {
          wellnessData.statusName = order.statusName;
        }
        setOrderDetails({ type: "wellness", data: wellnessData });
        setLoading(false);
      });
    } else {
      setOrderDetails(null);
      setLoading(false);
    }
    // Removed: lab reports fetch logic now handled in a separate effect after orderDetails is set
    setLabReports([]);
  }, [order]);

  const handleBookNowPres = async () => {
    console.log(
      "Book Now for Prescription clicked. Calculating total price and creating Razorpay order...",
    );
    try {
      const query = `?amount=${Math.round(totalPrice * 100)}&patientId=${patientId || 0}&islivemode=${IS_RAZORPAY_LIVE_MODE}`;
      console.log("Total price calculated from orderDetails:", query);
      const orderRes: any = await axiosClient.get(
        ApiRoutes.LabOrders.RazopayOrder + query,
      );
      console.log("Razorpay Order API response:", orderRes);
      console.log(
        "📥 Razorpay Order Response:",
        JSON.stringify(orderRes, null, 2),
      );
      if (orderRes && orderRes.isSuccess && orderRes.order_id) {
        setRazorpayOrderId(orderRes.order_id);
        setShowPayment(true);
      } else {
        setToastMessage({
          title: "Order Error",
          subtitle: orderRes?.message || "Failed to create payment order.",
          type: "error",
        });
        setShowToast(true);
      }
    } catch (err) {
      setToastMessage({
        title: "Order Error",
        subtitle: "Failed to create payment order.",
        type: "error",
      });
      setShowToast(true);
    }
  };

  const saveMedOrder = async (paymentData: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) => {
    const payload = {
      medicineOrderId: orderDetails.data.medicineOrderId,
      paymentDetails: String(totalPrice.toFixed(2)),
      isPaymentDone: true,
      razorpayOrderId: paymentData?.razorpayOrderId || "",
      razorpayPaymentId: paymentData?.razorpayPaymentId || "",
      razorpaySignature: paymentData?.razorpaySignature || "",
      paymentAmount: Number(totalPrice.toFixed(2)),
    };

    try {
      console.log("Saving medicine order with payload:", payload);
      const response: any = await axiosClient.post(
        ApiRoutes.MedicalOrders.payprescriptionOrder,
        payload,
      );
      console.log(
        "Presncription Save Order Response:",
        JSON.stringify(response, null, 2),
      );
      if (
        response === true ||
        (response && (response.isSuccess || response.success))
      ) {
        console.log(
          "✅ Prescirption Payment Success. Showing toast and starting timeout...",
        );
        setToastMessage({
          title: "Payment Success",
          subtitle:
            response.message ||
            "Your prescription payment successfully completed!",
          type: "success",
        });
        setShowToast(true);
        setTimeout(() => {
          console.log("🕒 Timeout finished. Closing modal and navigating...");
          setShowToast(false);
          setShowPayment(false);
          if (onClose) {
            console.log("Calling onClose...");
            onClose();
          }
          console.log("Navigating to orders screen...");
          // router.replace("/(main)/orders");
        }, 1500);
      } else {
        console.log("❌ Medicine Order Failed:", response?.message);
        setToastMessage({
          title: "Order Failed",
          subtitle: response?.message || "Failed to place order.",
          type: "error",
        });
        setShowToast(true);
      }
    } catch (error) {
      console.error("[Booking] saveMedOrder error:", error);
      setToastMessage({
        title: "Order Error",
        subtitle: "Something went wrong.",
        type: "error",
      });
      setShowToast(true);
    }
  };

  // Fetch lab reports after orderDetails is set and has patientId
  useEffect(() => {
    if (
      orderDetails &&
      orderDetails.data &&
      (orderDetails.data.statusName === "Completed" ||
        orderDetails.data.statusName === "completed" ||
        orderDetails.statusName === "Completed") &&
      orderDetails.data.labOrderId
    ) {
      console.log(
        "Fetching lab reports for patientId (orderDetails):",
        orderDetails.data.labOrderId,
      );
      axiosClient
        .get(
          ApiRoutes.LabOrders.GetReportsByLabOrderId(
            orderDetails.data.labOrderId,
          ),
        )
        .then((response) => {
          console.log("Lab Reports Response (orderDetails):", response);
          if (Array.isArray(response)) {
            setLabReports(response);
          } else if (Array.isArray(response?.data)) {
            setLabReports(response.data);
          } else {
            setLabReports([]);
          }
        })
        .catch(() => setLabReports([]));
    } else {
      if (orderDetails && !orderDetails.data) {
        console.error("orderDetails.data is null in lab reports effect");
      }
      setLabReports([]);
    }
  }, [orderDetails]);

  async function fetchLabOrderById(labOrderId: number): Promise<any> {
    try {
      const response = await axiosClient.get(
        ApiRoutes.LabOrders.getLabOrderById(labOrderId),
      );
      console.log("Lab Order Details:", response);
      //const map = await getOrderStatusIdMap();
      return response;
    } catch (error) {
      return { success: false, data: {} };
    }
  }

  async function fetchMedicineOrderById(medicineOrderId: number): Promise<any> {
    try {
      const response = await axiosClient.get(
        ApiRoutes.MedicalOrders.getMedicalOrderFullById(medicineOrderId),
      );
      console.log("Medicine Order Details1234:", response);
      return response;
    } catch (error) {
      return { success: false, data: {} };
    }
  }

  async function fetchConsultationById(appointmentId: number): Promise<any> {
    try {
      const response = await axiosClient.get(
        ApiRoutes.ConsultationsData.getappointmentById(appointmentId),
      );
      console.log("Consultation Details:", response);
      return response;
    } catch (error) {
      return { success: false, data: {} };
    }
  }

  async function fetchConsultationchatById(
    notificationId: number,
  ): Promise<any> {
    try {
      // Use the correct endpoint as per Swagger
      const response = await axiosClient.get(
        ApiRoutes.Notification.chartdetails(notificationId),
      );
      console.log("Chat Details new:", response);
      // If response is an array, return the first item or the array
      if (Array.isArray(response)) {
        return response[0] || {};
      }
      if (Array.isArray(response?.data)) {
        return response.data[0] || {};
      }
      return response;
    } catch (error) {
      return { success: false, data: {} };
    }
  }

  async function fetchAmulanceOrderById(bookingId: number): Promise<any> {
    try {
      const response = await axiosClient.get(
        ApiRoutes.Ambulance.getbookingId(bookingId),
      );
      console.log("Ambulance Order Details:", response);
      return response;
    } catch (error) {
      return { success: false, data: {} };
    }
  }

  async function fetchWellnesseOrderById(id: number): Promise<any> {
    try {
      console.log("Fetching Wellness Order Details for ID:", id);
      const response = await axiosClient.get(
        ApiRoutes.WellnessData.getwellnessId(id),
      );
      console.log("Wellness Order Details:", response);

      return response;
    } catch (error) {
      return { success: false, data: {} };
    }
  }
  const handleSlotSelect = (time: string) => {
    setSelectedSlot(time);
  };

  const displayDateLab = (date: Date) => {
    if (!date) return "N/A";
    // Accept string or Date
    const d = typeof date === "string" ? new Date(date) : date;
    if (isNaN(d.getTime())) return "N/A";
    const day = d.getDate().toString().padStart(2, "0");
    const month = (d.getMonth() + 1).toString().padStart(2, "0");
    const year = d.getFullYear();
    return dayjs(d).format("DD MMM YYYY"); // `${day}/${month}/${year}`;
  };

  const handleCancelOrder = async () => {
    if (!cancelReason || cancelReason.trim() === "") {
      setToastMessage({
        title: "Cancel Failed",
        subtitle: "Please select a reason for cancellation.",
        type: "error",
      });
      setShowToast(true);
      return;
    }
    try {
      setLoading(true);
      if (orderDetails?.type === "lab") {
        await axiosClient.post(
          `${ApiRoutes.LabOrders.cancelOrder}?labOrderId=${order.masterId}&cancelReason=${encodeURIComponent(cancelReason)}`,
          {},
        );
      } else if (orderDetails?.type === "wellness") {
        const reason = encodeURIComponent(cancelReason);
        const url = ApiRoutes.WellnessData.Wellnesscancel(
          order.masterId,
          reason,
        );
        const response = await axiosClient.post(url);
      } else if (
        orderDetails?.type === "medicine" ||
        orderDetails?.type?.toLowerCase() === "prescription"
      ) {
        await axiosClient.post(ApiRoutes.MedicalOrders.medicineCancel, {
          medicineOrderId: order.masterId,
          cancelReason: cancelReason,
        });
      } else if (orderDetails?.type === "consultation") {
        const payload = {
          appointmentId: orderDetails.data.appointmentId,
          statusId: 2713,
          modifiedBy: orderDetails.data.patientId,
        };
        console.log(
          "Cancelling consultation with appointmentId:",
          orderDetails.data.appointmentId,
        );
        console.log(
          "Payload of Cancelling consultation with appointmentId:",
          payload,
        );
        const responce = await axiosClient.put(
          `${ApiRoutes.ConsultationsData.cancelAppointment}?appointmentId=${orderDetails.data.appointmentId}&statusId=2713&modifiedBy=${orderDetails.data.patientId}`,
          {},
        );
        console.log("Consultation Cancel Response:", responce);
      } else if (orderDetails?.type === "ambulance") {
        const res = await axiosClient.put(
          `${ApiRoutes.Ambulance.cancelBooking(order.masterId, cancelReason)}`,
          {},
        );
        console.log("Ambulance Cancel Response:", res);
      }

      setShowCancelModal(false);
      setToastMessage(
        orderDetails?.type === "consultation"
          ? {
              title: "Consultation cancelled",
              subtitle: "Consultation cancelled successfully!",
              type: "success",
            }
          : {
              title: "Order Cancelled",
              subtitle: "Order cancelled successfully!",
              type: "success",
            },
      );

      setShowToast(true);
      setCancelReason(undefined);
      setTimeout(() => {
        setShowToast(false);
        if (refreshOrders) refreshOrders();
        onClose && onClose();
      }, 3500);
    } catch (e) {
      console.error("Error cancelling order:", e);
      setToastMessage({
        title: "Cancel Failed",
        subtitle: "Failed to cancel order.",
        type: "error",
      });
      setShowToast(true);
    } finally {
      setLoading(false);
      setShowCancelModal(false);
    }
  };

  if (!order) return null;

  const renderRescheduleModal = () => (
    <Modal
      visible={showRescheduleModal}
      transparent
      animationType="slide"
      onRequestClose={() => setShowRescheduleModal(false)}
    >
      <View style={{ flex: 1 }}>
        <View style={styles.modalOverlay}>
          <View
            style={[styles.bottomModal, { paddingBottom: 24 + insets.bottom }]}
          >
            <View style={styles.modalHeaderRow}>
              {orderDetails?.type === "consultation" && (
                <Text style={styles.modalHeading}>Reschedule Consultation</Text>
              )}
              {orderDetails?.type === "lab" && (
                <Text style={styles.modalHeading}>Reschedule Order</Text>
              )}
              <TouchableOpacity
                onPress={() => setShowRescheduleModal(false)}
                style={styles.modalCloseBtn}
              >
                <Image
                  source={images.icons.close}
                  style={styles.modalCloseIcon}
                />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalLabelBold}>Reason for Reschedule</Text>
            <View>
              <TouchableOpacity
                style={styles.radioButtonContainer}
                onPress={() => setRescheduleReason("Professional not assigned")}
              >
                <RadioButton.Android
                  value="Professional not assigned"
                  status={
                    rescheduleReason === "Professional not assigned"
                      ? "checked"
                      : "unchecked"
                  }
                  onPress={() =>
                    setRescheduleReason("Professional not assigned")
                  }
                  color={colors.primary}
                  uncheckedColor="#8E8E93"
                />
                <Text style={styles.radioButtonLabel}>
                  Professional not assigned
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.radioButtonContainer}
                onPress={() =>
                  setRescheduleReason("Service required at a different time")
                }
              >
                <RadioButton.Android
                  value="Service required at a different time"
                  status={
                    rescheduleReason === "Service required at a different time"
                      ? "checked"
                      : "unchecked"
                  }
                  onPress={() =>
                    setRescheduleReason("Service required at a different time")
                  }
                  color={colors.primary}
                  uncheckedColor="#8E8E93"
                />
                <Text style={styles.radioButtonLabel}>
                  Service required at a different time
                </Text>
              </TouchableOpacity>
            </View>
            <View style={styles.datesection}>
              <Text style={styles.modalLabelBold}>Reschedule Date</Text>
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
                  {selectedDate ? displayDateLab(selectedDate) : "dd/mm/yyyy"}
                </Text>
                <Image
                  source={images.icons.calendar}
                  style={styles.calendarIcon}
                />
              </TouchableOpacity>
              {errors === "Please select reschedule date" && (
                <Text style={{ color: "#ff0000", fontSize: 13, marginTop: 4 }}>
                  {errors}
                </Text>
              )}
            </View>

            <View style={styles.timeSection}>
              <Text style={styles.modalLabelBold}>Select Time Slot</Text>
              <View style={styles.timeSlotsContainer}>
                {orderDetails?.type === "consultation" ? (
                  <View style={{ marginTop: 0 }}>
                    <View style={styles.chipContainer}>
                      {consultationTimeSlots.map((time) => (
                        <TouchableOpacity
                          key={time}
                          style={[
                            styles.slotChip,
                            selectedSlot === time && styles.selectedSlotChip,
                          ]}
                          onPress={() => handleSlotSelect(time)}
                        >
                          <Text
                            style={[
                              styles.slotText,
                              selectedSlot === time && {
                                color: "#fff",
                              },
                            ]}
                          >
                            {time}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                ) : (
                  <View style={{ marginTop: 0 }}>
                    <View style={styles.chipContainer}>
                      {labTimeSlots.map((time) => (
                        <TouchableOpacity
                          key={time}
                          style={[
                            styles.slotChip,
                            selectedSlot === time && styles.selectedSlotChip,
                          ]}
                          onPress={() => handleSlotSelect(time)}
                        >
                          <Text
                            style={[
                              styles.slotText,
                              selectedSlot === time && {
                                color: "#fff",
                              },
                            ]}
                          >
                            {time}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                )}
              </View>
              {errors === "Please select time slot" && (
                <Text style={{ color: "#ff0000", fontSize: 13, marginTop: 4 }}>
                  {errors}
                </Text>
              )}
            </View>

            <TouchableOpacity
              style={styles.rescheduleButton}
              onPress={async () => {
                // Validation for required fields
                if (orderDetails?.type === "consultation") {
                  setErrors("");
                  if (!selectedDate) {
                    setErrors("Please select reschedule date");
                    return; // Prevent API call if date is not selected
                  }

                  if (!selectedSlot) {
                    setErrors("Please select time slot");
                    return; // Prevent API call if slot is not selected
                  }

                  if (!rescheduleReason) {
                    setErrors("Please provide a reason for rescheduling");
                    return;
                  }

                  const payload = {
                    appointmentId: orderDetails.data.appointmentId,
                    scheduleDate: newRescheduleDate,
                    reason: rescheduleReason,
                    scheduleBetween: `${newRescheduleDate} ${selectedSlot}`,
                    modifiedBy: orderDetails.data.patientId,
                  };

                  console.log("Payload of consultation reschedule:", payload);

                  try {
                    const response = await axiosClient.put(
                      ApiRoutes.ConsultationsData.rescheduleAppointment,
                      payload,
                    );
                    console.log(
                      "Consultation Reschedule Response:",
                      response.data,
                    );

                    setShowRescheduleModal(false);
                    setToastMessage({
                      title: "Reschedule Success",
                      subtitle: "Booking rescheduled successfully!",
                      type: "success",
                    });
                    setShowToast(true);

                    // Clear fields after success
                    setRescheduleReason("");
                    setSelectedSlot(null);
                    setSelectedDate(null);
                    setNewRescheduleDate("");
                    setErrors(""); // Clear errors

                    setTimeout(() => {
                      setShowToast(false);
                      if (refreshOrders) refreshOrders();
                      onClose && onClose();
                    }, 3500);
                  } catch (e) {
                    console.error("Error during reschedule:", e);
                    setToastMessage({
                      title: "Reschedule Failed",
                      subtitle: "Failed to reschedule.",
                      type: "error",
                    });
                    setShowToast(true);
                  }
                }
                if (orderDetails?.type === "lab") {
                  setErrors("");
                  if (!selectedDate) {
                    setErrors("Please select reschedule date");
                    return; // Prevent API call if date is not selected
                  }

                  if (!selectedSlot) {
                    setErrors("Please select time slot");
                    return; // Prevent API call if slot is not selected
                  }

                  const payload: any = {
                    labOrderId: order.masterId,
                    serviceDate: selectedDate,
                    timeSlot: selectedSlot,
                    modifiedBy: orderDetails.data.patientId,
                    reason: rescheduleReason,
                  };
                  console.log("Payload of lab reschedule:", payload);
                  try {
                    let responsce;
                    responsce = await axiosClient.post(
                      ApiRoutes.LabOrders.RescheduleLabScanOrders,
                      payload,
                    );
                    console.log("Lab Reschedule Response:", responsce);
                    setShowRescheduleModal(false);
                    setToastMessage({
                      title: "Reschedule Success",
                      subtitle: "Order rescheduled successfully!",
                      type: "success",
                    });
                    setShowToast(true);
                    // Clear fields after success
                    setRescheduleReason("");
                    setSelectedSlot(null);
                    setSelectedDate(null);
                    setNewRescheduleDate("");
                    setErrors("");
                    setTimeout(() => {
                      setShowToast(false);
                      if (refreshOrders) refreshOrders();
                      onClose && onClose();
                    }, 3500);
                  } catch (e) {
                    setToastMessage({
                      title: "Reschedule Failed",
                      subtitle: "Failed to reschedule.",
                      type: "error",
                    });
                    setShowToast(true);
                  }
                }
              }}
            >
              {orderDetails?.type === "consultation" && (
                <Text style={styles.reshduletext}>Reschedule Booking</Text>
              )}
              {orderDetails?.type === "lab" && (
                <Text style={styles.reshduletext}>Reschedule Order</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
        {/* Rendered as a full-screen sibling (not nested inside bottomModal)
            so its overlay truly covers the whole screen instead of being
            clipped to a small child View's bounds. */}
        <NativeDatePickerModal
          visible={showDatePicker}
          value={selectedDate || new Date()}
          onCancel={() => setShowDatePicker(false)}
          onConfirm={handleConfirmDate}
          minimumDate={new Date()}
        />
      </View>
    </Modal>
  );

  // Helper: Render Cancel Modal
  const renderCancelModal = () => (
    <Modal
      visible={showCancelModal}
      transparent
      animationType="slide"
      onRequestClose={() => setShowCancelModal(false)}
    >
      <View style={{ flex: 1 }}>
        <View style={styles.modalOverlay}>
          <View
            style={[styles.bottomModal, { paddingBottom: 24 + insets.bottom }]}
          >
            <View style={styles.modalHeaderRow}>
              {orderDetails?.type === "consultation" ? (
                <Text style={styles.modalHeading}>Cancel Consultation</Text>
              ) : (
                <Text style={styles.modalHeading}>Order cancel</Text>
              )}
              <TouchableOpacity
                onPress={() => setShowCancelModal(false)}
                style={styles.modalCloseBtn}
              >
                <Image
                  source={images.icons.close}
                  style={styles.modalCloseIcon}
                />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSubheading}>
              Are you sure you want to cancel your order?
            </Text>

            <Text style={styles.modalLabelBold}>Reason for cancellation</Text>

            <View>
              {[
                "Professionals not assigned",
                "Service required at a different time",
                "High Price",
                "Other reasons",
              ].map((reason) => (
                <TouchableOpacity
                  key={reason}
                  style={styles.radioButtonContainer}
                  onPress={() => setCancelReason(reason)}
                >
                  <RadioButton.Android
                    value={reason}
                    status={cancelReason === reason ? "checked" : "unchecked"}
                    onPress={() => setCancelReason(reason)}
                    color={colors.primary}
                    uncheckedColor="#8E8E93"
                  />
                  <Text style={styles.radioButtonLabel}>{reason}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity
              style={styles.cancelButton}
              disabled={!cancelReason}
              onPress={handleCancelOrder}
            >
              <Text
                style={{
                  color: colors.primary,
                  fontFamily: fonts.medium,
                  opacity: cancelReason ? 1 : 0.5,
                }}
              >
                Cancel Order
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  if (loading) {
    return (
      <Modal
        visible={visible}
        animationType="slide"
        transparent={false}
        onRequestClose={onClose}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.white }}>
          <View
            style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
          >
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        </SafeAreaView>
      </Modal>
    );
  }
  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      <SafeAreaView
        style={{ flex: 1, backgroundColor: colors.white }}
        edges={["bottom"]}
      >
        <View style={{ flex: 1, backgroundColor: colors.bg_rest }}>
          {/* <StatusBar barStyle="dark-content" /> */}
          {/* Header Section with safe area support for iOS */}
          <View
            style={[
              styles.header,
              {
                paddingTop: insets.top,
                paddingBottom: 15,
              },
            ]}
          >
            <Text style={styles.headerTitle}>Order Info</Text>
            <TouchableOpacity onPress={onClose} style={styles.backButton}>
              <Image source={images.icons.close} style={styles.backIcon} />
            </TouchableOpacity>
          </View>

          <View style={styles.container}>
            <ScrollView contentContainerStyle={styles.scrollContent}>
              {loading ? (
                <Text>Loading details...</Text>
              ) : orderDetails && orderDetails.data ? (
                <>
                  {orderDetails.type === "lab" && (
                    <View style={styles.servicepage}>
                      {/* Service Information */}
                      <Text style={styles.sectionTitle}>
                        Service Information
                      </Text>
                      <View style={styles.databox}>
                        <View style={styles.labelheaderdatabox}>
                          <View
                            style={{
                              flexDirection: "row",
                              justifyContent: "space-between",
                              alignItems: "center",
                            }}
                          >
                            <Text style={styles.labelheader}>
                              {orderDetails.data.testName}
                            </Text>
                            <Text style={styles.labelinner}>
                              {order.orderType === "Single Test" ||
                              order.orderType === "Package"
                                ? "AT-HOME"
                                : "AT-LAB"}
                            </Text>
                          </View>
                          {order.orderType !== "Xray" && (
                            <>
                              <Text style={styles.labelinner}>
                                {order.orderType === "Single Test"
                                  ? "Report within 10-12 hours"
                                  : "Report within 48-72 hours"}
                              </Text>
                            </>
                          )}
                        </View>
                        <View style={styles.datesection1}>
                          {order.orderType === "Xray" ? (
                            <Text style={styles.label}>
                              Schedule Date & Time
                            </Text>
                          ) : (
                            <Text style={styles.label}>
                              Sample pickup date & time
                            </Text>
                          )}
                          <Text style={styles.value}>
                            {displayDateLab(
                              orderDetails.data.serviceDate?.split("T")[0],
                            ) || "N/A"}
                            , {orderDetails.data.timeSlot || "N/A"}
                          </Text>
                        </View>
                        <View style={styles.paymentsection}>
                          <Text style={styles.label}>Paid Amount</Text>
                          <Text style={styles.paymentvalue}>
                            ₹{orderDetails.data.paymentDetails || "N/A"}
                          </Text>
                        </View>
                        <View style={styles.paymentsection}>
                          <Text style={styles.label}>Service Status</Text>
                          <Text
                            style={[
                              styles.value,
                              {
                                backgroundColor: statusColor,
                                color: statusTextColor,
                                borderRadius: 30,
                                marginTop: 3,
                                marginBottom: 5,
                                paddingHorizontal: 15,
                                paddingVertical: 2,
                                alignSelf: "flex-start",
                                fontSize: 11,
                                fontFamily: fonts.regular,
                              },
                            ]}
                          >
                            {orderDetails.data.statusName === "Requested" ||
                            order.statusName === "Requested"
                              ? "Pending"
                              : orderDetails.data.statusName ||
                                order.statusName ||
                                "N/A"}
                          </Text>
                        </View>
                      </View>

                      {order.orderType === "Xray" && (
                        <>
                          <Text style={styles.sectionTitle}>
                            Diagnostic Center Details
                          </Text>
                          <View style={styles.databox}>
                            <View style={styles.diagsticdetails}>
                              <Text style={styles.diagname}>
                                {orderDetails.data.diagnosiscenter || "N/A"}
                              </Text>
                            </View>
                            <View style={styles.addressection}>
                              <Text style={styles.value}>
                                {[
                                  orderDetails.data.hNo
                                    ? orderDetails.data.hNo
                                    : null,
                                  orderDetails.data.centerAddress
                                    ? orderDetails.data.centerAddress
                                    : null,
                                  orderDetails.data.landMark
                                    ? orderDetails.data.landMark
                                    : null,
                                ]
                                  .filter(Boolean)
                                  .join(", ") || ""}
                              </Text>
                            </View>
                          </View>
                        </>
                      )}

                      {/* Patient Details */}
                      {order.orderType === "Xray" ? (
                        <Text style={styles.sectionTitle}>Patient Info</Text>
                      ) : (
                        <Text style={styles.sectionTitle}>
                          Sample collection address
                        </Text>
                      )}
                      <View style={styles.databox}>
                        <View style={{ padding: 16 }}>
                          <Text style={styles.patientname}>
                            {orderDetails.data.patientName || "N/A"}
                          </Text>
                          <Text style={styles.itemSubText}>
                            {orderDetails.data.isSelfService
                              ? [
                                  orderDetails.data.age
                                    ? orderDetails.data.age + " years"
                                    : null,
                                  orderDetails.data.gender
                                    ? orderDetails.data.gender
                                    : null,
                                ]
                                  .filter(Boolean)
                                  .join(", ") || "N/A"
                              : [
                                  orderDetails.data.relationAge
                                    ? orderDetails.data.relationAge + " years"
                                    : null,
                                  orderDetails.data.relationGender
                                    ? orderDetails.data.relationGender
                                    : null,
                                ]
                                  .filter(Boolean)
                                  .join(", ") || "N/A"}
                          </Text>
                        </View>
                        {order.orderType !== "Xray" && (
                          <>
                            <View style={styles.divider} />
                            <View style={{ padding: 16 }}>
                              <Text style={styles.itemSubText}>
                                {[
                                  orderDetails.data.hNo
                                    ? orderDetails.data.hNo
                                    : null,
                                  orderDetails.data.address
                                    ? orderDetails.data.address
                                    : null,
                                  orderDetails.data.landMark
                                    ? orderDetails.data.landMark
                                    : null,
                                ]
                                  .filter(Boolean)
                                  .join(", ") || "N/A"}
                              </Text>
                            </View>
                          </>
                        )}
                      </View>

                      {order.orderType !== "Xray" &&
                        (orderDetails.data.scaname ||
                          orderDetails.data.sampleCollectionDateTime) && (
                          <>
                            <Text style={styles.sectionTitle}>
                              Lab Partner Details
                            </Text>
                            <View style={styles.databox}>
                              <View style={{ padding: 16 }}>
                                <Text style={styles.patientname}>
                                  {orderDetails.data.scaname || "N/A"}
                                </Text>
                                <Text style={styles.itemSubText}>
                                  {orderDetails.data.sampleCollectionDateTime
                                    ? dayjs(
                                        orderDetails.data
                                          .sampleCollectionDateTime,
                                      ).format("DD MMM YYYY, hh:mm A")
                                    : "N/A"}
                                </Text>
                              </View>
                            </View>
                          </>
                        )}
                      {canOngoing && order.orderType === "Medicine" && (
                        <>
                          <View style={styles.databox}>
                            <View style={{ padding: 16 }}>
                              <Text style={styles.DeliveryLabel}>
                                Delivery Notes
                              </Text>
                              <Text style={styles.ongoingLabel}>
                                {orderDetails.data.deliveryNotes || "N/A"}
                              </Text>
                            </View>
                            <View style={styles.divider} />
                            <View style={{ padding: 16 }}>
                              <Text style={styles.DeliveryLabel}>Traking</Text>
                              <TouchableOpacity
                                disabled={!orderDetails.data.trackingLink}
                                onPress={() => {
                                  let url = orderDetails.data.trackingLink;
                                  if (url && !/^https?:\/\//i.test(url)) {
                                    url = "https://" + url;
                                  }
                                  if (url) {
                                    Linking.openURL(url);
                                  }
                                }}
                              >
                                <Text style={styles.trackingLabel}>
                                  {orderDetails.data.trackingLink || "N/A"}
                                </Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        </>
                      )}

                      {/* Reports Section (Lab)*/}
                      {(() => {
                        // Debug logs to help diagnose why Reports section is not displaying

                        if (
                          orderDetails.data.statusName === "Completed" &&
                          Array.isArray(labReports) &&
                          labReports.length > 0
                        ) {
                          return (
                            <View style={styles.reportspage}>
                              <Text style={styles.sectionTitle}>Reports</Text>
                              <View style={styles.databoxreports}>
                                {labReports.map((report: any, idx: number) => {
                                  const { category, iconSource } =
                                    getCategoryAndIcon(report.orderType);
                                  return (
                                    <TouchableOpacity
                                      key={report.reportId || idx}
                                      style={styles.individualcard}
                                      onPress={() => {
                                        console.log(
                                          "Preview pressed:",
                                          report.url,
                                        );
                                        setPdfLoading(true);
                                        setSelectedPdfUrl(report.url);
                                        // Encode the file name part of the URL
                                        try {
                                          const url = report.url;
                                          const lastSlash =
                                            url.lastIndexOf("/");
                                          const base = url.substring(
                                            0,
                                            lastSlash + 1,
                                          );
                                          const file = url.substring(
                                            lastSlash + 1,
                                          );
                                          const encodedUrl =
                                            base + encodeURIComponent(file);
                                          setEncodedPdfUrl(encodedUrl);
                                        } catch (e) {
                                          setEncodedPdfUrl(report.url);
                                        }
                                        setPdfModalVisible(true);
                                      }}
                                    >
                                      <Image
                                        source={images.reportsimage}
                                        style={styles.closeIcon}
                                      />
                                      <View
                                        style={{
                                          flexDirection: "row",
                                          alignItems: "center",
                                          padding: 5,
                                        }}
                                      >
                                        {/* {iconSource && <Image source={iconSource} style={{ width: 18, height: 18, marginRight: 6 }} />} */}
                                        <Text
                                          style={{
                                            marginBottom: 10,
                                            flex: 1,
                                            color: "#fff",
                                            fontFamily: fonts.bold,
                                            fontSize: 14,
                                          }}
                                          numberOfLines={1}
                                          ellipsizeMode="middle"
                                        >
                                          {report.reportname}
                                        </Text>
                                      </View>
                                    </TouchableOpacity>
                                  );
                                })}
                              </View>
                            </View>
                          );
                        }
                        return null;
                      })()}
                    </View>
                  )}
                  {orderDetails.type === "medicine" && (
                    <View style={styles.servicepage}>
                      {
                        <Text style={styles.sectionTitle}>
                          Order Information
                        </Text>
                      }
                      <View style={styles.databox}>
                        {Array.isArray(orderDetails.data.medicines) ? (
                          orderDetails.data.medicines.map(
                            (med: any, idx: any) => (
                              <React.Fragment key={med.cartId || idx}>
                                <View style={styles.itemRow}>
                                  <View style={styles.itemInfo}>
                                    <Text style={styles.itemName}>
                                      {med.medicineName}
                                    </Text>
                                    <Text style={styles.itemSubText}>
                                      {med.description}
                                    </Text>
                                  </View>
                                  <Text style={styles.itemQty}>
                                    Qty: {med.quantity}
                                  </Text>
                                </View>
                                <View style={styles.divider} />
                              </React.Fragment>
                            ),
                          )
                        ) : (
                          <View style={styles.itemRow}>
                            <Text style={styles.itemSubText}>
                              No medicines found.
                            </Text>
                          </View>
                        )}

                        {/* Payment Section - Inside the card like the design */}
                        <View style={styles.paidAmountRow}>
                          <Text style={styles.paidAmountLabel}>
                            Paid Amount
                          </Text>
                          <Text style={styles.paidAmountValue}>
                            ₹{orderDetails.data.paymentAmount || "N/A"}
                          </Text>
                        </View>

                        {/* Status Section */}
                        <View style={styles.paidAmountRow}>
                          <Text style={styles.paidAmountLabel}>Status</Text>
                          <Text
                            style={[
                              styles.paidAmountValue,
                              {
                                backgroundColor: statusColor,
                                color: statusTextColor,
                                borderRadius: 30,
                                marginTop: 3,
                                marginBottom: 5,
                                paddingHorizontal: 15,
                                paddingVertical: 2,
                                alignSelf: "flex-start",
                                fontSize: 11,
                                fontFamily: fonts.regular,
                              },
                            ]}
                          >
                            {orderDetails.data.statusName === "Requested" ||
                            order.statusName === "Requested"
                              ? "Pending"
                              : orderDetails.data.statusName ||
                                order.statusName ||
                                "N/A"}
                          </Text>
                        </View>
                      </View>
                      {/* Patient Details */}
                      <Text style={styles.sectionTitle}>Address Info</Text>
                      <View style={styles.databox}>
                        <View style={{ padding: 16 }}>
                          <Text style={styles.patientname}>
                            {orderDetails.data.patientName || "N/A"}
                          </Text>
                          <Text style={styles.itemSubText}>
                            {orderDetails.data.age
                              ? orderDetails.data.age + " years"
                              : "N/A"}
                            , {orderDetails.data.gender || "N/A"}
                          </Text>
                        </View>
                        <View style={styles.divider} />
                        <View style={{ padding: 16 }}>
                          <Text style={styles.itemSubText}>
                            {[
                              orderDetails.data.hNo
                                ? orderDetails.data.hNo
                                : null,
                              orderDetails.data.address
                                ? orderDetails.data.address
                                : null,
                              orderDetails.data.landMark
                                ? orderDetails.data.landMark
                                : null,
                            ]
                              .filter(Boolean)
                              .join(", ") || "N/A"}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.databox}>
                        {canOngoing && (
                          <>
                            <View style={{ padding: 16 }}>
                              <Text style={styles.DeliveryLabel}>
                                Expected Delivery Date
                              </Text>
                              <Text style={styles.ongoingLabel}>
                                {dayjs(
                                  orderDetails.data?.medicines[0]
                                    ?.expectedDeliveryDate,
                                ).format("DD MMM YYYY") || "N/A"}
                              </Text>
                            </View>
                            <View style={styles.divider} />
                          </>
                        )}
                        <View style={{ padding: 16 }}>
                          <Text style={styles.DeliveryLabel}>
                            Delivery Notes
                          </Text>
                          <Text style={styles.ongoingLabel}>
                            {orderDetails.data.deliveryNotes ||
                              orderDetails.data?.medicines[0]?.deliveryNotes ||
                              "N/A"}
                          </Text>
                        </View>
                        {canOngoing && (
                          <>
                            <View style={styles.divider} />
                            <View style={{ padding: 16 }}>
                              <Text style={styles.DeliveryLabel}>Traking</Text>
                              <TouchableOpacity
                                disabled={!orderDetails.data.trackingLink}
                                onPress={() => {
                                  let url = orderDetails.data.trackingLink;
                                  if (url && !/^https?:\/\//i.test(url)) {
                                    url = "https://" + url;
                                  }
                                  if (url) {
                                    Linking.openURL(url);
                                  }
                                }}
                              >
                                <Text style={styles.trackingLabel}>
                                  {orderDetails.data.trackingLink || "N/A"}
                                </Text>
                              </TouchableOpacity>
                            </View>
                          </>
                        )}
                      </View>
                    </View>
                  )}
                  {orderDetails?.type?.toLowerCase() === "prescription" && (
                    <View style={styles.servicepage}>
                      <Text style={styles.sectionTitle}>Prescriptions</Text>
                      <View style={styles.databox2}>
                        {/* Prescription Images */}
                        <View style={styles.labelheaderprescription}>
                          <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            style={{ marginVertical: 10 }}
                          >
                            {Array.isArray(orderDetails.data.prescriptions) &&
                            orderDetails.data.prescriptions.length > 0 ? (
                              orderDetails.data.prescriptions.map(
                                (presc: any, idx: number) => {
                                  const isImage =
                                    presc.mimeType &&
                                    presc.mimeType.startsWith("image");
                                  const isPdf =
                                    presc.mimeType &&
                                    presc.mimeType === "application/pdf";
                                  return (
                                    <View
                                      key={presc.prescriptionId || idx}
                                      style={{
                                        marginRight: 16,
                                        alignItems: "center",
                                        justifyContent: "center",
                                      }}
                                    >
                                      <TouchableOpacity
                                        style={{
                                          borderWidth: 1,
                                          borderColor: "#E1E8F1",
                                          borderRadius: 6,
                                          padding: 8,
                                          alignItems: "center",
                                          backgroundColor: "#fff",
                                          width: 140,
                                        }}
                                        onPress={() => {
                                          setSelectedPdfUrl(presc.fileUrl);
                                          if (isImage) {
                                            setPdfModalVisible(true);
                                          } else {
                                            setPdfLoading(true);
                                            setEncodedPdfUrl(presc.fileUrl);
                                            setPdfModalVisible(true);
                                          }
                                        }}
                                      >
                                        {isImage ? (
                                          <Image
                                            source={{ uri: presc.fileUrl }}
                                            style={{
                                              width: 120,
                                              height: 120,
                                              resizeMode: "cover",
                                              marginBottom: 6,
                                            }}
                                            onError={() =>
                                              console.log(
                                                "Image load error:",
                                                presc.fileUrl,
                                              )
                                            }
                                          />
                                        ) : (
                                          <Image
                                            source={images.icons.pdf}
                                            style={{
                                              width: 40,
                                              height: 40,
                                              marginBottom: 6,
                                            }}
                                          />
                                        )}
                                        <Text
                                          style={{
                                            color: "#000",
                                            fontWeight: "700",
                                            fontSize: 12,
                                          }}
                                        >
                                          Preview
                                        </Text>
                                      </TouchableOpacity>
                                    </View>
                                  );
                                },
                              )
                            ) : (
                              <Text style={styles.itemSubText}>
                                No prescriptions found.
                              </Text>
                            )}
                          </ScrollView>
                        </View>

                        {/* Delivery Notes */}
                        <View style={{ padding: 16, paddingTop: 0 }}>
                          <Text style={styles.DeliveryLabel}>
                            Delivery Notes
                          </Text>
                          <Text style={styles.ongoingLabel}>
                            {orderDetails.data.deliveryNotes || "N/A"}
                          </Text>
                        </View>

                        {/* Medicines Table Section */}
                        {Array.isArray(orderDetails.data.medicines) &&
                          orderDetails.data.medicines.length > 0 && (
                            <View style={{ marginTop: 10 }}>
                              <Text
                                style={[
                                  styles.sectionTitle,
                                  { marginBottom: 2 },
                                ]}
                              >
                                Medicines List
                              </Text>
                              {/* Headings Row */}
                              {/* <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#F3F4F6', borderRadius: 6, paddingVertical: 6, marginBottom: 6 }}>
                                                            <Text style={{ flex: 2, fontFamily: fonts.bold, fontSize: 12, color: '#333' }}>Medicine Name</Text>
                                                            <Text style={{ flex: 1, textAlign: 'center', fontFamily: fonts.bold, fontSize: 12, color: '#333' }}>Qty</Text>
                                                            <Text style={{ flex: 1, textAlign: 'right', fontFamily: fonts.bold, fontSize: 12, color: '#333' }}>Actual Price</Text>
                                                            <Text style={{ flex: 1, textAlign: 'right', fontFamily: fonts.bold, fontSize: 12, color: '#333' }}>Discount</Text>
                                                            <Text style={{ flex: 1, textAlign: 'right', fontFamily: fonts.bold, fontSize: 12, color: '#333' }}>Final Price</Text>
                                                        </View> */}
                              {orderDetails.data.medicines.map(
                                (med: any, idx: number) => (
                                  <View
                                    key={med.cartId || idx}
                                    style={{
                                      marginBottom: 10,
                                      backgroundColor: "#fff",
                                      borderRadius: 8,
                                      borderWidth: 1,
                                      borderColor: "#E1E8F1",
                                      padding: 10,
                                    }}
                                  >
                                    {/* Row 1: Name | Qty | Price | Discount | Final Price */}
                                    <View
                                      style={{
                                        flexDirection: "row",
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                      }}
                                    >
                                      <Text
                                        style={{
                                          flex: 2,
                                          fontWeight: "700",
                                          fontSize: 12,
                                          color: "#000",
                                        }}
                                      >
                                        {med.medicineName}
                                      </Text>
                                      <Text
                                        style={{
                                          flex: 1,
                                          textAlign: "center",
                                          fontFamily: fonts.regular,
                                          fontSize: 12,
                                        }}
                                      >
                                        {med.quantity}
                                      </Text>
                                      <Text
                                        style={{
                                          flex: 1,
                                          textAlign: "right",
                                          fontFamily: fonts.regular,
                                          fontSize: 13,
                                          textDecorationLine: "line-through",
                                          textDecorationStyle: "solid",
                                          color: "#888",
                                        }}
                                      >
                                        ₹{med.price}
                                      </Text>
                                      <Text
                                        style={{
                                          flex: 1,
                                          textAlign: "right",
                                          fontFamily: fonts.regular,
                                          fontSize: 13,
                                          color: "#888",
                                        }}
                                      >
                                        ₹{med.discount}
                                      </Text>
                                      <Text
                                        style={{
                                          flex: 1,
                                          textAlign: "right",
                                          fontFamily: fonts.bold,
                                          fontSize: 13,
                                          color: colors.primary,
                                        }}
                                      >
                                        ₹{med.totalPrice}
                                      </Text>
                                    </View>
                                    {/* Row 2: Description only */}
                                    <View
                                      style={{
                                        flexDirection: "row",
                                        alignItems: "center",
                                        marginTop: 0,
                                      }}
                                    >
                                      <Text
                                        style={{
                                          flex: 2,
                                          color: "#694664",
                                          fontFamily: fonts.regular,
                                          fontSize: 11,
                                        }}
                                      >
                                        {med.description}
                                      </Text>
                                    </View>
                                  </View>
                                ),
                              )}
                              {/* Total Amount Row */}
                              <View
                                style={{
                                  flexDirection: "row",
                                  justifyContent: "flex-end",
                                  alignItems: "center",
                                  marginTop: 8,
                                }}
                              >
                                <Text
                                  style={{
                                    fontWeight: "700",
                                    fontSize: 15,
                                    color: "#000",
                                    marginRight: 8,
                                  }}
                                >
                                  {orderDetails.data.paymentStatus === "PENDING"
                                    ? "Total Amount:"
                                    : "Paid Amount:"}
                                </Text>
                                <Text
                                  style={{
                                    fontFamily: fonts.bold,
                                    fontSize: 16,
                                    color: colors.primary,
                                  }}
                                >
                                  ₹
                                  {orderDetails.data.medicines.reduce(
                                    (sum: number, med: any) =>
                                      sum + (med.totalPrice || 0),
                                    0,
                                  )}
                                </Text>
                              </View>
                              {/* Pay Now Button if payment is pending */}
                              {orderDetails.data.paymentStatus ===
                                "PENDING" && (
                                <TouchableOpacity
                                  style={{
                                    marginTop: 12,
                                    backgroundColor: colors.primary,
                                    borderRadius: 23,
                                    paddingVertical: 10,
                                    alignItems: "center",
                                  }}
                                  onPress={handleBookNowPres}
                                >
                                  <Text
                                    style={{
                                      color: "#fff",
                                      fontWeight: "700",
                                      fontSize: 13,
                                    }}
                                  >
                                    Pay Now
                                  </Text>
                                </TouchableOpacity>
                              )}
                            </View>
                          )}

                        {/* Status Section */}
                        <View style={styles.paidAmountPresc}>
                          <Text style={styles.paidAmountLabel1}>Status</Text>
                          <Text
                            style={[
                              styles.paidAmountValue,
                              {
                                backgroundColor: statusColor,
                                color: statusTextColor,
                                borderRadius: 30,
                                marginTop: 3,
                                marginBottom: 5,
                                paddingHorizontal: 15,
                                paddingVertical: 2,
                                alignSelf: "flex-start",
                                fontSize: 11,
                                fontFamily: fonts.regular,
                              },
                            ]}
                          >
                            {orderDetails.data.statusName === "Requested" ||
                            order.statusName === "Requested"
                              ? "Pending"
                              : orderDetails.data.statusName ||
                                order.statusName ||
                                "N/A"}
                          </Text>

                          {/* <Text style={[styles.paidAmountValue, { color: statusTextColor, fontSize: 13,fontFamily: fonts.regular }]}>
                                                        {(orderDetails.data.statusName === "Requested" || order.statusName === "Requested")
                                                            ? "Pending"
                                                            : (orderDetails.data.statusName || order.statusName || "N/A")}
                                                    </Text> */}
                        </View>
                      </View>
                      {/* Patient Details */}
                      <Text style={styles.sectionTitle}>Address Info</Text>
                      <View style={styles.databox}>
                        <View style={{ padding: 16 }}>
                          <Text style={styles.patientname}>
                            {orderDetails.data.patientName || "N/A"}
                          </Text>
                          <Text style={styles.itemSubText}>
                            {orderDetails.data.age
                              ? orderDetails.data.age + " years"
                              : "N/A"}
                            , {orderDetails.data.gender || "N/A"}
                          </Text>
                        </View>
                        <View style={styles.divider} />
                        <View style={{ padding: 16 }}>
                          <Text style={styles.itemSubText}>
                            {[
                              orderDetails.data.hNo
                                ? orderDetails.data.hNo
                                : null,
                              orderDetails.data.address
                                ? orderDetails.data.address
                                : null,
                              orderDetails.data.landMark
                                ? orderDetails.data.landMark
                                : null,
                            ]
                              .filter(Boolean)
                              .join(", ") || "N/A"}
                          </Text>
                        </View>
                      </View>
                      {canOngoing && (
                        <View style={styles.databox}>
                          <View style={{ padding: 16 }}>
                            <Text style={styles.DeliveryLabel}>
                              Expected Delivery Date
                            </Text>
                            <Text style={styles.ongoingLabel}>
                              {dayjs(
                                orderDetails.data?.medicines[0]
                                  ?.expectedDeliveryDate,
                              ).format("DD MMM YYYY") || "N/A"}
                            </Text>
                          </View>
                          <View style={styles.divider} />
                          <View style={{ padding: 16 }}>
                            <Text style={styles.DeliveryLabel}>Traking</Text>
                            <TouchableOpacity
                              disabled={!orderDetails.data.trackingLink}
                              onPress={() => {
                                let url = orderDetails.data.trackingLink;
                                if (url && !/^https?:\/\//i.test(url)) {
                                  url = "https://" + url;
                                }
                                if (url) {
                                  Linking.openURL(url);
                                }
                              }}
                            >
                              <Text style={styles.trackingLabel}>
                                {orderDetails.data.trackingLink || "N/A"}
                              </Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      )}
                    </View>
                  )}
                  {orderDetails.type === "consultation" && (
                    <VideoOrderDetails
                      orderDetails={orderDetails}
                      getReports={getReports}
                      order={order}
                      setPdfModalVisible={setPdfModalVisible}
                      setSelectedPdfUrl={setSelectedPdfUrl}
                      statusColor={statusColor}
                      statusTextColor={statusTextColor}
                    />
                    // <Text>Video card</Text>
                  )}

                  {orderDetails.type === "chatconsultation" && (
                    <ChatConsultationDetails
                      orderDetails={orderDetails}
                      order={order}
                    />
                  )}

                  {orderDetails.type === "ambulance" && (
                    <View style={styles.servicepage}>
                      {/* Service Information */}
                      <Text style={styles.sectionTitle}>
                        Service Information
                      </Text>
                      <View style={styles.databox}>
                        <View style={styles.labelheaderdatabox}>
                          <View
                            style={{
                              flexDirection: "row",
                              justifyContent: "space-between",
                              alignItems: "center",
                            }}
                          >
                            <Text style={styles.labelheader}>
                              {orderDetails.data.serviceName}
                            </Text>
                            {/* <Text style={styles.labelinner}>
                                                        AT Home
                                                    </Text> */}
                          </View>
                          {/* <Text style={styles.labelinner}>
                                                    Report within 10-12 hours
                                                </Text> */}
                        </View>
                        <View style={styles.datesection1}>
                          <Text style={styles.label}>Booking Date & Time</Text>
                          <Text style={styles.value}>
                            {orderDetails.data.serviceDate?.split("T")[0] ||
                              "N/A"}
                            , {orderDetails.data.timeSlot || "N/A"}
                          </Text>
                        </View>
                        <View style={styles.paymentsection}>
                          <Text style={styles.paidlabel}>Paid Amount</Text>
                          <Text style={styles.paymentvalue}>
                            ₹{orderDetails.data.paymentAmount || "N/A"}
                          </Text>
                        </View>
                        <View style={styles.servicesection}>
                          <Text style={styles.label}>Service Status</Text>
                          <Text
                            style={[
                              styles.value,
                              {
                                backgroundColor: statusColor,
                                color: statusTextColor,
                                borderRadius: 30,
                                marginTop: 3,
                                marginBottom: 5,
                                paddingHorizontal: 15,
                                paddingVertical: 2,
                                alignSelf: "flex-start",
                                fontSize: 11,
                                fontFamily: fonts.regular,
                              },
                            ]}
                          >
                            {orderDetails.data.statusName === "Requested" ||
                            order.statusName === "Requested"
                              ? "Pending"
                              : orderDetails.data.statusName ||
                                order.statusName ||
                                "N/A"}
                          </Text>
                        </View>
                      </View>

                      {/* Patient Details */}
                      <Text style={styles.sectionTitle}>Address Info</Text>
                      <View style={styles.databox}>
                        <View style={styles.patiendetails}>
                          <Text style={styles.patientname}>
                            {orderDetails.data.personName || "N/A"}
                          </Text>

                          <Text style={styles.value}>
                            {orderDetails.data.isSelfService
                              ? [
                                  orderDetails.data.age
                                    ? orderDetails.data.age + " yrs"
                                    : null,
                                  orderDetails.data.gender
                                    ? orderDetails.data.gender
                                    : null,
                                ]
                                  .filter(Boolean)
                                  .join(", ") || "N/A"
                              : [
                                  orderDetails.data.relationAge
                                    ? orderDetails.data.relationAge + " yrs"
                                    : null,
                                  orderDetails.data.relationGender
                                    ? orderDetails.data.relationGender
                                    : null,
                                ]
                                  .filter(Boolean)
                                  .join(", ") || "N/A"}
                          </Text>
                        </View>
                        <View style={styles.addressection}>
                          <Text style={styles.value}>
                            {[
                              orderDetails.data.hNo
                                ? orderDetails.data.hNo
                                : null,
                              orderDetails.data.address
                                ? orderDetails.data.address
                                : null,
                              orderDetails.data.landMark
                                ? orderDetails.data.landMark
                                : null,
                            ]
                              .filter(Boolean)
                              .join(", ") || "N/A"}
                          </Text>
                        </View>
                      </View>

                      {orderDetails.data.notes && (
                        <>
                          <Text style={styles.sectionTitle}>Notes</Text>
                          <View style={styles.databox}>
                            <View style={{ padding: 16 }}>
                              <Text style={styles.ongoingLabel}>
                                {orderDetails.data.notes}
                              </Text>
                            </View>
                          </View>
                        </>
                      )}

                      {/* Reports Section (Lab)*/}
                      {(() => {
                        // Debug logs to help diagnose why Reports section is not displaying

                        if (
                          orderDetails.data.statusName === "Completed" &&
                          Array.isArray(labReports) &&
                          labReports.length > 0
                        ) {
                          return (
                            <View style={styles.reportspage}>
                              <Text style={styles.sectionTitle}>Reports</Text>
                              <View style={styles.databoxreports}>
                                {labReports.map((report: any, idx: number) => {
                                  const { category, iconSource } =
                                    getCategoryAndIcon(report.orderType);
                                  return (
                                    <View
                                      key={report.reportId || idx}
                                      style={styles.individualcard}
                                    >
                                      <Image
                                        source={images.reportsimage}
                                        style={styles.closeIcon}
                                      />
                                      <TouchableOpacity
                                        style={{
                                          flexDirection: "row",
                                          alignItems: "center",
                                          padding: 5,
                                        }}
                                        onPress={() => {
                                          console.log(
                                            "Preview pressed:",
                                            report.url,
                                          );
                                          setPdfLoading(true);
                                          setSelectedPdfUrl(report.url);
                                          // Encode the file name part of the URL
                                          try {
                                            const url = report.url;
                                            const lastSlash =
                                              url.lastIndexOf("/");
                                            const base = url.substring(
                                              0,
                                              lastSlash + 1,
                                            );
                                            const file = url.substring(
                                              lastSlash + 1,
                                            );
                                            const encodedUrl =
                                              base + encodeURIComponent(file);
                                            setEncodedPdfUrl(encodedUrl);
                                          } catch (e) {
                                            setEncodedPdfUrl(report.url);
                                          }
                                          setPdfModalVisible(true);
                                        }}
                                      >
                                        {/* {iconSource && <Image source={iconSource} style={{ width: 18, height: 18, marginRight: 6 }} />} */}
                                        <Text
                                          style={{
                                            marginBottom: 10,
                                            flex: 1,
                                            color: "#fff",
                                            fontFamily: fonts.bold,
                                            fontSize: 14,
                                          }}
                                          numberOfLines={1}
                                          ellipsizeMode="middle"
                                        >
                                          {report.reportname}
                                        </Text>
                                      </TouchableOpacity>
                                    </View>
                                  );
                                })}
                              </View>
                            </View>
                          );
                        }
                        return null;
                      })()}
                    </View>
                  )}

                  {orderDetails.type === "wellness" && (
                    <View style={styles.servicepage}>
                      {/* Service Information */}
                      <Text style={styles.sectionTitle}>
                        Service Information
                      </Text>
                      <View style={styles.databox}>
                        <View style={styles.labelheaderdatabox}>
                          <View
                            style={{
                              flexDirection: "row",
                              justifyContent: "space-between",
                              alignItems: "center",
                            }}
                          >
                            <Text style={styles.labelheader}>
                              {orderDetails.data.programName}
                            </Text>
                            {/* <Text style={styles.labelinner}>
                                                        AT Home
                                                    </Text> */}
                          </View>
                          {/* <Text style={styles.labelinner}>
                                                    Report within 10-12 hours
                                                </Text> */}
                        </View>
                        {orderDetails.data.duration && (
                          <View style={styles.paymentsection}>
                            <Text style={styles.paidlabel1}>Duration</Text>
                            <Text style={styles.durationvalue}>
                              {orderDetails.data.duration || "N/A"}
                            </Text>
                          </View>
                        )}
                        {orderDetails.data.startFrom && (
                          <View style={styles.paymentsection}>
                            <Text style={styles.paidlabel1}>Start</Text>
                            <Text style={styles.durationvalue}>
                              {orderDetails.data.startFrom.split("T")[0]}
                            </Text>
                          </View>
                        )}
                        {orderDetails.data.endFrom && (
                          <View style={styles.paymentsection}>
                            <Text style={styles.paidlabel1}>End</Text>
                            <Text style={styles.durationvalue}>
                              {orderDetails.data.endFrom.split("T")[0]}
                            </Text>
                          </View>
                        )}
                        <View style={styles.paymentsection}>
                          <Text style={styles.paidlabel}>Paid Amount</Text>
                          <Text style={styles.paymentvalue}>
                            ₹{orderDetails.data.paymentAmount || "N/A"}
                          </Text>
                        </View>
                        <View style={styles.paymentsection}>
                          <Text style={styles.label}>Service Status</Text>
                          <Text
                            style={[
                              styles.value,
                              {
                                backgroundColor: statusColor,
                                color: statusTextColor,
                                borderRadius: 30,
                                marginTop: 3,
                                marginBottom: 5,
                                paddingHorizontal: 15,
                                paddingVertical: 2,
                                alignSelf: "flex-start",
                                fontSize: 11,
                                fontFamily: fonts.regular,
                              },
                            ]}
                          >
                            {orderDetails.data.statusName === "Requested" ||
                            order.statusName === "Requested"
                              ? "Pending"
                              : orderDetails.data.statusName === "Ongoing" ||
                                  order.statusName === "Ongoing"
                                ? "Running"
                                : orderDetails.data.statusName ||
                                  order.statusName ||
                                  "N/A"}
                          </Text>
                        </View>
                      </View>

                      {/* Patient Details */}
                      <Text style={styles.sectionTitle}>Patient Details</Text>
                      <View style={styles.databox}>
                        <View style={styles.patiendetails}>
                          <Text style={styles.patientname}>
                            {orderDetails.data.patientName || "N/A"}
                          </Text>

                          <Text style={styles.value}>
                            {[
                              orderDetails.data.age
                                ? orderDetails.data.age + " yrs"
                                : null,
                              orderDetails.data.gender
                                ? orderDetails.data.gender
                                : null,
                            ]
                              .filter(Boolean)
                              .join(", ") || "N/A"}
                          </Text>
                        </View>
                      </View>

                      {/* {canOngoing && (
                        <>
                          <View style={styles.databox}>
                            <View style={{ padding: 16 }}>
                              <Text style={styles.DeliveryLabel}>
                                Delivery Notes
                              </Text>
                              <Text style={styles.ongoingLabel}>
                                {orderDetails.data.deliveryNotes || "N/A"}
                              </Text>
                            </View>
                            <View style={styles.divider} />
                            <View style={{ padding: 16 }}>
                              <Text style={styles.DeliveryLabel}>Traking</Text>
                              <TouchableOpacity
                                disabled={!orderDetails.data.trackingLink}
                                onPress={() => {
                                  let url = orderDetails.data.trackingLink;
                                  if (url && !/^https?:\/\//i.test(url)) {
                                    url = "https://" + url;
                                  }
                                  if (url) {
                                    Linking.openURL(url);
                                  }
                                }}
                              >
                                <Text style={styles.trackingLabel}>
                                  {orderDetails.data.trackingLink || "N/A"}
                                </Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        </>
                      )} */}

                      {/* Reports Section (Lab)*/}
                      {(() => {
                        // Debug logs to help diagnose why Reports section is not displaying
                        if (
                          orderDetails.data.statusName === "Completed" &&
                          Array.isArray(labReports) &&
                          labReports.length > 0
                        ) {
                          return (
                            <View style={styles.reportspage}>
                              <Text style={styles.sectionTitle}>Reports</Text>
                              <View style={styles.databoxreports}>
                                {labReports.map((report: any, idx: number) => {
                                  const { category, iconSource } =
                                    getCategoryAndIcon(report.orderType);
                                  return (
                                    <View
                                      key={report.reportId || idx}
                                      style={styles.individualcard}
                                    >
                                      <Image
                                        source={images.reportsimage}
                                        style={styles.closeIcon}
                                      />
                                      <TouchableOpacity
                                        style={{
                                          flexDirection: "row",
                                          alignItems: "center",
                                          padding: 5,
                                        }}
                                        onPress={() => {
                                          console.log(
                                            "Preview pressed:",
                                            report.url,
                                          );
                                          setPdfLoading(true);
                                          setSelectedPdfUrl(report.url);
                                          // Encode the file name part of the URL
                                          try {
                                            const url = report.url;
                                            const lastSlash =
                                              url.lastIndexOf("/");
                                            const base = url.substring(
                                              0,
                                              lastSlash + 1,
                                            );
                                            const file = url.substring(
                                              lastSlash + 1,
                                            );
                                            const encodedUrl =
                                              base + encodeURIComponent(file);
                                            setEncodedPdfUrl(encodedUrl);
                                          } catch (e) {
                                            setEncodedPdfUrl(report.url);
                                          }
                                          setPdfModalVisible(true);
                                        }}
                                      >
                                        {/* {iconSource && <Image source={iconSource} style={{ width: 18, height: 18, marginRight: 6 }} />} */}
                                        <Text
                                          style={{
                                            marginBottom: 10,
                                            flex: 1,
                                            color: "#fff",
                                            fontFamily: fonts.bold,
                                            fontSize: 14,
                                          }}
                                          numberOfLines={1}
                                          ellipsizeMode="middle"
                                        >
                                          {report.reportname}
                                        </Text>
                                      </TouchableOpacity>
                                    </View>
                                  );
                                })}
                              </View>
                            </View>
                          );
                        }
                        return null;
                      })()}
                    </View>
                  )}
                </>
              ) : (
                <>
                  <View style={styles.servicepage}>
                    <Text style={styles.sectionTitle}>
                      No details available for this order.
                    </Text>
                  </View>
                </>
              )}
            </ScrollView>

            {/* Footer Buttons */}

            {/* Lab & Medicine: Cancel Order only */}
            {orderDetails?.type === "medicine" && canCancelMed && (
              <View style={styles.footerRow}>
                <TouchableOpacity
                  style={styles.cancelOrderBtn}
                  onPress={handleCancelPress}
                >
                  <Text style={styles.cancelOrderBtnText}>Cancel Order</Text>
                </TouchableOpacity>
              </View>
            )}

            {orderDetails?.type === "wellness" &&
              orderDetails.data.statusName !== "Cancelled" && (
                <View style={styles.footerRow}>
                  <TouchableOpacity
                    style={styles.cancelOrderBtn}
                    onPress={handleViewWellnessDetailsPress}
                  >
                    <Text style={styles.cancelOrderBtnText}>View Details</Text>
                  </TouchableOpacity>
                </View>
              )}

            {orderDetails?.type === "ambulance" &&
              !["Completed", "Cancelled"].includes(
                orderDetails.data.statusName,
              ) && (
                <View style={styles.footerRow}>
                  <TouchableOpacity
                    style={styles.cancelOrderBtn}
                    onPress={handleCancelPress}
                  >
                    <Text style={styles.cancelOrderBtnText}>Cancel Order</Text>
                  </TouchableOpacity>
                </View>
              )}

            {orderDetails?.type === "prescription" &&
              !["Completed", "Cancelled"].includes(
                orderDetails.data.statusName,
              ) && (
                <View style={styles.footerRow}>
                  <TouchableOpacity
                    style={styles.cancelOrderBtn}
                    onPress={handleCancelPress}
                  >
                    <Text style={styles.cancelOrderBtnText}>Cancel Order</Text>
                  </TouchableOpacity>
                </View>
              )}

            {orderDetails?.type === "lab" &&
              !["Completed", "Cancelled"].includes(
                orderDetails.data.statusName,
              ) && (
                <>
                  <View style={styles.footerRow}>
                    <View style={styles.reschedulebox}>
                      <TouchableOpacity
                        style={styles.cancelOrderBtn1}
                        onPress={handleCancelPress}
                      >
                        <Text style={styles.cancelOrderBtnText}>
                          Cancel Order
                        </Text>
                      </TouchableOpacity>
                      {canReschedule && (
                        <TouchableOpacity
                          style={styles.rescheduleBtn1}
                          onPress={() => setShowRescheduleModal(true)}
                        >
                          <Text style={styles.rescheduleBtnText}>
                            Reschedule
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                </>
              )}
            {/* Consultation: Reschedule only */}
            {orderDetails?.type === "consultation" &&
              !["Completed", "Cancelled"].includes(
                orderDetails.data.statusName,
              ) && (
                <View style={styles.footerRow}>
                  <View style={styles.reschedulebox}>
                    <TouchableOpacity
                      style={styles.cancelOrderBtn1}
                      onPress={handleCancelPress}
                    >
                      <Text style={styles.cancelOrderBtnText}>
                        Cancel booking
                      </Text>
                    </TouchableOpacity>
                    {candocReschedule && (
                      <TouchableOpacity
                        style={styles.rescheduleBtn1}
                        onPress={() => setShowRescheduleModal(true)}
                      >
                        <Text style={styles.rescheduleBtnText}>Reschedule</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              )}

            {/* {canCompleted && (
                            <TouchableOpacity style={styles.cancelOrderBtn} onPress={() => setShowCancelModal(true)}>
                                <Text style={styles.cancelOrderBtnText}>Book Again</Text>
                            </TouchableOpacity>
                        )} */}

            {/* Lab: Both if allowed */}
            {/* {orderDetails?.type === 'lab' && canReschedule && canCancel && (
                            <>
                                <TouchableOpacity style={styles.rescheduleBtn} onPress={() => setShowRescheduleModal(true)}>
                                    <Text style={styles.rescheduleBtnText}>Reschedule</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={styles.cancelOrderBtn} onPress={() => setShowCancelModal(true)}>
                                    <Text style={styles.cancelOrderBtnText}>Cancel Order</Text>
                                </TouchableOpacity>
                            </>
                        )} */}
          </View>
          {renderRescheduleModal()}
          {renderCancelModal()}

          {/* PDF Preview Modal */}
          <Modal
            visible={pdfModalVisible}
            animationType="slide"
            transparent={false}
            onRequestClose={() => setPdfModalVisible(false)}
          >
            <SafeAreaView
              style={{ flex: 1, backgroundColor: "#fff" }}
              edges={["left", "right", "bottom"]}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: 16,
                  paddingTop: 16 + insets.top,
                  borderBottomWidth: 1,
                  borderBottomColor: "#eee",
                }}
              >
                <Text
                  style={{
                    fontSize: 16,
                    fontWeight: "700",
                    color: "#333",
                  }}
                >
                  {isImageFile ? "Image Preview" : "PDF Preview"}
                </Text>
                <TouchableOpacity
                  onPress={() => setPdfModalVisible(false)}
                  style={{ padding: 4 }}
                >
                  <Image
                    source={images.icons.close}
                    style={{ width: 24, height: 24, tintColor: "#333" }}
                  />
                </TouchableOpacity>
              </View>
              {pdfLoading && (
                <View style={{ padding: 20, alignItems: "center" }}>
                  <Text
                    style={{
                      color: colors.primary,
                      fontWeight: "700",
                      fontSize: 14,
                    }}
                  >
                    Loading report...
                  </Text>
                </View>
              )}
              {selectedPdfUrl &&
                (orderDetails?.data?.prescriptions?.some(
                  (p: any) =>
                    p.fileUrl === selectedPdfUrl &&
                    p.mimeType?.startsWith("image"),
                ) ? (
                  <Image
                    source={{ uri: selectedPdfUrl }}
                    style={{ flex: 1, resizeMode: "contain" }}
                  />
                ) : (
                  <WebView
                    source={{
                      uri: `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(selectedPdfUrl)}`,
                    }}
                    style={{ flex: 1 }}
                    onLoadEnd={() => setPdfLoading(false)}
                    onError={() => setPdfLoading(false)}
                  />
                ))}
            </SafeAreaView>
          </Modal>
          {/* Payment Gateway Modal for Medicine (like lab flow) */}
          <Modal
            visible={showPayment}
            animationType="slide"
            presentationStyle="fullScreen"
            onRequestClose={() => {
              setShowPayment(false);
              setToastMessage({
                title: "Payment Not Completed",
                subtitle: "You exited before completing the payment.",
                type: "error",
              });
              setShowToast(true);
            }}
          >
            <View style={{ flex: 1 }}>
              <RazorpayPaymentScreen
                key={razorpayOrderId}
                amount={Math.round(totalPrice * 100)}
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
                      setToastMessage({
                        title: "Payment Cancelled",
                        subtitle: "Payment not completed.",
                        type: "error",
                      });
                      setShowToast(true);
                    } else {
                      setToastMessage({
                        title: "Payment Failed",
                        subtitle: "Your payment was not completed.",
                        type: "error",
                      });
                      setShowToast(true);
                    }
                  }, 300);
                }}
              />
            </View>
          </Modal>
        </View>
      </SafeAreaView>
      {/* Toast Notification */}
      <Toast
        visible={showToast}
        title={toastMessage.title}
        subtitle={toastMessage.subtitle}
        type={toastMessage.type}
        onHide={() => setShowToast(false)}
      />
    </Modal>
  );
}
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg_rest,
  },

  // backButton: {
  //     width: 32,
  //     height: 32,
  //     borderRadius: 16,
  //     backgroundColor: '#E5E5EA',
  //     alignItems: 'center',
  //     justifyContent: 'center',
  // },
  // backIcon: {
  //     width: 14,
  //     height: 14,
  //     tintColor: '#000',
  // },
  backButton: {
    padding: 4,
  },

  backIcon: {
    width: 28,
    height: 28,
    tintColor: "black",
  },
  modalCloseBtn: {
    padding: 4,
    marginLeft: 8,
  },
  modalCloseIcon: {
    width: 24,
    height: 24,
    tintColor: "#000",
  },
  modalHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E5E5EA",
    paddingBottom: 10,
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    padding: 20,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: "#eee",
  },
  rescheduleBtn: {
    backgroundColor: "rgba(247, 164, 30, 1)",
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    height: 40,
    width: "70%",
  },
  rescheduleBtn1: {
    backgroundColor: "rgba(247, 164, 30, 1)",
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    height: 40,
    paddingHorizontal: 20,
    minWidth: "45%",
  },
  rescheduleBtnText: {
    color: "#fff",
    fontWeight: "700",
    // fontWeight: "700",
    fontSize: 14,
  },
  cancelOrderBtn: {
    backgroundColor: "#fff",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    height: 40,
    width: "50%",
    alignSelf: "center",
  },
  reschedulebox: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 20,
  },
  cancelOrderBtn1: {
    backgroundColor: "#fff",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    height: 40,
    alignSelf: "center",
    paddingHorizontal: 20,
    minWidth: "45%",
  },
  cancelOrderBtnText: {
    color: colors.primary,
    fontWeight: "700",
    fontSize: 14,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.3)",
    justifyContent: "flex-end",
  },
  bottomModal: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 24,
    minHeight: 320,
  },
  radioButtonContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  radioButtonLabel: {
    fontSize: 14,
    color: "#333",
    fontFamily: fonts.regular,
    marginLeft: 8,
  },
  modalSeparator: {
    height: 1,
    backgroundColor: "#E5E5EA",
    marginBottom: 16,
  },
  modalLabelBold: {
    fontSize: 13,
    color: "#000",
    fontWeight: "700",
    marginBottom: 5,
  },
  modalHeading: {
    color: "#000",
    fontSize: 16,
    fontWeight: "700",
  },
  modalSubheading: {
    fontSize: 16,
    color: "#ff0000",
    marginBottom: 16,
    fontFamily: fonts.regular,
  },
  modalLabel: {
    fontSize: 13,
    fontWeight: "400",
    color: "#333",
    marginBottom: 3,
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
  rescheduleButton: {
    backgroundColor: "rgba(247, 164, 30, 1)",
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    height: 40,
    marginTop: 16,
  },
  reshduletext: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
    paddingTop: 2,
  },
  timeSection: {
    marginTop: 12,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "400",
    color: colors.primaryText,
    marginBottom: 3,
  },
  timeSlotsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  /* SYMPTOM CHIP */
  chipContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },

  slotChip: {
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: "#F3F4F6",
  },
  selectedSlotChip: {
    backgroundColor: colors.primary,
  },

  slotText: {
    fontSize: 12,
    color: "#374151",
    fontFamily: fonts.regular,
  },

  timeSlot: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#ddd",
    backgroundColor: "#fff",
    color: "#333",
    fontFamily: fonts.regular,
  },
  selectedTimeSlot: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  timeSlotText: {
    fontSize: 11,
    color: "#333",
    fontFamily: fonts.regular,
  },
  selectedTimeSlotText: {
    color: "#fff",
  },
  cancelButton: {
    backgroundColor: "#fff",
    borderRadius: 25,
    borderWidth: 0.5,
    borderColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    height: 44,
    marginTop: 16,
    marginHorizontal: 70,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: getResponsiveSpacing(20),
    paddingVertical: 15,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  headerTitle: {
    fontWeight: "700",
    fontSize: 16,
    color: colors.primaryText,
  },
  servicepage: {
    flex: 1,
    padding: 20,
    paddingTop: 5,
    backgroundColor: colors.bg_rest,
  },
  reportspage: {
    flex: 1,
    backgroundColor: colors.bg_rest,
  },
  sectionTitle: {
    fontSize: 14,
    color: colors.primaryText,
    fontWeight: "700",
    marginBottom: 2,
    marginTop: 10,
  },
  databox: {
    backgroundColor: "#fff",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#DBDBDB",
    marginBottom: 10,
    overflow: "hidden",
  },
  databox1: {
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E1E8F1",
    marginBottom: 20,
    overflow: "hidden",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },

  labelheaderprescription: {
    flex: 1,
    //    flexDirection: 'row',
    //     justifyContent: 'space-between',
    //     alignItems: 'flex-start',
  },

  itemRow: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 14,
    color: colors.primaryText,
    fontWeight: "700",
    marginBottom: 4,
  },
  itemSubText: {
    fontSize: 12,
    color: colors.primaryText,
    fontFamily: fonts.regular,
  },
  ongoingLabel: {
    fontSize: 13,
    color: colors.primaryText,
    fontFamily: fonts.regular,
  },
  trackingLabel: {
    fontSize: 13,
    color: "#2A4EC6",
    fontFamily: fonts.regular,
  },
  itemQty: {
    fontSize: 13,
    color: colors.primaryText,
    fontFamily: fonts.regular,
  },
  divider: {
    height: 1,
    backgroundColor: "#E1E8F1",
  },
  paidAmountRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#E1E8F1",
  },
  paidAmountPresc: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",

    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderColor: "#E1E8F1",
    paddingVertical: 6,
    paddingBottom: 10,
    flex: 1,
    marginTop: 10,
  },
  paidAmountLabel: {
    fontSize: 13,
    color: colors.primaryText,
    fontWeight: "700",
  },
  paidAmountLabel1: {
    fontSize: 13,
    color: colors.primaryText,
    fontWeight: "700",
    lineHeight: 15,
  },
  DeliveryLabel: {
    fontSize: 15,
    color: colors.primaryText,
    fontWeight: "700",
  },
  paidAmountValue: {
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.primaryText,
  },

  databoxreports: {
    // borderWidth: 1,
    // borderColor: "rgba(212,212,212,1)",
    // borderRadius: 20,
    // backgroundColor: "#fff",
    // paddingHorizontal: 20,
    // paddingVertical: 10,
    marginBottom: 20,
    marginTop: 0,
  },
  individualcard: {
    backgroundColor: "#807A7A",
    marginBottom: 10,
    paddingHorizontal: 20,
    paddingVertical: 4,
    minHeight: 100,
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "flex-start",
    position: "relative",
    overflow: "hidden",
  },
  closeIcon: {
    position: "absolute",
    top: 0,
    left: 0,
    height: "100%",
    opacity: 0.15,
    zIndex: 0,
    borderRadius: 20,
  },
  // databox1: {
  //     borderWidth: 1,
  //     borderColor: "rgba(212,212,212,1)",
  //     borderRadius: 20,
  //     backgroundColor: "#fff",
  //     marginBottom: 20,
  //     paddingHorizontal: 20,
  //     marginTop: 5,
  // },
  databox2: {
    borderWidth: 1,
    borderColor: "rgba(212,212,212,1)",
    borderRadius: 20,
    backgroundColor: "#fff",
    marginBottom: 20,
    paddingHorizontal: 20,
    marginTop: 5,
  },
  patiendetails: {
    borderBottomWidth: 1,
    borderBottomColor: "rgba(212,212,212,1)",
    paddingBottom: 6,
    paddingHorizontal: 20,
    paddingTop: 10,
  },

  diagsticdetails: {
    paddingBottom: 6,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  labelheaderdatabox: {
    borderBottomWidth: 1,
    borderBottomColor: "#E1E8F1",
    paddingBottom: 6,
    paddingHorizontal: 20,
    paddingTop: 10,
  },

  labelheaderdatabox2: {
    paddingBottom: 6,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  labelheaderdatabox1: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#E1E8F1",
    paddingBottom: 6,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  labelheaderdatabox3: {
    borderBottomWidth: 1,
    borderBottomColor: "#E1E8F1",
    paddingBottom: 6,
    paddingTop: 10,
  },
  datesection: {
    paddingHorizontal: 0,
    paddingBottom: 5,
    marginTop: getResponsiveSpacing(0),
  },
  datesection1: {
    paddingHorizontal: 20,
    paddingBottom: 5,
    marginTop: getResponsiveSpacing(0),
    gap: 5,
  },
  addressection: {
    paddingHorizontal: 20,
    paddingBottom: 10,
    paddingTop: 5,
  },
  paymentsection: {
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderTopColor: "#E1E8F1",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 10,
  },
  paymentsection1: {
    paddingHorizontal: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 13,
  },
  servicesection: {
    paddingHorizontal: 20,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: "#E1E8F1",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  labelheader: {
    fontFamily: fonts.bold,
    fontSize: 14,
  },

  labelinner: {
    fontSize: 11,
    color: "#694664",
    fontFamily: fonts.regular,
  },
  headerSpacer: {
    width: 40,
  },
  scrollContent: {
    flexGrow: 1,
  },
  label: {
    marginTop: 5,
    fontWeight: "700",
    fontSize: 13,
  },
  paidlabel1: {
    marginTop: 5,
    fontWeight: "700",
    fontSize: 13,
  },

  paidlabel: {
    fontWeight: "700",
    fontSize: 13,
    color: "#000",
  },
  value: {
    color: "#333",
    fontFamily: fonts.regular,
    fontSize: 13,
  },
  paymentvalue: {
    color: colors.primary,
    fontFamily: fonts.bold,
    fontSize: 14,
  },
  durationvalue: {
    color: "#000",
    fontWeight: "700",
    fontSize: 12,
    marginTop: 4,
  },

  patientname: {
    fontSize: 15,
    fontWeight: "600",
    color: "#333",
  },
  diagname: {
    fontSize: 15,
    fontFamily: fonts.bold,
    // fontWeight: "800",
    color: colors.text,
  },
});
export default OrderDetails;
