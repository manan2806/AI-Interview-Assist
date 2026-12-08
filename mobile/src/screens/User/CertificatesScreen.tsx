import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Modal,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useTheme } from "../../context/ThemeContext";
import {
    getMyCertificates,
    issueCertificate,
    downloadCertificate,
} from "../../services/certificateService";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system/legacy";

interface Certificate {
    interview_id: string;
    certificate_id?: string | null;
    candidate_name?: string;
    job_role?: string;
    experience_level?: string;
    interview_type?: string;
    score?: number;
    performance_level?: string;
    status?: string;
    issued_at?: string | null;
    revoked_at?: string | null;
}

const REQUIRED_SCORE = 70;

const CertificatesScreen = () => {
    const navigation = useNavigation<any>();
    const { theme, colors } = useTheme();
    const isDark = theme === "Dark";
    const styles = createStyles(colors, isDark);

    const [certificates, setCertificates] = useState<Certificate[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");
    const [issuingId, setIssuingId] = useState<string | null>(null);
    const [downloadingId, setDownloadingId] = useState<string | null>(null);

    // ADVANCED FILTER STATES
    const [filterVisible, setFilterVisible] = useState(false);

    const [searchText, setSearchText] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");
    const [typeFilter, setTypeFilter] = useState("All");

    const [minScore, setMinScore] = useState("");
    const [maxScore, setMaxScore] = useState("");

    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");

    const [sortBy, setSortBy] = useState("Newest");

    // APPLIED FILTERS
    const [appliedFilters, setAppliedFilters] = useState({
        searchText: "",
        statusFilter: "All",
        typeFilter: "All",
        minScore: "",
        maxScore: "",
        fromDate: "",
        toDate: "",
        sortBy: "Newest",
    });

    const loadCertificates = useCallback(async (refresh = false) => {
        try {
            if (refresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError("");

            const data: any = await getMyCertificates();

            if (!data?.success) {
                setCertificates([]);
                setError(
                    data?.message || "Unable to load your certificates."
                );
                return;
            }

            setCertificates(
                Array.isArray(data.certificates) ? data.certificates : []
            );
        } catch (err: any) {
            setCertificates([]);
            setError(
                err?.response?.data?.message ||
                err?.message ||
                "Unable to load certificates. Please try again."
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        loadCertificates();
    }, [loadCertificates]);

    const filteredCertificates = useMemo(() => {
        const filtered = certificates.filter((item) => {
            // SEARCH FILTER
            const search = appliedFilters.searchText.trim().toLowerCase();

            const matchesSearch =
                !search ||
                String(item.job_role || "").toLowerCase().includes(search) ||
                String(item.interview_id || "").toLowerCase().includes(search) ||
                String(item.certificate_id || "").toLowerCase().includes(search);

            // STATUS FILTER
            const isIssued =
                item.status === "issued" && Boolean(item.certificate_id);

            const score = Number(item.score || 0);

            const matchesStatus =
                appliedFilters.statusFilter === "All" ||
                (appliedFilters.statusFilter === "Issued" && isIssued) ||
                (appliedFilters.statusFilter === "Eligible" &&
                    !isIssued && score >= REQUIRED_SCORE) ||
                (appliedFilters.statusFilter === "Not Eligible" &&
                    !isIssued && score < REQUIRED_SCORE);

            // INTERVIEW TYPE FILTER
            const matchesType =
                appliedFilters.typeFilter === "All" ||
                String(item.interview_type || "")
                    .toLowerCase()
                    .includes(appliedFilters.typeFilter.toLowerCase());

            // SCORE FILTER
            const matchesMinScore =
                appliedFilters.minScore === "" ||
                score >= Number(appliedFilters.minScore);

            const matchesMaxScore =
                appliedFilters.maxScore === "" ||
                score <= Number(appliedFilters.maxScore);

            // DATE FILTER
            const issueDate = item.issued_at
                ? new Date(item.issued_at).toISOString().slice(0, 10)
                : "";

            const matchesFromDate =
                appliedFilters.fromDate === "" ||
                (issueDate !== "" && issueDate >= appliedFilters.fromDate);

            const matchesToDate =
                appliedFilters.toDate === "" ||
                (issueDate !== "" && issueDate <= appliedFilters.toDate);

            return (
                matchesSearch &&
                matchesStatus &&
                matchesType &&
                matchesMinScore &&
                matchesMaxScore &&
                matchesFromDate &&
                matchesToDate
            );
        });

        // SORTING
        return [...filtered].sort((a, b) => {
            const dateA = a.issued_at
                ? new Date(a.issued_at).getTime()
                : 0;

            const dateB = b.issued_at
                ? new Date(b.issued_at).getTime()
                : 0;

            switch (appliedFilters.sortBy) {
                case "Oldest":
                    return dateA - dateB;

                case "Highest Score":
                    return Number(b.score || 0) - Number(a.score || 0);

                case "Lowest Score":
                    return Number(a.score || 0) - Number(b.score || 0);

                case "Newest":
                default:
                    return dateB - dateA;
            }
        });
    }, [certificates, appliedFilters]);

    const issuedCertificates = useMemo(
        () =>
            filteredCertificates.filter(
                (item) =>
                    item.status === "issued" &&
                    Boolean(item.certificate_id)
            ),
        [filteredCertificates]
    );

    const eligibleCertificates = filteredCertificates.filter(
        (item) =>
            item.status !== "issued" &&
            item.status !== "revoked" &&
            Number(item.score || 0) >= REQUIRED_SCORE
    );

    const notEligibleCertificates = filteredCertificates.filter(
        (item) =>
            item.status !== "issued" &&
            item.status !== "revoked" &&
            Number(item.score || 0) < REQUIRED_SCORE
    );

    const revokedCertificates = filteredCertificates.filter(
        (item) => item.status === "revoked"
    );

    const formatDate = (date?: string | null) => {
        if (!date) return "-";

        const parsed = new Date(date);

        if (Number.isNaN(parsed.getTime())) return "-";

        return parsed.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
    };

    const activeFilterCount = [
        appliedFilters.searchText,
        appliedFilters.statusFilter !== "All",
        appliedFilters.typeFilter !== "All",
        appliedFilters.minScore !== "",
        appliedFilters.maxScore !== "",
        appliedFilters.fromDate !== "",
        appliedFilters.toDate !== "",
    ].filter(Boolean).length;

    const handleIssueCertificate = (item: Certificate) => {
        if (Number(item.score || 0) < REQUIRED_SCORE) {
            Alert.alert(
                "Not Eligible",
                `You need at least ${REQUIRED_SCORE}% to receive a certificate.`
            );
            return;
        }

        Alert.alert(
            "Issue Certificate",
            `Are you sure you want to generate your certificate for ${item.job_role || "this interview"}?`,
            [
                {
                    text: "Cancel",
                    style: "cancel",
                },
                {
                    text: "Generate",
                    onPress: async () => {
                        try {
                            setIssuingId(item.interview_id);

                            const response: any = await issueCertificate(
                                item.interview_id
                            );

                            if (response?.success) {
                                Alert.alert(
                                    "Certificate Generated!",
                                    `Your certificate ${response.certificate?.certificate_id || ""} has been issued successfully.`
                                );

                                await loadCertificates(true);
                            } else {
                                Alert.alert(
                                    "Unable to Generate",
                                    response?.message ||
                                    "Certificate generation failed."
                                );
                            }
                        } catch (err: any) {
                            Alert.alert(
                                "Generation Failed",
                                err?.response?.data?.message ||
                                err?.message ||
                                "Something went wrong. Please try again."
                            );
                        } finally {
                            setIssuingId(null);
                        }
                    },
                },
            ]
        );
    };

    // DOWNLOAD AND SHARE CERTIFICATE PDF
    const handleDownloadCertificate = async (certificateId: string) => {
        try {
            setDownloadingId(certificateId);

            const responseData: any = await downloadCertificate(certificateId);

            const bytes =
                responseData instanceof Uint8Array
                    ? responseData
                    : new Uint8Array(responseData);

            const base64Data = uint8ArrayToBase64(bytes);

            const fileUri =
                `${FileSystem.cacheDirectory}${certificateId}.pdf`;

            await FileSystem.writeAsStringAsync(fileUri, base64Data, {
                encoding: FileSystem.EncodingType.Base64,
            });

            const permissions =
                await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();

            if (!permissions.granted) {
                Alert.alert("Permission Required", "Please select the Downloads folder to save your certificate.");
                return;
            }

            const savedFile =
                await FileSystem.StorageAccessFramework.createFileAsync(
                    permissions.directoryUri,
                    `${certificateId}.pdf`,
                    "application/pdf"
                );

            const base64 = await FileSystem.readAsStringAsync(fileUri, {
                encoding: FileSystem.EncodingType.Base64,
            });

            await FileSystem.writeAsStringAsync(savedFile, base64, {
                encoding: FileSystem.EncodingType.Base64,
            });

            Alert.alert("Download Successful", "Your certificate has been saved successfully.");

        } catch (error: any) {
            console.error("Certificate Download Error:", error);

            Alert.alert(
                "Download Failed",
                error?.message || "Unable to save certificate. Please try again."
            );
        } finally {
            setDownloadingId(null);
        }
    };

    // SHARE PDF
    const handleShareCertificate = async (certificateId: string) => {
        try {
            setDownloadingId(certificateId);

            const responseData: any = await downloadCertificate(certificateId);

            const bytes =
                responseData instanceof Uint8Array
                    ? responseData
                    : new Uint8Array(responseData);

            const file = new File(
                Paths.cache,
                `${certificateId}.pdf`
            );

            if (file.exists) {
                file.delete();
            }

            file.create();
            await file.write(bytes);

            const canShare = await Sharing.isAvailableAsync();

            if (!canShare) {
                Alert.alert("Sharing Unavailable", "Sharing is not available on this device.");
                return;
            }

            await Sharing.shareAsync(file.uri, {
                mimeType: "application/pdf",
                dialogTitle: "Share Your Certificate",
            });

        } catch (error: any) {
            console.error("Certificate Share Error:", error);

            Alert.alert(
                "Share Failed",
                error?.message || "Unable to share certificate. Please try again."
            );
        } finally {
            setDownloadingId(null);
        }
    };

    if (loading) {
        return (
            <View style={styles.centerContainer}>
                <ActivityIndicator size="large" color="#6C63FF" />
                <Text style={styles.loadingText}>
                    Loading Your Certificates...
                </Text>
            </View>
        );
    }

    if (error) {
        return (
            <View style={styles.centerContainer}>
                <Text style={styles.largeIcon}>⚠️</Text>
                <Text style={styles.emptyTitle}>
                    Unable to Load Certificates
                </Text>
                <Text style={styles.emptyDescription}>{error}</Text>

                <TouchableOpacity
                    style={styles.primaryButton}
                    onPress={() => loadCertificates()}
                >
                    <Text style={styles.primaryButtonText}>
                        Try Again
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.secondaryButton}
                    onPress={() => navigation.navigate("UserDashboard")}
                >
                    <Text style={styles.secondaryButtonText}>
                        Dashboard
                    </Text>
                </TouchableOpacity>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <ScrollView
                contentContainerStyle={styles.content}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => loadCertificates(true)}
                        tintColor="#6C63FF"
                        colors={["#6C63FF"]}
                    />
                }
            >
                {/* CERTIFICATE HEADER */}
                <View style={styles.header}>
                    <Text style={styles.headerLabel}>
                        YOUR ACHIEVEMENTS
                    </Text>

                    <Text style={styles.headerTitle}>
                        My Certificates 🏆
                    </Text>

                    <Text style={styles.headerDescription}>
                        Turn your interview performance into a verified
                        achievement.
                    </Text>

                    <View style={styles.requirementBox}>
                        <Text style={styles.requirementIcon}>🎯</Text>
                        <View style={styles.requirementContent}>
                            <Text style={styles.requirementTitle}>
                                Certificate Requirement
                            </Text>
                            <Text style={styles.requirementDescription}>
                                Minimum {REQUIRED_SCORE}% interview score
                                required.
                            </Text>
                        </View>
                    </View>

                    <TouchableOpacity
                        style={styles.dashboardButton}
                        onPress={() => navigation.navigate("UserDashboard")}
                    >
                        <Text style={styles.dashboardButtonText}>
                            ← Back to Dashboard
                        </Text>
                    </TouchableOpacity>
                </View>

                {/* ADVANCED FILTER BUTTON */}
                <TouchableOpacity
                    style={styles.filterButton}
                    onPress={() => setFilterVisible(true)}
                    activeOpacity={0.85}
                >
                    <Text style={styles.filterButtonText}>
                        ⚙️ Advanced Filters
                    </Text>

                    {activeFilterCount > 0 && (
                        <View style={styles.filterCountBadge}>
                            <Text style={styles.filterCountText}>
                                {activeFilterCount}
                            </Text>
                        </View>
                    )}
                </TouchableOpacity>

                <Text style={styles.resultsCount}>
                    Showing {filteredCertificates.length} of {certificates.length} certificates
                </Text>

                {/* SUMMARY CARDS */}
                <View style={styles.summaryGrid}>
                    <SummaryCard
                        icon="🏆"
                        label="Issued"
                        value={String(issuedCertificates.length)}
                        color="#16A085"
                        styles={styles}
                    />

                    <SummaryCard
                        icon="⭐"
                        label="Eligible"
                        value={String(eligibleCertificates.length)}
                        color="#8054C8"
                        styles={styles}
                    />

                    <SummaryCard
                        icon="📋"
                        label="Total"
                        value={String(certificates.length)}
                        color="#E58A28"
                        styles={styles}
                    />
                </View>

                {/* EMPTY STATE */}
                {certificates.length === 0 ? (
                    <View style={styles.emptyCard}>
                        <Text style={styles.emptyIcon}>🎓</Text>

                        <Text style={styles.emptyTitle}>
                            No Certificates Yet
                        </Text>

                        <Text style={styles.emptyDescription}>
                            Complete an interview and score at least
                            {` ${REQUIRED_SCORE}% `}to become eligible
                            for your first certificate.
                        </Text>

                        <TouchableOpacity
                            style={styles.primaryButton}
                            onPress={() => navigation.navigate("InterviewSetup")}
                        >
                            <Text style={styles.primaryButtonText}>
                                Start New Interview →
                            </Text>
                        </TouchableOpacity>
                    </View>
                ) : filteredCertificates.length === 0 ? (
                    <View style={styles.emptyCard}>
                        <Text style={styles.emptyIcon}>🔍</Text>

                        <Text style={styles.emptyTitle}>
                            No Matching Certificates
                        </Text>

                        <Text style={styles.emptyDescription}>
                            No certificates match your selected filters.
                            Try changing or clearing your filters.
                        </Text>

                        <TouchableOpacity
                            style={styles.primaryButton}
                            onPress={() => {
                                setSearchText("");
                                setStatusFilter("All");
                                setTypeFilter("All");
                                setMinScore("");
                                setMaxScore("");
                                setFromDate("");
                                setToDate("");

                                setAppliedFilters({
                                    searchText: "",
                                    statusFilter: "All",
                                    typeFilter: "All",
                                    minScore: "",
                                    maxScore: "",
                                    fromDate: "",
                                    toDate: "",
                                    sortBy: "Newest",
                                });
                            }}
                        >
                            <Text style={styles.primaryButtonText}>
                                Clear All Filters
                            </Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <>
                        {/* ISSUED CERTIFICATES */}
                        {issuedCertificates.length > 0 && (
                            <View style={styles.section}>
                                <View style={styles.sectionHeader}>
                                    <Text style={styles.sectionTitle}>
                                        Issued Certificates
                                    </Text>
                                    <Text style={styles.sectionCount}>
                                        {issuedCertificates.length}
                                    </Text>
                                </View>

                                {issuedCertificates.map((item) => (
                                    <CertificateCard
                                        key={item.certificate_id}
                                        item={item}
                                        styles={styles}
                                        formatDate={formatDate}
                                        onIssue={() => { }}
                                        issuing={false}
                                        issued
                                        onDownload={() =>
                                            handleDownloadCertificate(item.certificate_id!)
                                        }
                                        onShare={() =>
                                            handleShareCertificate(item.certificate_id!)
                                        }
                                        downloading={downloadingId === item.certificate_id}
                                    />
                                ))}
                            </View>
                        )}

                        {/* REVOKED CERTIFICATES */}
                        {revokedCertificates.length > 0 && (
                            <View style={styles.section}>
                                <View style={styles.sectionHeader}>
                                    <Text style={styles.sectionTitle}>
                                        Revoked Certificates
                                    </Text>
                                    <Text style={styles.sectionCount}>
                                        {revokedCertificates.length}
                                    </Text>
                                </View>
                                {revokedCertificates.map((item) => (
                                    <CertificateCard
                                        key={item.certificate_id || item.interview_id}
                                        item={item}
                                        styles={styles}
                                        formatDate={formatDate}
                                        onIssue={() => { }}
                                        issuing={false}
                                        issued={false}
                                        notEligible={false}
                                        revoked={true}
                                    />
                                ))}
                            </View>
                        )}

                        {/* ELIGIBLE CERTIFICATES */}
                        {eligibleCertificates.length > 0 && (
                            <View style={styles.section}>
                                <View style={styles.sectionHeader}>
                                    <Text style={styles.sectionTitle}>
                                        Ready to Claim
                                    </Text>
                                    <Text style={styles.sectionCount}>
                                        {eligibleCertificates.length}
                                    </Text>
                                </View>

                                {eligibleCertificates.map((item) => (
                                    <CertificateCard
                                        key={item.interview_id}
                                        item={item}
                                        styles={styles}
                                        formatDate={formatDate}
                                        onIssue={() => handleIssueCertificate(item)}
                                        issuing={issuingId === item.interview_id}
                                    />
                                ))}
                            </View>
                        )}

                        {/* NOT ELIGIBLE */}
                        {notEligibleCertificates.length > 0 && (
                            <View style={styles.section}>
                                <View style={styles.sectionHeader}>
                                    <Text style={styles.sectionTitle}>
                                        More Practice Needed
                                    </Text>
                                    <Text style={styles.sectionCount}>
                                        {notEligibleCertificates.length}
                                    </Text>
                                </View>

                                {notEligibleCertificates.map((item) => (
                                    <CertificateCard
                                        key={item.interview_id}
                                        item={item}
                                        styles={styles}
                                        formatDate={formatDate}
                                        onIssue={() => { }}
                                        issuing={false}
                                        notEligible
                                    />
                                ))}
                            </View>
                        )}
                    </>
                )}

                <View style={styles.footerNote}>
                    <Text style={styles.footerIcon}>🔐</Text>
                    <Text style={styles.footerText}>
                        Your certificates contain a unique certificate ID
                        and can be verified through the official verification
                        system.
                    </Text>
                </View>
            </ScrollView>

            {/* ADVANCED FILTER MODAL */}
            <Modal
                visible={filterVisible}
                transparent
                animationType="slide"
                onRequestClose={() => setFilterVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.filterModal}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>
                                Advanced Filters
                            </Text>

                            <TouchableOpacity
                                onPress={() => setFilterVisible(false)}
                            >
                                <Text style={styles.closeButton}>✕</Text>
                            </TouchableOpacity>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false}>

                            {/* SEARCH */}
                            <Text style={styles.filterLabel}>Search</Text>
                            <TextInput
                                style={styles.filterInput}
                                placeholder="Job Role / Interview ID / Certificate ID"
                                placeholderTextColor={colors.muted}
                                value={searchText}
                                onChangeText={setSearchText}
                            />

                            {/* STATUS */}
                            <Text style={styles.filterLabel}>
                                Certificate Status
                            </Text>

                            <View style={styles.filterOptions}>
                                {["All", "Issued", "Eligible", "Not Eligible"].map(
                                    (item) => (
                                        <TouchableOpacity
                                            key={item}
                                            style={[
                                                styles.filterOption,
                                                statusFilter === item &&
                                                styles.selectedFilterOption,
                                            ]}
                                            onPress={() => setStatusFilter(item)}
                                        >
                                            <Text
                                                style={[
                                                    styles.filterOptionText,
                                                    statusFilter === item &&
                                                    styles.selectedFilterOptionText,
                                                ]}
                                            >
                                                {item}
                                            </Text>
                                        </TouchableOpacity>
                                    )
                                )}
                            </View>

                            {/* INTERVIEW TYPE */}
                            <Text style={styles.filterLabel}>
                                Interview Type
                            </Text>

                            <View style={styles.filterOptions}>
                                {["All", "Technical", "HR", "Mixed"].map((item) => (
                                    <TouchableOpacity
                                        key={item}
                                        style={[
                                            styles.filterOption,
                                            typeFilter === item &&
                                            styles.selectedFilterOption,
                                        ]}
                                        onPress={() => setTypeFilter(item)}
                                    >
                                        <Text
                                            style={[
                                                styles.filterOptionText,
                                                typeFilter === item &&
                                                styles.selectedFilterOptionText,
                                            ]}
                                        >
                                            {item}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </View>

                            {/* SCORE RANGE */}
                            <Text style={styles.filterLabel}>Score Range (%)</Text>

                            <View style={styles.scoreFilterRow}>
                                <TextInput
                                    style={[styles.filterInput, styles.scoreInput]}
                                    placeholder="Min"
                                    placeholderTextColor={colors.muted}
                                    keyboardType="numeric"
                                    value={minScore}
                                    onChangeText={setMinScore}
                                />

                                <Text style={styles.rangeSeparator}>To</Text>

                                <TextInput
                                    style={[styles.filterInput, styles.scoreInput]}
                                    placeholder="Max"
                                    placeholderTextColor={colors.muted}
                                    keyboardType="numeric"
                                    value={maxScore}
                                    onChangeText={setMaxScore}
                                />
                            </View>

                            {/* DATE RANGE */}
                            <Text style={styles.filterLabel}>
                                Issue Date Range
                            </Text>

                            <TextInput
                                style={styles.filterInput}
                                placeholder="From Date (YYYY-MM-DD)"
                                placeholderTextColor={colors.muted}
                                value={fromDate}
                                onChangeText={setFromDate}
                            />

                            <TextInput
                                style={styles.filterInput}
                                placeholder="To Date (YYYY-MM-DD)"
                                placeholderTextColor={colors.muted}
                                value={toDate}
                                onChangeText={setToDate}
                            />

                            {/* SORTING FILTER */}
                            <Text style={styles.filterLabel}>Sort By</Text>

                            <View style={styles.filterOptions}>
                                {["Newest", "Oldest", "Highest Score", "Lowest Score"].map(
                                    (item) => (
                                        <TouchableOpacity
                                            key={item}
                                            style={[
                                                styles.filterOption,
                                                sortBy === item && styles.selectedFilterOption,
                                            ]}
                                            onPress={() => setSortBy(item)}
                                        >
                                            <Text
                                                style={[
                                                    styles.filterOptionText,
                                                    sortBy === item &&
                                                    styles.selectedFilterOptionText,
                                                ]}
                                            >
                                                {item}
                                            </Text>
                                        </TouchableOpacity>
                                    )
                                )}
                            </View>
                        </ScrollView>

                        {/* ACTION BUTTONS */}
                        <View style={styles.modalActions}>
                            <TouchableOpacity
                                style={styles.clearFilterButton}
                                onPress={() => {
                                    setSearchText("");
                                    setStatusFilter("All");
                                    setTypeFilter("All");
                                    setMinScore("");
                                    setMaxScore("");
                                    setFromDate("");
                                    setToDate("");
                                    setAppliedFilters({
                                        searchText: "",
                                        statusFilter: "All",
                                        typeFilter: "All",
                                        minScore: "",
                                        maxScore: "",
                                        fromDate: "",
                                        toDate: "",
                                        sortBy: "Newest",
                                    });
                                }}
                            >
                                <Text style={styles.clearFilterText}>
                                    Clear All
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={styles.applyFilterButton}
                                onPress={() => {
                                    setAppliedFilters({
                                        searchText,
                                        statusFilter,
                                        typeFilter,
                                        minScore,
                                        maxScore,
                                        fromDate,
                                        toDate,
                                        sortBy,
                                    });
                                    setFilterVisible(false);
                                }}
                            >
                                <Text style={styles.applyFilterText}>
                                    Apply Filters
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </View>
    );
};

const uint8ArrayToBase64 = (bytes: Uint8Array) => {
    const alphabet =
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

    let result = "";

    for (let i = 0; i < bytes.length; i += 3) {
        const a = bytes[i];
        const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
        const c = i + 2 < bytes.length ? bytes[i + 2] : 0;

        result += alphabet[a >> 2];
        result += alphabet[((a & 3) << 4) | (b >> 4)];
        result += i + 1 < bytes.length
            ? alphabet[((b & 15) << 2) | (c >> 6)]
            : "=";
        result += i + 2 < bytes.length
            ? alphabet[c & 63]
            : "=";
    }

    return result;
};

const SummaryCard = ({
    icon,
    label,
    value,
    color,
    styles,
}: {
    icon: string;
    label: string;
    value: string;
    color: string;
    styles: any;
}) => (
    <View style={styles.summaryCard}>
        <Text style={styles.summaryIcon}>{icon}</Text>
        <Text style={[styles.summaryValue, { color }]}>{value}</Text>
        <Text style={styles.summaryLabel}>{label}</Text>
    </View>
);

const CertificateCard = ({
    item,
    styles,
    formatDate,
    onIssue,
    issuing,
    issued = false,
    notEligible = false,
    revoked = false,
    onDownload = () => { },
    onShare = () => { },
    downloading = false,
}: {
    item: Certificate;
    styles: any;
    formatDate: (date?: string | null) => string;
    onIssue: () => void;
    issuing: boolean;
    issued?: boolean;
    notEligible?: boolean;
    revoked?: boolean;
    onDownload?: () => void;
    onShare?: () => void;
    downloading?: boolean;
}) => {
    const score = Number(item.score || 0);

    return (
        <View
            style={[
                styles.certificateCard,
                issued && styles.issuedCard,
                notEligible && styles.notEligibleCard,
                revoked && styles.revokedCard,
            ]}
        >
            <View style={styles.cardTop}>
                <View style={[
                    styles.certificateIcon,
                    issued && styles.issuedIcon,
                    notEligible && styles.notEligibleIcon,
                    revoked && styles.revokedIcon,
                ]}>
                    <Text style={styles.certificateIconText}>
                        {revoked ? "🚫" : issued ? "🏆" : notEligible ? "📚" : "🎓"}
                    </Text>
                </View>

                <View style={styles.cardHeading}>
                    <Text style={styles.roleTitle}>
                        {item.job_role || "Interview Certificate"}
                    </Text>
                    <Text style={styles.roleSubtitle}>
                        {item.interview_type || "Interview"}
                    </Text>
                </View>

                <View
                    style={[
                        styles.statusBadge,
                        revoked
                            ? styles.revokedBadge
                            : issued
                                ? styles.issuedBadge
                                : notEligible
                                    ? styles.notEligibleBadge
                                    : styles.eligibleBadge,
                    ]}
                >
                    <Text
                        style={[
                            styles.statusBadgeText,
                            revoked
                                ? styles.revokedBadgeText
                                : issued
                                    ? styles.issuedBadgeText
                                    : notEligible
                                        ? styles.notEligibleBadgeText
                                        : styles.eligibleBadgeText,
                        ]}
                    >
                        {revoked
                            ? "REVOKED"
                            : issued
                                ? "ISSUED"
                                : notEligible
                                    ? "NOT ELIGIBLE"
                                    : "ELIGIBLE"}
                    </Text>
                </View>
            </View>

            <View style={styles.scoreContainer}>
                <View>
                    <Text style={styles.scoreLabel}>INTERVIEW SCORE</Text>
                    <Text style={[
                        styles.scoreValue,
                        notEligible && { color: "#D97706" },
                    ]}>
                        {score}%
                    </Text>
                </View>

                <View style={styles.scoreRight}>
                    <Text style={styles.scoreRequirement}>
                        Required: {REQUIRED_SCORE}%
                    </Text>
                    <Text style={styles.performanceText}>
                        {item.performance_level || "Performance"}
                    </Text>
                </View>
            </View>

            <View style={styles.infoDivider} />

            <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Experience</Text>
                <Text style={styles.infoValue}>
                    {item.experience_level || "-"}
                </Text>
            </View>

            <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Interview ID</Text>
                <Text style={styles.infoValue}>
                    {item.interview_id || "-"}
                </Text>
            </View>

            {issued && (
                <>
                    <View style={styles.infoRow}>
                        <Text style={styles.infoLabel}>Certificate ID</Text>
                        <Text style={styles.certificateId}>
                            {item.certificate_id}
                        </Text>
                    </View>

                    <View style={styles.infoRow}>
                        <Text style={styles.infoLabel}>Issued On</Text>
                        <Text style={styles.infoValue}>
                            {formatDate(item.issued_at)}
                        </Text>
                    </View>
                </>
            )}

            {!issued && !notEligible && !revoked && (
                <TouchableOpacity
                    style={styles.issueButton}
                    onPress={onIssue}
                    disabled={issuing}
                    activeOpacity={0.85}
                >
                    {issuing ? (
                        <ActivityIndicator color="#FFFFFF" />
                    ) : (
                        <Text style={styles.issueButtonText}>
                            🎓 Generate My Certificate →
                        </Text>
                    )}
                </TouchableOpacity>
            )}

            {notEligible && (
                <View style={styles.practiceNote}>
                    <Text style={styles.practiceNoteText}>
                        You need {Math.max(0, REQUIRED_SCORE - score)}%
                        more to reach the certificate requirement.
                    </Text>
                </View>
            )}

            {issued && (
                <View style={styles.issuedNote}>
                    <View style={styles.pdfButtonRow}>
                        <TouchableOpacity
                            style={styles.downloadButton}
                            onPress={onDownload}
                            disabled={downloading}
                            activeOpacity={0.85}
                        >
                            <Text style={styles.downloadButtonText}>
                                📥 Download PDF
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.shareButton}
                            onPress={onShare}
                            disabled={downloading}
                            activeOpacity={0.85}
                        >
                            <Text style={styles.shareButtonText}>
                                🔗 Share PDF
                            </Text>
                        </TouchableOpacity>
                    </View>

                    {downloading && (
                        <ActivityIndicator
                            color="#16845B"
                            style={{ marginTop: 10 }}
                        />
                    )}

                    <Text style={styles.issuedNoteText}>
                        ✓ Your certificate has been successfully issued.
                    </Text>
                </View>
            )}

            {revoked && (
                <>
                    <View style={styles.infoRow}>
                        <Text style={styles.infoLabel}>Certificate ID</Text>
                        <Text style={styles.certificateId}>
                            {item.certificate_id || "-"}
                        </Text>
                    </View>

                    <View style={styles.infoRow}>
                        <Text style={styles.infoLabel}>Issued On</Text>
                        <Text style={styles.infoValue}>
                            {formatDate(item.issued_at)}
                        </Text>
                    </View>

                    <View style={styles.infoRow}>
                        <Text style={styles.infoLabel}>Revoked On</Text>
                        <Text style={styles.infoValue}>
                            {formatDate(item.revoked_at)}
                        </Text>
                    </View>
                </>
            )}
        </View>
    );
};

const createStyles = (colors: any, isDark: boolean) =>
    StyleSheet.create({
        container: {
            flex: 1,
            backgroundColor: isDark ? colors.background : "#F5F3FF",
            paddingTop: 30,
        },
        filterButton: {
            backgroundColor: isDark ? "#30264D" : "#E9E1FF",
            borderWidth: 1,
            borderColor: isDark ? "#55417E" : "#CFC0FF",
            borderRadius: 13,
            padding: 14,
            marginBottom: 14,
            flexDirection: "row",
            justifyContent: "center",
            alignItems: "center",
        },

        filterButtonText: {
            color: isDark ? "#DCCFFF" : "#6845B8",
            fontSize: 14,
            fontWeight: "900",
        },

        filterCountBadge: {
            backgroundColor: "#E58A28",
            borderRadius: 20,
            minWidth: 22,
            height: 22,
            alignItems: "center",
            justifyContent: "center",
            marginLeft: 9,
        },

        filterCountText: {
            color: "#FFFFFF",
            fontSize: 11,
            fontWeight: "900",
        },

        modalOverlay: {
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.6)",
            justifyContent: "flex-end",
        },

        filterModal: {
            backgroundColor: isDark ? "#211B35" : "#FFFFFF",
            borderTopLeftRadius: 25,
            borderTopRightRadius: 25,
            padding: 20,
            height: "88%",
        },

        modalHeader: {
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 20,
        },

        modalTitle: {
            color: colors.text,
            fontSize: 21,
            fontWeight: "900",
        },

        closeButton: {
            color: colors.text,
            fontSize: 23,
            fontWeight: "800",
        },

        filterLabel: {
            color: colors.text,
            fontSize: 13,
            fontWeight: "900",
            marginTop: 10,
            marginBottom: 9,
        },

        filterInput: {
            backgroundColor: isDark ? "#302A45" : "#F5F3FF",
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 11,
            paddingHorizontal: 13,
            paddingVertical: 9,
            color: colors.text,
            fontSize: 13,
            marginBottom: 4,
        },

        filterOptions: {
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 8,
        },

        filterOption: {
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 20,
            paddingHorizontal: 13,
            paddingVertical: 9,
            backgroundColor: isDark ? "#302A45" : "#F5F3FF",
        },

        selectedFilterOption: {
            backgroundColor: "#6845B8",
            borderColor: "#6845B8",
        },

        filterOptionText: {
            color: colors.text,
            fontSize: 11,
            fontWeight: "700",
        },

        selectedFilterOptionText: {
            color: "#FFFFFF",
        },

        scoreFilterRow: {
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
        },

        scoreInput: {
            flex: 1,
        },

        rangeSeparator: {
            color: colors.muted,
            fontWeight: "700",
            marginBottom: 10,
        },

        modalActions: {
            flexDirection: "row",
            gap: 10,
            paddingTop: 12,
            borderTopWidth: 1,
            borderTopColor: colors.border,
        },

        clearFilterButton: {
            flex: 1,
            paddingVertical: 14,
            alignItems: "center",
            borderRadius: 11,
            backgroundColor: isDark ? "#40364F" : "#EEEAF8",
        },

        clearFilterText: {
            color: colors.text,
            fontSize: 13,
            fontWeight: "900",
        },

        applyFilterButton: {
            flex: 1.5,
            paddingVertical: 14,
            alignItems: "center",
            borderRadius: 11,
            backgroundColor: "#6845B8",
        },

        applyFilterText: {
            color: "#FFFFFF",
            fontSize: 13,
            fontWeight: "900",
        },
        content: {
            padding: 17,
            paddingBottom: 45,
        },
        centerContainer: {
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: isDark ? colors.background : "#F5F3FF",
            padding: 25,
        },
        loadingText: {
            color: colors.text,
            marginTop: 14,
            fontSize: 14,
        },
        header: {
            backgroundColor: isDark ? "#292044" : "#6547B8",
            borderRadius: 14,
            padding: 21,
            marginBottom: 14,
            borderWidth: 1,
            borderColor: isDark ? "#493A70" : "#8069D0",
        },
        headerLabel: {
            color: "#D9CEFF",
            fontSize: 11,
            fontWeight: "800",
            letterSpacing: 1.5,
        },
        headerTitle: {
            color: "#FFFFFF",
            fontSize: 26,
            fontWeight: "900",
            marginTop: 9,
        },
        headerDescription: {
            color: "#EAE4FF",
            fontSize: 13,
            lineHeight: 20,
            marginTop: 8,
        },
        requirementBox: {
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: "rgba(255,255,255,0.13)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.2)",
            padding: 12,
            borderRadius: 13,
            marginTop: 19,
        },
        requirementIcon: {
            fontSize: 25,
            marginRight: 11,
        },
        requirementContent: {
            flex: 1,
        },
        requirementTitle: {
            color: "#FFFFFF",
            fontSize: 13,
            fontWeight: "800",
        },
        requirementDescription: {
            color: "#E4DCFF",
            fontSize: 11,
            marginTop: 4,
        },
        dashboardButton: {
            backgroundColor: "rgba(255,255,255,0.15)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.35)",
            borderRadius: 11,
            paddingVertical: 11,
            alignItems: "center",
            marginTop: 15,
        },
        dashboardButtonText: {
            color: "#FFFFFF",
            fontSize: 13,
            fontWeight: "800",
        },
        resultsCount: {
            fontSize: 13,
            fontWeight: "600",
            color: isDark ? "#D1C5E8" : "#6B7280",
            marginTop: 4,
            marginBottom: 12,
            marginHorizontal: 4,
        },
        summaryGrid: {
            flexDirection: "row",
            gap: 9,
            marginBottom: 22,
        },
        summaryCard: {
            flex: 1,
            backgroundColor: colors.card,
            borderRadius: 15,
            paddingVertical: 15,
            paddingHorizontal: 4,
            alignItems: "center",
            justifyContent: "center",
            minHeight: 108,
            borderWidth: 1,
            borderColor: colors.border,
        },
        summaryIcon: {
            fontSize: 22,
            marginBottom: 5,
        },
        summaryValue: {
            fontSize: 21,
            fontWeight: "900",
        },
        summaryLabel: {
            color: colors.muted,
            fontSize: 10,
            fontWeight: "600",
            marginTop: 4,
        },
        section: {
            marginBottom: 22,
        },
        sectionHeader: {
            flexDirection: "row",
            alignItems: "center",
            marginBottom: 12,
            gap: 9,
        },
        sectionTitle: {
            color: colors.text,
            fontSize: 18,
            fontWeight: "900",
        },
        sectionCount: {
            backgroundColor: isDark ? "#40335F" : "#E9E1FF",
            color: isDark ? "#D8C9FF" : "#6845B8",
            fontSize: 11,
            fontWeight: "900",
            overflow: "hidden",
            paddingHorizontal: 9,
            paddingVertical: 4,
            borderRadius: 20,
        },
        certificateCard: {
            backgroundColor: colors.card,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 18,
            padding: 16,
            marginBottom: 12,
        },
        issuedCard: {
            borderColor: isDark ? "#326B50" : "#A5DFC0",
        },
        notEligibleCard: {
            borderColor: isDark ? "#70542D" : "#F0D5A5",
        },
        revokedCard: {
            borderColor: isDark ? "#713B45" : "#F0B7BF",
        },
        cardTop: {
            flexDirection: "row",
            alignItems: "center",
        },
        certificateIcon: {
            width: 46,
            height: 46,
            borderRadius: 14,
            backgroundColor: isDark ? "#3B3060" : "#EEE8FF",
            justifyContent: "center",
            alignItems: "center",
        },
        issuedIcon: {
            backgroundColor: isDark ? "#1D4535" : "#DDF7E9",
        },
        notEligibleIcon: {
            backgroundColor: isDark ? "#493A25" : "#FFF1D8",
        },
        revokedIcon: {
            backgroundColor: isDark ? "#4A2933" : "#FDE7EA",
        },
        certificateIconText: {
            fontSize: 22,
        },
        cardHeading: {
            flex: 1,
            marginLeft: 11,
            marginRight: 5,
        },
        roleTitle: {
            color: colors.text,
            fontSize: 14,
            fontWeight: "900",
        },
        roleSubtitle: {
            color: colors.muted,
            fontSize: 11,
            marginTop: 4,
        },
        statusBadge: {
            paddingHorizontal: 8,
            paddingVertical: 6,
            borderRadius: 20,
        },
        issuedBadge: {
            backgroundColor: isDark ? "#1D4535" : "#DDF7E9",
        },
        eligibleBadge: {
            backgroundColor: isDark ? "#382D60" : "#EEE8FF",
        },
        notEligibleBadge: {
            backgroundColor: isDark ? "#493A25" : "#FFF1D8",
        },
        revokedBadge: {
            backgroundColor: isDark ? "#4A2933" : "#FDE7EA",
        },
        statusBadgeText: {
            fontSize: 8,
            fontWeight: "900",
        },
        issuedBadgeText: {
            color: isDark ? "#8FE0B2" : "#16845B",
        },
        eligibleBadgeText: {
            color: isDark ? "#D6C5FF" : "#6845B8",
        },
        notEligibleBadgeText: {
            color: isDark ? "#FFD28A" : "#A56812",
        },
        revokedBadgeText: {
            color: isDark ? "#FFB7C0" : "#B42336",
        },
        scoreContainer: {
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            backgroundColor: isDark ? colors.input : "#F8F6FF",
            borderRadius: 12,
            padding: 13,
            marginTop: 16,
        },
        scoreLabel: {
            color: colors.muted,
            fontSize: 9,
            fontWeight: "800",
            letterSpacing: 0.8,
        },
        scoreValue: {
            color: "#16A085",
            fontSize: 25,
            fontWeight: "900",
            marginTop: 3,
        },
        scoreRight: {
            alignItems: "flex-end",
        },
        scoreRequirement: {
            color: colors.muted,
            fontSize: 10,
            fontWeight: "700",
        },
        performanceText: {
            color: "#8054C8",
            fontSize: 11,
            fontWeight: "800",
            marginTop: 5,
        },
        infoDivider: {
            height: 1,
            backgroundColor: colors.border,
            marginVertical: 12,
        },
        infoRow: {
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            marginVertical: 5,
            gap: 8,
        },
        infoLabel: {
            color: colors.muted,
            fontSize: 11,
            flexShrink: 0,
        },
        infoValue: {
            color: colors.text,
            fontSize: 11,
            fontWeight: "700",
            textAlign: "right",
            flexShrink: 1,
        },
        certificateId: {
            color: "#8054C8",
            fontSize: 11,
            fontWeight: "900",
            textAlign: "right",
            flexShrink: 1,
        },
        issueButton: {
            backgroundColor: "#6C63FF",
            borderRadius: 11,
            paddingVertical: 14,
            alignItems: "center",
            marginTop: 15,
        },
        issueButtonText: {
            color: "#FFFFFF",
            fontSize: 13,
            fontWeight: "900",
        },
        downloadButton: {
            flex: 1,
            backgroundColor: "#16845B",
            borderRadius: 11,
            paddingVertical: 13,
            alignItems: "center",
        },
        downloadButtonText: {
            color: "#FFFFFF",
            fontSize: 13,
            fontWeight: "900",
        },
        pdfButtonRow: {
            flexDirection: "row",
            gap: 10,
            marginBottom: 8,
        },
        shareButton: {
            flex: 1,
            backgroundColor: "#6845B8",
            borderRadius: 11,
            paddingVertical: 13,
            alignItems: "center",
        },
        shareButtonText: {
            color: "#FFFFFF",
            fontSize: 13,
            fontWeight: "900",
        },
        practiceNote: {
            backgroundColor: isDark ? "#493A25" : "#FFF6E6",
            borderRadius: 10,
            padding: 11,
            marginTop: 14,
        },
        practiceNoteText: {
            color: isDark ? "#FFD28A" : "#98631B",
            fontSize: 11,
            fontWeight: "700",
            textAlign: "center",
        },
        issuedNote: {
            backgroundColor: isDark ? "#1D4535" : "#E8F8EF",
            borderRadius: 10,
            padding: 11,
            marginTop: 14,
        },
        issuedNoteText: {
            color: isDark ? "#8FE0B2" : "#16845B",
            fontSize: 11,
            fontWeight: "800",
            textAlign: "center",
        },
        emptyCard: {
            backgroundColor: colors.card,
            borderRadius: 19,
            padding: 25,
            alignItems: "center",
            borderWidth: 1,
            borderColor: colors.border,
        },
        emptyIcon: {
            fontSize: 49,
            marginBottom: 12,
        },
        largeIcon: {
            fontSize: 48,
            marginBottom: 12,
        },
        emptyTitle: {
            color: colors.text,
            fontSize: 20,
            fontWeight: "900",
            textAlign: "center",
        },
        emptyDescription: {
            color: colors.muted,
            fontSize: 13,
            lineHeight: 20,
            textAlign: "center",
            marginTop: 9,
            marginBottom: 17,
        },
        primaryButton: {
            backgroundColor: "#6C63FF",
            paddingVertical: 13,
            paddingHorizontal: 22,
            borderRadius: 11,
            alignItems: "center",
            marginTop: 10,
        },
        primaryButtonText: {
            color: "#FFFFFF",
            fontWeight: "900",
            fontSize: 13,
        },
        secondaryButton: {
            backgroundColor: isDark ? "#302D55" : "#EAE8FF",
            paddingVertical: 12,
            paddingHorizontal: 22,
            borderRadius: 11,
            marginTop: 10,
        },
        secondaryButtonText: {
            color: isDark ? "#C5B8FF" : "#554BD7",
            fontWeight: "800",
        },
        footerNote: {
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: isDark ? "#242139" : "#EDE9FE",
            borderRadius: 13,
            padding: 14,
            marginTop: 3,
        },
        footerIcon: {
            fontSize: 21,
            marginRight: 10,
        },
        footerText: {
            flex: 1,
            color: isDark ? "#C7B9F5" : "#65528E",
            fontSize: 11,
            lineHeight: 17,
        },
    });

export default CertificatesScreen;
