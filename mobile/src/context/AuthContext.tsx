import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useState,
    ReactNode,
} from "react";
import * as SecureStore from "expo-secure-store";
import {
    loginUser,
    logoutUser,
    User,
    LoginData,
} from "../services/authService";
import { Platform } from "react-native";
import Constants from "expo-constants";
import api from "../services/api";
import { registerForPushNotificationsAsync } from "../../services/notificationService";

interface AuthContextType {
    user: User | null;
    isLoading: boolean;
    isAuthenticated: boolean;
    login: (loginData: LoginData) => Promise<any>;
    logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(
    undefined
);

interface AuthProviderProps {
    children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    // RESTORE LOGIN SESSION
    const restoreSession = useCallback(async () => {
        try {
            const token = await SecureStore.getItemAsync("access_token");
            const savedUser = await SecureStore.getItemAsync("user_data");

            if (token && savedUser) {
                const parsedUser = JSON.parse(savedUser) as User;

                setUser(parsedUser);

                // Register push notifications for existing users
                if (
                    parsedUser.role === "user" &&
                    (Platform.OS === "android" || Platform.OS === "ios")
                ) {
                    try {
                        const expoPushToken =
                            await registerForPushNotificationsAsync();

                        if (expoPushToken) {
                            await SecureStore.setItemAsync("expo_push_token", expoPushToken);
                            await api.post("/api/push/register", {
                                expo_push_token: expoPushToken,
                                platform: Platform.OS,
                                app_version:
                                    Constants.expoConfig?.version || "1.0.0",
                            });

                            console.log(
                                "Restored session: Push token registered."
                            );
                        }
                    } catch (pushError) {
                        console.log(
                            "Push registration on app start failed:",
                            pushError
                        );
                    }
                }
            } else {
                setUser(null);
            }
        } catch (error) {
            console.error("Session restore error:", error);
            setUser(null);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        restoreSession();
    }, [restoreSession]);


    // LOGIN
    const login = async (loginData: LoginData) => {
        const response = await loginUser(loginData);

        if (response.success && response.token && response.user) {
            await SecureStore.setItemAsync(
                "user_data",
                JSON.stringify(response.user)
            );

            setUser(response.user);

            // Register push notification for normal users only
            if (
                response.user.role === "user" &&
                (Platform.OS === "android" || Platform.OS === "ios")
            ) {
                const expoPushToken =
                    await registerForPushNotificationsAsync();

                if (expoPushToken) {
                    await SecureStore.setItemAsync(
                        "expo_push_token",
                        expoPushToken
                    );

                    try {
                        await api.post("/api/push/register", {
                            expo_push_token: expoPushToken,
                            platform: Platform.OS,
                            app_version:
                                Constants.expoConfig?.version || "1.0.0",
                        });

                        console.log("Login: Push token registered successfully.");
                    } catch (error) {
                        console.error(
                            "Login: Push token API registration failed:",
                            error
                        );
                    }
                }
            }
        }

        return response;
    };

    // LOGOUT
    const logout = async () => {
        try {
            await logoutUser();
        } finally {
            await SecureStore.deleteItemAsync("user_data");
            await SecureStore.deleteItemAsync("access_token");
            setUser(null);
        }
    };

    const value = useMemo(
        () => ({
            user,
            isLoading,
            isAuthenticated: !!user,
            login,
            logout,
        }),
        [user, isLoading]
    );

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};

// CUSTOM AUTH HOOK
export const useAuth = () => {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error(
            "useAuth must be used inside AuthProvider"
        );
    }

    return context;
};
