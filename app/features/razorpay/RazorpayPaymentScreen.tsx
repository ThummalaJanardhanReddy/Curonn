import { colors } from "@/app/shared/styles/commonStyles";
import React, { useEffect, useRef } from "react";
import { View, BackHandler, StatusBar, Linking } from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { WebView } from "react-native-webview";

const RAZORPAY_KEY_ID = "rzp_live_TXDv4ySvPCeAlK";
//const RAZORPAY_KEY_ID = "rzp_test_SEr0Dn9sZ2CsDF";

// Derived from whichever key above is active, so it can't drift out of sync.
export const IS_RAZORPAY_LIVE_MODE = RAZORPAY_KEY_ID.startsWith("rzp_live_");

type RazorpayPaymentScreenProps = {
  amount: number | string;
  name: string;
  email: string;
  contact: string;
  orderId: string;
  onSuccess: (data: any) => void;
  onFailure: (data: any) => void;
};

const RazorpayPaymentScreen: React.FC<RazorpayPaymentScreenProps> = ({
  amount,
  name,
  email,
  contact,
  orderId,
  onSuccess,
  onFailure,
}) => {
  const insets = useSafeAreaInsets();
  const webviewRef = useRef<WebView>(null);
  // ✅ Handle Android hardware back
  useEffect(() => {
    const backHandler = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        onFailure({ cancelled: true });
        return true; // block default
      },
    );

    return () => {
      backHandler.remove();
    };
  }, [onFailure]);

  const htmlContent = `
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
        <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
      </head>
      <body>
        <script>
          setTimeout(function() {
  var options = {
    key: "${RAZORPAY_KEY_ID}",
    amount: "${amount}",
    currency: "INR",
    name: "${name}",
    description: "Order Payment",
    order_id: "${orderId}",
    handler: function (response){
      window.ReactNativeWebView.postMessage(JSON.stringify({
        success: true,
        ...response
      }));
    },
    modal: {
      ondismiss: function() {
        window.ReactNativeWebView.postMessage(JSON.stringify({
          success: false,
          cancelled: true
        }));
      }
    },
    prefill: {
      email: "${email}",
      contact: "${contact}"
    },
    theme: { color: "#D94A2C" }
  };

  var rzp = new Razorpay(options);

  rzp.on('payment.failed', function (response){
    window.ReactNativeWebView.postMessage(JSON.stringify({
      success: false,
      error: response.error
    }));
  });

  rzp.open();

}, 500);
        </script>
      </body>
    </html>
  `;

  return (
    <View style={{ flex: 1, backgroundColor: "#fff" }}>
      {/* <StatusBar barStyle="light-content" backgroundColor={colors.primary} /> */}
      <SafeAreaView
        style={{
          flex: 1,
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        }}
        edges={[]}
      >
        <WebView
          ref={webviewRef}
          originWhitelist={["*"]}
          source={{ html: htmlContent }}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          startInLoadingState={true}
          onContentProcessDidTerminate={() => {
            // iOS killed the WKWebView's content process (usually memory
            // pressure in the Simulator). Reload instead of leaving a blank,
            // dead WebView on screen.
            console.log(
              "RazorpayPaymentScreen: WebView content process terminated, reloading",
            );
            webviewRef.current?.reload();
          }}
          onMessage={(event) => {
            console.log("RAW MESSAGE:", event.nativeEvent.data);

            try {
              const data = JSON.parse(event.nativeEvent.data);

              if (data.success) {
                onSuccess(data);
              } else {
                onFailure(data);
              }
            } catch (error) {
              console.log("Message parse error:", error);
            }
          }}
          onNavigationStateChange={(navState) => {
            if (!navState.loading && navState.canGoBack) {
              // block internal navigation
            }
          }}
          setSupportMultipleWindows={true}
          onShouldStartLoadWithRequest={(request) => {
            const { url } = request;
            if (
              url.startsWith("http://") ||
              url.startsWith("https://") ||
              url.startsWith("about:") ||
              url.startsWith("data:")
            ) {
              // about:blank / about:srcdoc are internal iframe navigations
              // Razorpay's checkout UI renders itself in (e.g. card/UPI forms) —
              // let the WebView handle them instead of handing off to native.
              return true;
            }
            // intent://, upi://, tez://, phonepe:// etc — hand off to native
            Linking.canOpenURL(url)
              .then((supported) => {
                if (supported) Linking.openURL(url);
              })
              .catch(() => {
                // Unsupported/malformed scheme — nothing we can do, avoid an
                // uncaught promise rejection crashing the WebView process.
              });
            return false;
          }}
          onOpenWindow={(event) => {
            const { targetUrl } = event.nativeEvent;
            Linking.openURL(targetUrl);
          }}
          onError={(e) => console.log("WebView error:", e.nativeEvent)}
          onHttpError={(e) => console.log("HTTP error:", e.nativeEvent)}
          injectedJavaScript={`
    window.onerror = function(msg) {
      window.ReactNativeWebView.postMessage(JSON.stringify({ success: false, jsError: msg }));
      return true;
    };
    window.alert = function(msg) {
      console.log('JS ALERT:', msg);
    };
    true;
  `}
        />
      </SafeAreaView>
    </View>
  );
};

export default RazorpayPaymentScreen;
