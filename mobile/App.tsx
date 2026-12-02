
import React, { useEffect, useRef, useState } from "react";
import {
  StatusBar,
  View,
  Image,
  StyleSheet,
  Text,
  Animated,
  Pressable,
  Alert,
  Modal,
  ActivityIndicator,
} from "react-native";

import * as Network from "expo-network";
import Constants from "expo-constants";
import * as Application from "expo-application";

import {
  fetchLatestUpdate,
  isUpdateAvailable,
  UpdateInfo,
} from "./src/services/updateService";

import { downloadAndInstallUpdate } from "./src/services/appUpdateInstaller";

import { NavigationContainer } from "@react-navigation/native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthProvider } from "./src/context/AuthContext";
import { ThemeProvider, useTheme } from "./src/context/ThemeContext";
import RootNavigator from "./src/navigation/RootNavigator";

function AppContent() {
  const { theme } = useTheme();

  const [showSplash, setShowSplash] = useState(true);
  const [networkAvailable, setNetworkAvailable] = useState<boolean | null>(null);
  const [checkingNetwork, setCheckingNetwork] = useState(false);

  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const progress = useRef(new Animated.Value(0)).current;

  // Prevent showing the same update popup multiple times
  const promptedVersionCode = useRef<number | null>(null);

  // Check Internet Connection
  const checkInternetConnection = async () => {
    try {
      setCheckingNetwork(true);

      const networkState = await Network.getNetworkStateAsync();

      const connected =
        networkState.isConnected === true &&
        networkState.isInternetReachable === true;

      setNetworkAvailable(connected);
    } catch (error) {
      console.log("Internet Check Error:", error);
      setNetworkAvailable(false);
    } finally {
      setCheckingNetwork(false);
    }
  };

  // Show Custom Update Popup
  const showUpdatePopup = (latestUpdate: UpdateInfo) => {
    setUpdateInfo(latestUpdate);
    setShowUpdateModal(true);
  };

  // Download and Install APK
  const handleUpdateNow = async (latestUpdate: UpdateInfo) => {
    if (isDownloading) return;

    try {
      setIsDownloading(true);

      await downloadAndInstallUpdate(latestUpdate.downloadUrl);

      setShowUpdateModal(false);
    } catch (error) {
      console.log("Update Installation Error:", error);

      Alert.alert(
        "Update Failed",
        "Unable to download or install the update. Please check your internet connection and try again."
      );
    } finally {
      setIsDownloading(false);
    }
  };

  // Splash Screen
  useEffect(() => {
    const timer = setTimeout(() => {
      setShowSplash(false);
    }, 5000);

    Animated.timing(progress, {
      toValue: 100,
      duration: 5000,
      useNativeDriver: false,
    }).start();

    return () => {
      clearTimeout(timer);
      progress.stopAnimation();
    };
  }, [progress]);

  // Initial Internet Check + Live Connection Monitoring
  useEffect(() => {
    checkInternetConnection();

    const subscription = Network.addNetworkStateListener((state) => {
      const connected =
        state.isConnected === true &&
        state.isInternetReachable === true;

      setNetworkAvailable(connected);
    });

    return () => {
      subscription.remove();
    };
  }, []);

  // Check App Updates
  useEffect(() => {
    if (showSplash || networkAvailable !== true) return;

    let isActive = true;

    const checkForUpdates = async () => {
      try {
        const currentVersion =
          Application.nativeApplicationVersion ?? "1.0.0";

        const currentVersionCode = Number(
          Application.nativeBuildVersion ?? "1"
        );

        console.log("Current App Version:", currentVersion);
        console.log("Current Version Code:", currentVersionCode);

        const latestUpdate = await fetchLatestUpdate();

        if (!isActive) return;

        console.log("Latest App Version:", latestUpdate.version);
        console.log("Latest Version Code:", latestUpdate.versionCode);

        if (
          isUpdateAvailable(
            currentVersionCode,
            latestUpdate.versionCode
          )
        ) {
          console.log("New Update Available:", latestUpdate);

          if (
            promptedVersionCode.current !== latestUpdate.versionCode
          ) {
            promptedVersionCode.current = latestUpdate.versionCode;
            showUpdatePopup(latestUpdate);
          }
        } else {
          console.log("App is already up to date.");
        }
      } catch (error) {
        console.log("Unable to check for app updates:", error);
      }
    };

    checkForUpdates();

    return () => {
      isActive = false;
    };
  }, [showSplash, networkAvailable]);

  const progressWidth = progress.interpolate({
    inputRange: [0, 100],
    outputRange: ["0%", "100%"],
  });

  // Splash Screen
  if (showSplash) {
    return (
      <View style={styles.splashContainer}>
        <StatusBar barStyle="dark-content" />

        <Image
          source={require("./assets/ai-interview-assist-logo.png")}
          style={styles.logo}
          resizeMode="contain"
        />

        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>
            Preparing Your Interview Experience...
          </Text>

          <Text style={styles.loadingSubText}>
            AI Powered Interview Preparation
          </Text>

          <View style={styles.progressBackground}>
            <Animated.View
              style={[
                styles.progressFill,
                { width: progressWidth },
              ]}
            />
          </View>

          <Text style={styles.progressLabel}>
            Getting Everything Ready...
          </Text>

          <Text style={styles.footerTagline}>
            Trust  •  Practise  •  Success
          </Text>

          <Text style={styles.appVersion}>
            Version {Constants.expoConfig?.version ?? "1.0.0"}
          </Text>
        </View>
      </View>
    );
  }

  // Checking Internet
  if (networkAvailable === null) {
    return (
      <View style={styles.connectionContainer}>
        <StatusBar barStyle="dark-content" />

        <Text style={styles.connectionTitle}>
          Checking Internet Connection...
        </Text>

        <Text style={styles.connectionMessage}>
          Please wait while we check your connection.
        </Text>
      </View>
    );
  }

  // Internet Not Available
  if (!networkAvailable) {
    return (
      <View style={styles.connectionContainer}>
        <StatusBar barStyle="dark-content" />

        <View style={styles.connectionIcon}>
          <Text style={styles.wifiIcon}>!</Text>
        </View>

        <Text style={styles.connectionTitle}>
          Please Connect to Internet
        </Text>

        <Text style={styles.connectionMessage}>
          Please turn on your internet connection to use AI Interview Assist.
        </Text>

        <Pressable
          style={[
            styles.retryButton,
            checkingNetwork && styles.retryButtonDisabled,
          ]}
          onPress={checkInternetConnection}
          disabled={checkingNetwork}
        >
          <Text style={styles.retryButtonText}>
            {checkingNetwork ? "Checking..." : "Retry"}
          </Text>
        </Pressable>
      </View>
    );
  }

  // Main Application
  return (
    <>
      <NavigationContainer>
        <StatusBar
          barStyle={theme === "Dark" ? "light-content" : "dark-content"}
        />
        <RootNavigator />
      </NavigationContainer>

      {/* Custom Update Popup */}
      {updateInfo && (
        <Modal
          visible={showUpdateModal}
          transparent
          animationType="fade"
          statusBarTranslucent
          onRequestClose={() => {
            // Back button will not close the popup
          }}
        >
          <View style={styles.updateOverlay}>
            <View style={styles.updateCard}>

              {/* Header */}
              <View style={styles.updateHeader}>
                <View style={styles.updateIcon}>
                  <Text style={styles.updateIconText}>✦</Text>
                </View>

                <Text style={styles.updateTitle}>
                  Update Available!
                </Text>

                <Text style={styles.updateSubtitle}>
                  A better interview experience awaits you.
                </Text>
              </View>

              {/* Content */}
              <View style={styles.updateContent}>

                <View style={styles.versionContainer}>
                  <View>
                    <Text style={styles.versionLabel}>
                      NEW VERSION
                    </Text>

                    <Text style={styles.versionNumber}>
                      v{updateInfo.version}
                    </Text>
                  </View>

                  <View style={styles.newBadge}>
                    <Text style={styles.newBadgeText}>
                      NEW UPDATE
                    </Text>
                  </View>
                </View>

                <Text style={styles.releaseTitle}>
                  What's New?
                </Text>

                <Text style={styles.releaseNotes}>
                  {updateInfo.releaseNotes ||
                    "Performance improvements and bug fixes."}
                </Text>

                <View style={styles.updateInfoBox}>
                  <Text style={styles.updateInfoText}>
                    ✨ Update now to enjoy the latest features and improvements.
                  </Text>
                </View>

                {/* Update Now Button */}
                <Pressable
                  style={[
                    styles.updateNowButton,
                    isDownloading && styles.updateButtonDisabled,
                  ]}
                  disabled={isDownloading}
                  onPress={() => handleUpdateNow(updateInfo)}
                >
                  {isDownloading ? (
                    <View style={styles.downloadingContainer}>
                      <ActivityIndicator color="#FFFFFF" size="small" />

                      <Text style={styles.updateNowText}>
                        Downloading...
                      </Text>
                    </View>
                  ) : (
                    <Text style={styles.updateNowText}>
                      Update Now  →
                    </Text>
                  )}
                </Pressable>

                {/* Later Button */}
                {!updateInfo.forceUpdate && (
                  <Pressable
                    style={styles.laterButton}
                    disabled={isDownloading}
                    onPress={() => setShowUpdateModal(false)}
                  >
                    <Text style={styles.laterButtonText}>
                      Later
                    </Text>
                  </Pressable>
                )}

                {updateInfo.forceUpdate && (
                  <Text style={styles.mandatoryText}>
                    This update is required to continue.
                  </Text>
                )}
              </View>
            </View>
          </View>
        </Modal>
      )}
    </>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <ThemeProvider>
          <AppContent />
        </ThemeProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    paddingTop: 75,
  },

  logo: {
    width: "95%",
    height: 280,
  },

  loadingContainer: {
    width: "82%",
    alignItems: "center",
    marginTop: 180,
  },

  loadingText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#4F46E5",
    textAlign: "center",
  },

  loadingSubText: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 8,
  },

  progressBackground: {
    width: "100%",
    height: 6,
    backgroundColor: "#EDE9FE",
    borderRadius: 10,
    overflow: "hidden",
    marginTop: 22,
  },

  progressFill: {
    height: "100%",
    backgroundColor: "#7C3AED",
    borderRadius: 10,
  },

  progressLabel: {
    fontSize: 10,
    color: "#94A3B8",
    marginTop: 10,
    fontWeight: "500",
  },

  footerTagline: {
    fontSize: 12,
    fontWeight: "800",
    color: "#7C3AED",
    marginTop: 25,
    letterSpacing: 0.6,
  },

  appVersion: {
    fontSize: 11,
    color: "#94A3B8",
    marginTop: 10,
    fontWeight: "500",
  },

  connectionContainer: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 30,
  },

  connectionIcon: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: "#FEE2E2",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 25,
  },

  wifiIcon: {
    fontSize: 48,
    fontWeight: "800",
    color: "#DC2626",
  },

  connectionTitle: {
    fontSize: 21,
    fontWeight: "800",
    color: "#1E293B",
    textAlign: "center",
  },

  connectionMessage: {
    fontSize: 14,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 22,
    marginTop: 12,
  },

  retryButton: {
    backgroundColor: "#6D5CE8",
    paddingHorizontal: 45,
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 28,
  },

  retryButtonDisabled: {
    opacity: 0.6,
  },

  retryButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },

  // Update Popup
  updateOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.70)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },

  updateCard: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#FFFFFF",
    borderRadius: 25,
    overflow: "hidden",
    elevation: 15,
  },

  updateHeader: {
    backgroundColor: "#6D5CE8",
    alignItems: "center",
    paddingTop: 28,
    paddingBottom: 25,
    paddingHorizontal: 20,
  },

  updateIcon: {
    width: 65,
    height: 65,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.18)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 15,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
  },

  updateIconText: {
    fontSize: 36,
    color: "#FFFFFF",
    fontWeight: "800",
  },

  updateTitle: {
    fontSize: 23,
    fontWeight: "800",
    color: "#FFFFFF",
    textAlign: "center",
  },

  updateSubtitle: {
    fontSize: 12,
    color: "#EDE9FE",
    marginTop: 8,
    textAlign: "center",
  },

  updateContent: {
    padding: 22,
  },

  versionContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F5F3FF",
    padding: 15,
    borderRadius: 15,
  },

  versionLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: "#8B7FE8",
    letterSpacing: 1,
  },

  versionNumber: {
    fontSize: 23,
    fontWeight: "800",
    color: "#4F46E5",
    marginTop: 4,
  },

  newBadge: {
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
  },

  newBadgeText: {
    fontSize: 9,
    color: "#15803D",
    fontWeight: "800",
  },

  releaseTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#1E293B",
    marginTop: 22,
  },

  releaseNotes: {
    fontSize: 13,
    color: "#64748B",
    lineHeight: 21,
    marginTop: 8,
  },

  updateInfoBox: {
    backgroundColor: "#FFF7ED",
    padding: 12,
    borderRadius: 12,
    marginTop: 18,
  },

  updateInfoText: {
    fontSize: 11,
    color: "#9A3412",
    lineHeight: 18,
  },

  updateNowButton: {
    backgroundColor: "#6D5CE8",
    paddingVertical: 16,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 23,
  },

  updateButtonDisabled: {
    opacity: 0.7,
  },

  updateNowText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },

  downloadingContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },

  laterButton: {
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 5,
  },

  laterButtonText: {
    color: "#64748B",
    fontSize: 14,
    fontWeight: "700",
  },

  mandatoryText: {
    textAlign: "center",
    color: "#DC2626",
    fontSize: 11,
    fontWeight: "600",
    marginTop: 12,
  },
});
