import { Platform } from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import * as IntentLauncher from "expo-intent-launcher";

export const downloadAndInstallUpdate = async (
    downloadUrl: string
): Promise<void> => {
    try {
        if (Platform.OS !== "android") {
            throw new Error("App updates are supported only on Android.");
        }

        if (!downloadUrl.startsWith("https://")) {
            throw new Error("Invalid APK download URL.");
        }

        if (!FileSystem.cacheDirectory) {
            throw new Error("App cache directory is unavailable.");
        }

        const directory = `${FileSystem.cacheDirectory}app-updates/`;

        const directoryInfo = await FileSystem.getInfoAsync(directory);

        if (!directoryInfo.exists) {
            await FileSystem.makeDirectoryAsync(directory, {
                intermediates: true,
            });
        }

        const apkUri = `${directory}AI-Interview-Assist-update.apk`;

        const downloadResult = await FileSystem.downloadAsync(
            downloadUrl,
            apkUri
        );

        if (downloadResult.status !== 200) {
            throw new Error(
                `APK download failed. Status: ${downloadResult.status}`
            );
        }

        const apkInfo = await FileSystem.getInfoAsync(apkUri);

        if (!apkInfo.exists || !apkInfo.size || apkInfo.size <= 0) {
            throw new Error("Downloaded APK is invalid or empty.");
        }

        const contentUri = await FileSystem.getContentUriAsync(apkUri);

        await IntentLauncher.startActivityAsync(
            "android.intent.action.INSTALL_PACKAGE",
            {
                data: contentUri,
                flags: 1,
                type: "application/vnd.android.package-archive",
            }
        );

    } catch (error) {
        console.log("App Update Installation Error:", error);
        throw error;
    }
};
