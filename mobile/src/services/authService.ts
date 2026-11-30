import api from "./api";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import Constants from "expo-constants";
import { registerForPushNotificationsAsync } from "../../services/notificationService";

// ==========================================
// TYPES
// ==========================================

export interface RegisterData {
    name: string;
    email: string;
    password: string;
    role?: "user" | "admin";
}

export interface LoginData {
    email: string;
    password: string;
}

export interface User {
    user_id: string;
    name: string;
    email: string;
    role: "user" | "admin";
    skills?: string[];
    target_role?: string;
    experience_level?: string;
}

interface LoginResponse {
    success: boolean;
    message: string;
    token: string;
    user: User;
}

// ==========================================
// REGISTER
// ==========================================

export const registerUser = async (userData: RegisterData) => {
    const response = await api.post("/api/register", userData);
    return response.data;
};

// ==========================================
// LOGIN
// ==========================================


export const loginUser = async (loginData: LoginData) => {
    const response = await api.post<LoginResponse>(
        "/api/login",
        loginData
    );

    const data = response.data;

    if (data.success && data.token) {
        // Save JWT token first
        await SecureStore.setItemAsync(
            "access_token",
            data.token
        );

        // Register push notifications for normal users only
        if (
            data.user?.role === "user" &&
            (Platform.OS === "android" || Platform.OS === "ios")
        ) {
            try {
                console.log("Starting push notification registration...");

                const expoPushToken =
                    await registerForPushNotificationsAsync();

                if (expoPushToken) {
                    console.log("Expo Push Token generated:", expoPushToken);

                    await SecureStore.setItemAsync(
                        "expo_push_token",
                        expoPushToken
                    );

                    const pushResponse = await api.post(
                        "/api/push/register",
                        {
                            expo_push_token: expoPushToken,
                            platform: Platform.OS,
                            app_version: Constants.expoConfig?.version || "1.0.0",
                        }
                    );

                    console.log(
                        "Push registration API response:",
                        pushResponse.data
                    );
                } else {
                    console.log("Expo Push Token was not generated.");
                }
            } catch (pushError) {
                console.error(
                    "Push notification registration failed:",
                    pushError
                );
            }
        }
    }

    return data;
};


// ==========================================
// LOGOUT
// ==========================================

export const logoutUser = async () => {
    try {
        const expoPushToken =
            await SecureStore.getItemAsync("expo_push_token");

        // Deactivate push token before logout
        if (expoPushToken) {
            try {
                await api.post("/api/push/unregister", {
                    expo_push_token: expoPushToken,
                });
            } catch (pushError) {
                console.log(
                    "Push token deactivation failed:",
                    pushError
                );
            }
        }

        const response = await api.post("/api/logout");
        return response.data;
    } finally {
        await SecureStore.deleteItemAsync("expo_push_token");
        await SecureStore.deleteItemAsync("access_token");
    }
};

// ==========================================
// FORGOT PASSWORD
// ==========================================

export const forgotPassword = async (email: string) => {
    const response = await api.post("/api/forgot-password", {
        email,
    });

    return response.data;
};

// ==========================================
// VERIFY OTP
// ==========================================

export const verifyOTP = async (
    email: string,
    otp: string
) => {
    const response = await api.post("/api/verify-otp", {
        email,
        otp,
    });

    return response.data;
};

// ==========================================
// RESET PASSWORD
// ==========================================

export const resetPassword = async (
    email: string,
    resetToken: string,
    newPassword: string
) => {
    const response = await api.post("/api/reset-password", {
        email,
        reset_token: resetToken,
        new_password: newPassword,
    });

    return response.data;
};

// ==========================================
// CHANGE PASSWORD
// ==========================================

export const changePassword = async (passwordData: {
    current_password: string;
    new_password: string;
    confirm_password: string;
}) => {
    const response = await api.put(
        "/api/change-password",
        passwordData
    );

    return response.data;
};

// ==========================================
// DELETE ACCOUNT
// ==========================================

export const deleteAccount = async (
    currentPassword: string
) => {
    const response = await api.delete("/api/delete-account", {
        data: {
            current_password: currentPassword,
        },
    });

    return response.data;
};

// ==========================================
// GET PROFILE
// ==========================================

export const getProfile = async () => {
    const response = await api.get("/api/profile");
    return response.data;
};

// ==========================================
// UPDATE PROFILE
// ==========================================

export interface ProfileUpdateData {
    name: string;
    target_role: string;
    experience_level: string;
    skills: string[];
}

export const updateProfile = async (
    profileData: ProfileUpdateData
) => {
    const response = await api.put(
        "/api/profile",
        profileData
    );

    return response.data;
};