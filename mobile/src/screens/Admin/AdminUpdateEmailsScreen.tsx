import React, { useState } from "react";
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Modal,
    Platform,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

import { NativeStackScreenProps } from "@react-navigation/native-stack";

import api from "../../services/api";
import { useTheme } from "../../context/ThemeContext";
import { AdminStackParamList } from "../../navigation/AdminNavigator";

type Props = NativeStackScreenProps<
    AdminStackParamList,
    "AdminUpdateEmails"
>;

type PreviewData = {
    success: boolean;
    version: string;
    subject: string;
    email_body: string;
    total_recipients: number;
};

const AdminUpdateEmailsScreen = ({ navigation }: Props) => {
    const { colors } = useTheme();

    const [version, setVersion] = useState("");
    const [releaseNotes, setReleaseNotes] = useState("");

    const [preview, setPreview] = useState<PreviewData | null>(null);
    const [editedEmailBody, setEditedEmailBody] = useState("");

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [showPreview, setShowPreview] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);

    // GENERATE EMAIL PREVIEW
    const handlePreview = async () => {
        setError("");
        setSuccess("");

        if (!version.trim()) {
            setError("Please enter the mobile app version.");
            return;
        }

        if (!releaseNotes.trim()) {
            setError("Please enter release notes.");
            return;
        }

        setLoading(true);

        try {
            const response = await api.post(
                "/api/admin/send-update-emails",
                {
                    version: version.trim(),
                    release_notes: releaseNotes.trim(),
                    confirm_send: false,
                }
            );

            if (response.data?.success) {
                setPreview(response.data);

                setEditedEmailBody(
                    response.data.email_body || ""
                );

                setShowPreview(true);
            } else {
                setError(
                    response.data?.message ||
                    "Unable to generate email preview."
                );
            }
        } catch (err: any) {
            console.error("Email preview error:", err);

            setError(
                err.response?.data?.message ||
                "Unable to generate preview. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    // SEND UPDATE EMAILS
    const handleSendEmails = async () => {
        if (!preview || preview.version !== version.trim()) {
            setError("Please generate a fresh email preview first.");
            setShowConfirm(false);
            return;
        }

        if (!editedEmailBody.trim()) {
            setError("Email message cannot be empty.");
            setShowConfirm(false);
            return;
        }

        setShowConfirm(false);
        setLoading(true);
        setError("");
        setSuccess("");

        try {
            const response = await api.post(
                "/api/admin/send-update-emails",
                {
                    version: version.trim(),
                    release_notes: releaseNotes.trim(),
                    email_body: editedEmailBody,
                    confirm_send: true,
                }
            );

            if (response.data?.success) {
                setSuccess(
                    `Email campaign completed! Sent: ${response.data.sent_count}, Failed: ${response.data.failed_count}.`
                );

                setShowPreview(false);
                setPreview(null);
                setEditedEmailBody("");
                setVersion("");
                setReleaseNotes("");
            } else {
                setError(
                    response.data?.message ||
                    "Unable to send update emails."
                );
            }
        } catch (err: any) {
            console.error("Email sending error:", err);

            setError(
                err.response?.data?.message ||
                "Unable to send update emails. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    // FORM CHANGE
    const handleVersionChange = (value: string) => {
        setVersion(value);
        setPreview(null);
        setShowPreview(false);
        setEditedEmailBody("");
        setError("");
        setSuccess("");
    };

    const handleReleaseNotesChange = (value: string) => {
        setReleaseNotes(value);
        setPreview(null);
        setShowPreview(false);
        setEditedEmailBody("");
        setError("");
        setSuccess("");
    };

    const isDark = colors.background === "#111827";

    return (
        <SafeAreaView
            style={[
                styles.container,
                { backgroundColor: colors.background },
            ]}
        >
            <KeyboardAvoidingView
                style={styles.keyboardContainer}
                behavior={Platform.OS === "ios" ? "padding" : undefined}
            >
                <ScrollView
                    contentContainerStyle={styles.scrollContent}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >

                    {/* HEADER */}
                    <View style={styles.header}>
                        <View style={styles.headerText}>
                            <Text
                                style={[
                                    styles.eyebrow,
                                    { color: colors.primary },
                                ]}
                            >
                                ADMINISTRATION
                            </Text>

                            <Text
                                style={[
                                    styles.title,
                                    { color: colors.text },
                                ]}
                            >
                                Mobile App Update Emails
                            </Text>

                            <Text
                                style={[
                                    styles.subtitle,
                                    { color: colors.muted },
                                ]}
                            >
                                Manage and send mobile app release announcements.
                            </Text>
                        </View>

                        <TouchableOpacity
                            style={[
                                styles.backButton,
                                {
                                    borderColor: colors.primary,
                                    backgroundColor: colors.card,
                                },
                            ]}
                            onPress={() => navigation.goBack()}
                        >
                            <Text style={{ color: colors.primary, fontWeight: "700" }}>
                                ← Back to Dashboard
                            </Text>
                        </TouchableOpacity>
                    </View>

                    {/* ERROR */}
                    {error ? (
                        <View
                            style={[
                                styles.alert,
                                {
                                    backgroundColor: isDark
                                        ? "#452727"
                                        : "#FEE2E2",
                                    borderColor: colors.danger,
                                },
                            ]}
                        >
                            <Text
                                style={[
                                    styles.alertText,
                                    { color: colors.danger },
                                ]}
                            >
                                ⚠️ {error}
                            </Text>
                        </View>
                    ) : null}

                    {/* SUCCESS */}
                    {success ? (
                        <View
                            style={[
                                styles.alert,
                                {
                                    backgroundColor: isDark
                                        ? "#173D30"
                                        : "#DCFCE7",
                                    borderColor: "#16A34A",
                                },
                            ]}
                        >
                            <Text
                                style={[
                                    styles.alertText,
                                    { color: isDark ? "#86EFAC" : "#166534" },
                                ]}
                            >
                                ✅ {success}
                            </Text>
                        </View>
                    ) : null}

                    {/* RELEASE INFORMATION */}
                    <View
                        style={[
                            styles.card,
                            {
                                backgroundColor: colors.card,
                                borderColor: colors.border,
                            },
                        ]}
                    >
                        <View style={styles.cardHeading}>
                            <Text style={styles.cardIcon}>🚀</Text>

                            <View style={{ flex: 1 }}>
                                <Text
                                    style={[
                                        styles.stepLabel,
                                        { color: colors.primary },
                                    ]}
                                >
                                    STEP 01
                                </Text>

                                <Text
                                    style={[
                                        styles.cardTitle,
                                        { color: colors.text },
                                    ]}
                                >
                                    Release Information
                                </Text>

                                <Text
                                    style={[
                                        styles.cardSubtitle,
                                        { color: colors.muted },
                                    ]}
                                >
                                    Add your latest mobile app release details.
                                </Text>
                            </View>
                        </View>

                        {/* VERSION */}
                        <Text
                            style={[
                                styles.label,
                                { color: colors.text },
                            ]}
                        >
                            Mobile App Version *
                        </Text>

                        <TextInput
                            style={[
                                styles.input,
                                {
                                    backgroundColor: colors.input,
                                    borderColor: colors.border,
                                    color: colors.text,
                                },
                            ]}
                            placeholder="Example: 1.0.2"
                            placeholderTextColor={colors.muted}
                            value={version}
                            onChangeText={handleVersionChange}
                            editable={!loading}
                            maxLength={30}
                            autoCapitalize="none"
                        />

                        <Text
                            style={[
                                styles.helper,
                                { color: colors.muted },
                            ]}
                        >
                            Enter the exact version from your update configuration.
                        </Text>

                        {/* RELEASE NOTES */}
                        <Text
                            style={[
                                styles.label,
                                { color: colors.text },
                            ]}
                        >
                            Release Notes *
                        </Text>

                        <TextInput
                            style={[
                                styles.input,
                                styles.releaseInput,
                                {
                                    backgroundColor: colors.input,
                                    borderColor: colors.border,
                                    color: colors.text,
                                },
                            ]}
                            placeholder={"Example:\n\n• Improved app performance\n• Fixed login issues\n• Updated notification system"}
                            placeholderTextColor={colors.muted}
                            value={releaseNotes}
                            onChangeText={handleReleaseNotesChange}
                            editable={!loading}
                            multiline
                            textAlignVertical="top"
                            maxLength={3000}
                        />

                        <Text
                            style={[
                                styles.characterCount,
                                { color: colors.muted },
                            ]}
                        >
                            {releaseNotes.length}/3000 characters
                        </Text>

                        {/* PREVIEW BUTTON */}
                        <TouchableOpacity
                            style={[
                                styles.primaryButton,
                                { backgroundColor: colors.primary },
                                loading && styles.disabledButton,
                            ]}
                            onPress={handlePreview}
                            disabled={loading}
                        >
                            {loading ? (
                                <ActivityIndicator color="#FFFFFF" />
                            ) : (
                                <Text style={styles.primaryButtonText}>
                                    ✉ Preview Email
                                </Text>
                            )}
                        </TouchableOpacity>
                    </View>

                    {/* INFORMATION CARD */}
                    <View
                        style={[
                            styles.infoCard,
                            {
                                backgroundColor: colors.card,
                                borderColor: colors.border,
                            },
                        ]}
                    >
                        <Text style={styles.infoIcon}>💡</Text>

                        <Text
                            style={[
                                styles.infoTitle,
                                { color: colors.text },
                            ]}
                        >
                            Before You Send
                        </Text>

                        <Text
                            style={[
                                styles.infoDescription,
                                { color: colors.muted },
                            ]}
                        >
                            Follow these steps to announce your mobile app release safely.
                        </Text>

                        {[
                            "Enter the correct app version.",
                            "Add clear release notes.",
                            "Preview and edit the email.",
                            "Confirm before sending.",
                        ].map((item, index) => (
                            <View
                                key={index}
                                style={styles.tipRow}
                            >
                                <Text
                                    style={[
                                        styles.tipNumber,
                                        { color: colors.primary },
                                    ]}
                                >
                                    0{index + 1}
                                </Text>

                                <Text
                                    style={[
                                        styles.tipText,
                                        { color: colors.text },
                                    ]}
                                >
                                    {item}
                                </Text>
                            </View>
                        ))}

                        <View
                            style={[
                                styles.warningBox,
                                {
                                    backgroundColor: isDark
                                        ? "#493A20"
                                        : "#FFF7E6",
                                },
                            ]}
                        >
                            <Text style={styles.warningText}>
                                ⚠️ The same version campaign cannot be sent again once claimed.
                            </Text>
                        </View>
                    </View>

                </ScrollView>

                {/* EMAIL PREVIEW MODAL */}
                <Modal
                    visible={showPreview}
                    transparent
                    animationType="fade"
                    onRequestClose={() => setShowPreview(false)}
                >
                    <View style={styles.overlay}>
                        <KeyboardAvoidingView
                            behavior={Platform.OS === "ios" ? "padding" : undefined}
                            style={styles.modalKeyboard}
                        >
                            <View
                                style={[
                                    styles.modal,
                                    {
                                        backgroundColor: colors.card,
                                        borderColor: colors.border,
                                    },
                                ]}
                            >
                                <View style={styles.modalHeader}>
                                    <View style={{ flex: 1 }}>
                                        <Text
                                            style={[
                                                styles.modalEyebrow,
                                                { color: colors.primary },
                                            ]}
                                        >
                                            EMAIL PREVIEW
                                        </Text>

                                        <Text
                                            style={[
                                                styles.modalTitle,
                                                { color: colors.text },
                                            ]}
                                        >
                                            Announcement Details
                                        </Text>
                                    </View>

                                    <TouchableOpacity
                                        style={[
                                            styles.closeButton,
                                            {
                                                borderColor: colors.primary,
                                                backgroundColor: colors.input,
                                            },
                                        ]}
                                        onPress={() => setShowPreview(false)}
                                    >
                                        <Text
                                            style={[
                                                styles.closeText,
                                                { color: colors.text },
                                            ]}
                                        >
                                            ×
                                        </Text>
                                    </TouchableOpacity>
                                </View>

                                <ScrollView
                                    style={styles.modalScroll}
                                    keyboardShouldPersistTaps="handled"
                                    showsVerticalScrollIndicator={true}
                                >
                                    {/* SUBJECT */}

                                    <Text
                                        style={[
                                            styles.label,
                                            { color: colors.text },
                                        ]}
                                    >
                                        Email Subject
                                    </Text>

                                    <View
                                        style={[
                                            styles.subjectBox,
                                            {
                                                backgroundColor: colors.input,
                                                borderColor: colors.border,
                                            },
                                        ]}
                                    >
                                        <Text
                                            style={[
                                                styles.subjectText,
                                                { color: colors.text },
                                            ]}
                                        >
                                            {preview?.subject}
                                        </Text>
                                    </View>

                                    {/* VERSION */}

                                    <View style={styles.previewInfoRow}>
                                        <Text style={{ color: colors.muted }}>
                                            App Version
                                        </Text>

                                        <Text
                                            style={[
                                                styles.previewInfoValue,
                                                { color: colors.text },
                                            ]}
                                        >
                                            {preview?.version}
                                        </Text>
                                    </View>

                                    {/* RECIPIENTS */}

                                    <View style={styles.previewInfoRow}>
                                        <Text style={{ color: colors.muted }}>
                                            Eligible Recipients
                                        </Text>

                                        <Text
                                            style={[
                                                styles.previewInfoValue,
                                                { color: colors.primary },
                                            ]}
                                        >
                                            {preview?.total_recipients} Users
                                        </Text>
                                    </View>

                                    {/* EDITABLE EMAIL MESSAGE */}

                                    <Text
                                        style={[
                                            styles.label,
                                            { color: colors.text },
                                        ]}
                                    >
                                        Email Message
                                    </Text>

                                    <TextInput
                                        style={[
                                            styles.emailEditor,
                                            {
                                                backgroundColor: colors.input,
                                                borderColor: colors.primary,
                                                color: colors.text,
                                            },
                                        ]}
                                        value={editedEmailBody}
                                        onChangeText={setEditedEmailBody}
                                        multiline
                                        textAlignVertical="top"
                                        placeholder="Enter email message..."
                                        placeholderTextColor={colors.muted}
                                        editable={!loading}
                                    />

                                    <Text
                                        style={[
                                            styles.editorHint,
                                            { color: colors.muted },
                                        ]}
                                    >
                                        You can edit the email message before sending.
                                    </Text>
                                </ScrollView>

                                {/* PREVIEW ACTIONS */}

                                <View style={styles.modalFooter}>
                                    <TouchableOpacity
                                        style={[
                                            styles.modalCloseAction,
                                            {
                                                borderColor: colors.primary,
                                                backgroundColor: colors.input,
                                            },
                                        ]}
                                        onPress={() => setShowPreview(false)}
                                    >
                                        <Text
                                            style={[
                                                styles.modalCloseActionText,
                                                { color: colors.text },
                                            ]}
                                        >
                                            Close
                                        </Text>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        style={[
                                            styles.modalSendAction,
                                            { backgroundColor: colors.primary },
                                            loading && styles.disabledButton,
                                        ]}
                                        onPress={() => {
                                            if (!editedEmailBody.trim()) {
                                                setError("Email message cannot be empty.");
                                                return;
                                            }

                                            setError("");
                                            setShowConfirm(true);
                                        }}
                                        disabled={
                                            loading ||
                                            !preview ||
                                            preview.version !== version.trim()
                                        }
                                    >
                                        <Text style={styles.primaryButtonText}>
                                            📧 Send Emails
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        </KeyboardAvoidingView>
                    </View>
                </Modal>

                {/* CONFIRMATION MODAL */}
                <Modal
                    visible={showConfirm}
                    transparent
                    animationType="fade"
                    onRequestClose={() => setShowConfirm(false)}
                >
                    <View style={styles.overlay}>
                        <View
                            style={[
                                styles.confirmModal,
                                {
                                    backgroundColor: colors.card,
                                    borderColor: colors.border,
                                },
                            ]}
                        >
                            <Text style={styles.confirmIcon}>📧</Text>

                            <Text
                                style={[
                                    styles.confirmEyebrow,
                                    { color: colors.primary },
                                ]}
                            >
                                FINAL CONFIRMATION
                            </Text>

                            <Text
                                style={[
                                    styles.confirmTitle,
                                    { color: colors.text },
                                ]}
                            >
                                Send Update Emails?
                            </Text>

                            <Text
                                style={[
                                    styles.confirmDescription,
                                    { color: colors.muted },
                                ]}
                            >
                                You are about to send the mobile app update announcement to all eligible registered users.
                            </Text>

                            <View
                                style={[
                                    styles.confirmDetails,
                                    { backgroundColor: colors.input },
                                ]}
                            >
                                <View style={styles.previewInfoRow}>
                                    <Text style={{ color: colors.muted }}>
                                        App Version
                                    </Text>

                                    <Text
                                        style={[
                                            styles.previewInfoValue,
                                            { color: colors.text },
                                        ]}
                                    >
                                        {preview?.version}
                                    </Text>
                                </View>

                                <View style={styles.previewInfoRow}>
                                    <Text style={{ color: colors.muted }}>
                                        Recipients
                                    </Text>

                                    <Text
                                        style={[
                                            styles.previewInfoValue,
                                            { color: colors.text },
                                        ]}
                                    >
                                        {preview?.total_recipients} Users
                                    </Text>
                                </View>
                            </View>

                            <Text
                                style={[
                                    styles.confirmWarning,
                                    { color: colors.danger },
                                ]}
                            >
                                ⚠️ This action cannot be undone. The same version campaign cannot be sent again.
                            </Text>

                            <View style={styles.confirmActions}>
                                <TouchableOpacity
                                    style={[
                                        styles.modalCloseAction,
                                        {
                                            borderColor: colors.primary,
                                            backgroundColor: colors.input,
                                        },
                                    ]}
                                    onPress={() => setShowConfirm(false)}
                                    disabled={loading}
                                >
                                    <Text
                                        style={[
                                            styles.modalCloseActionText,
                                            { color: colors.text },
                                        ]}
                                    >
                                        Cancel
                                    </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={[
                                        styles.modalSendAction,
                                        { backgroundColor: colors.primary },
                                        loading && styles.disabledButton,
                                    ]}
                                    onPress={handleSendEmails}
                                    disabled={loading}
                                >
                                    {loading ? (
                                        <ActivityIndicator color="#FFFFFF" />
                                    ) : (
                                        <Text style={styles.primaryButtonText}>
                                            Yes, Send
                                        </Text>
                                    )}
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </Modal>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        marginTop: 10,
        flex: 1,
    },

    keyboardContainer: {
        flex: 1,
    },

    scrollContent: {
        padding: 18,
        paddingBottom: 35,
    },

    header: {
        marginBottom: 22,
    },

    headerText: {
        marginBottom: 15,
    },

    eyebrow: {
        fontSize: 11,
        fontWeight: "800",
        letterSpacing: 1.5,
        marginBottom: 7,
    },

    title: {
        fontSize: 24,
        fontWeight: "800",
        marginBottom: 7,
    },

    subtitle: {
        fontSize: 13,
        lineHeight: 20,
    },

    backButton: {
        alignSelf: "flex-start",
        paddingHorizontal: 92,
        paddingVertical: 10,
        borderRadius: 10,
        borderWidth: 1,
    },

    alert: {
        padding: 13,
        borderRadius: 11,
        borderWidth: 1,
        marginBottom: 16,
    },

    alertText: {
        fontSize: 13,
        lineHeight: 20,
        fontWeight: "600",
    },

    card: {
        padding: 19,
        borderRadius: 17,
        borderWidth: 1,
        marginBottom: 20,
    },

    cardHeading: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 25,
    },

    cardIcon: {
        fontSize: 29,
        marginRight: 13,
    },

    stepLabel: {
        fontSize: 10,
        fontWeight: "800",
        letterSpacing: 1.3,
        marginBottom: 5,
    },

    cardTitle: {
        fontSize: 19,
        fontWeight: "800",
    },

    cardSubtitle: {
        fontSize: 12,
        marginTop: 5,
        lineHeight: 18,
    },

    label: {
        fontSize: 13,
        fontWeight: "700",
        marginBottom: 9,
        marginTop: 2,
    },

    input: {
        minHeight: 49,
        borderRadius: 10,
        borderWidth: 1,
        paddingHorizontal: 13,
        paddingVertical: 12,
        fontSize: 14,
    },

    releaseInput: {
        minHeight: 150,
        paddingTop: 13,
    },

    helper: {
        fontSize: 11,
        marginTop: 7,
        lineHeight: 17,
    },

    characterCount: {
        fontSize: 11,
        textAlign: "right",
        marginTop: 7,
    },

    primaryButton: {
        minHeight: 49,
        borderRadius: 11,
        alignItems: "center",
        justifyContent: "center",
        marginTop: 23,
        paddingHorizontal: 16,
    },

    primaryButtonText: {
        color: "#FFFFFF",
        fontSize: 14,
        fontWeight: "800",
    },

    disabledButton: {
        opacity: 0.6,
    },

    infoCard: {
        padding: 20,
        borderRadius: 17,
        borderWidth: 1,
    },

    infoIcon: {
        fontSize: 28,
        marginBottom: 10,
    },

    infoTitle: {
        fontSize: 18,
        fontWeight: "800",
        marginBottom: 8,
    },

    infoDescription: {
        fontSize: 13,
        lineHeight: 20,
        marginBottom: 18,
    },

    tipRow: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 15,
    },

    tipNumber: {
        width: 35,
        fontSize: 13,
        fontWeight: "800",
    },

    tipText: {
        flex: 1,
        fontSize: 13,
    },

    warningBox: {
        padding: 13,
        borderRadius: 10,
        marginTop: 8,
    },

    warningText: {
        fontSize: 12,
        lineHeight: 19,
        color: "#D97706",
        fontWeight: "600",
    },

    // PREVIEW MODAL

    overlay: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.68)",
        justifyContent: "center",
        alignItems: "center",
        padding: 15,
    },

    modalKeyboard: {
        width: "100%",
        maxHeight: "92%",
        justifyContent: "center",
    },

    modal: {
        width: "100%",
        maxHeight: "100%",
        borderRadius: 19,
        borderWidth: 1,
        overflow: "hidden",
    },

    modalHeader: {
        flexDirection: "row",
        alignItems: "center",
        padding: 18,
        borderBottomWidth: 1,
        borderBottomColor: "#80808030",
    },

    modalEyebrow: {
        fontSize: 10,
        fontWeight: "800",
        letterSpacing: 1.5,
    },

    modalTitle: {
        fontSize: 19,
        fontWeight: "800",
        marginTop: 5,
    },

    closeButton: {
        width: 38,
        height: 38,
        borderRadius: 10,
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
        marginLeft: 10,
    },

    closeText: {
        fontSize: 27,
        lineHeight: 30,
    },

    modalScroll: {
        paddingHorizontal: 18,
    },

    subjectBox: {
        padding: 13,
        borderRadius: 10,
        borderWidth: 1,
        marginBottom: 15,
    },

    subjectText: {
        fontSize: 14,
        lineHeight: 21,
        fontWeight: "600",
    },

    previewInfoRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingVertical: 13,
        borderBottomWidth: 1,
        borderBottomColor: "#80808025",
        gap: 10,
    },

    previewInfoValue: {
        fontSize: 13,
        fontWeight: "800",
    },

    emailEditor: {
        minHeight: 220,
        maxHeight: 350,
        borderWidth: 1,
        borderRadius: 11,
        padding: 14,
        fontSize: 13,
        lineHeight: 21,
        marginBottom: 8,
    },

    editorHint: {
        fontSize: 11,
        marginBottom: 17,
    },

    modalFooter: {
        flexDirection: "row",
        justifyContent: "center",
        gap: 12,
        padding: 16,
        borderTopWidth: 1,
        borderTopColor: "#80808030",
    },

    modalCloseAction: {
        flex: 1,
        minHeight: 45,
        borderWidth: 1,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 10,
    },

    modalCloseActionText: {
        fontSize: 13,
        fontWeight: "700",
    },

    modalSendAction: {
        flex: 1,
        minHeight: 45,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: 10,
    },

    // CONFIRMATION MODAL

    confirmModal: {
        width: "100%",
        padding: 21,
        borderRadius: 19,
        borderWidth: 1,
    },

    confirmIcon: {
        fontSize: 35,
        textAlign: "center",
        marginBottom: 13,
    },

    confirmEyebrow: {
        textAlign: "center",
        fontSize: 10,
        fontWeight: "800",
        letterSpacing: 1.5,
    },

    confirmTitle: {
        fontSize: 21,
        fontWeight: "800",
        textAlign: "center",
        marginTop: 9,
    },

    confirmDescription: {
        fontSize: 13,
        lineHeight: 21,
        textAlign: "center",
        marginTop: 10,
    },

    confirmDetails: {
        borderRadius: 11,
        paddingHorizontal: 13,
        marginTop: 18,
    },

    confirmWarning: {
        fontSize: 12,
        lineHeight: 19,
        marginTop: 15,
    },

    confirmActions: {
        flexDirection: "row",
        gap: 10,
        marginTop: 20,
    },
});

export default AdminUpdateEmailsScreen;
