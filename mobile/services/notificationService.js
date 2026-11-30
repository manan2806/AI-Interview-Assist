
import { Platform } from "react-native";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";

// ==========================================
// NOTIFICATION DISPLAY CONFIGURATION
// ==========================================
Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
    }),
});

// ==========================================
// REGISTER FOR PUSH NOTIFICATIONS
// ==========================================
export const registerForPushNotificationsAsync = async () => {
    try {
        // Physical device check
        if (!Device.isDevice) {
            console.log("Push notifications require a physical device.");
            return null;
        }

        // Android notification channel
        if (Platform.OS === "android") {
            await Notifications.setNotificationChannelAsync("default", {
                name: "AI Interview Assist Updates",
                importance: Notifications.AndroidImportance.MAX,
                vibrationPattern: [0, 250, 250, 250],
                lightColor: "#7167EF",
                sound: "default",
            });
        }

        // Check notification permission
        const { status: existingStatus } =
            await Notifications.getPermissionsAsync();

        let finalStatus = existingStatus;

        if (existingStatus !== "granted") {
            const { status } =
                await Notifications.requestPermissionsAsync();

            finalStatus = status;
        }

        if (finalStatus !== "granted") {
            console.log("Notification permission not granted.");
            return null;
        }

        // Expo Project ID
        const projectId =
            Constants.expoConfig?.extra?.eas?.projectId ||
            Constants.easConfig?.projectId;

        if (!projectId) {
            console.log("Expo Project ID not found.");
            return null;
        }

        // Generate Expo Push Token
        const tokenResponse =
            await Notifications.getExpoPushTokenAsync({
                projectId,
            });

        const expoPushToken = tokenResponse.data;

        console.log("Expo Push Token:", expoPushToken);

        return expoPushToken;

    } catch (error) {
        console.error(
            "Push Notification Registration Error:",
            error
        );

        return null;
    }
};
