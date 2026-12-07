
import React, {
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";

import {
    ActivityIndicator,
    Alert,
    FlatList,
    Modal,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

import { Picker } from "@react-native-picker/picker";
import { useNavigation } from "@react-navigation/native";

import api from "../../services/api";
import { useTheme } from "../../context/ThemeContext";

// ==========================================
// TYPES
// ==========================================

interface Certificate {
    certificate_id: string;
    user_id?: string;
    user_email?: string;
    candidate_name?: string;
    interview_code?: string;
    job_role?: string;
    experience_level?: string;
    interview_type?: string;
    difficulty?: string;
    overall_score?: number;
    performance_level?: string;
    status?: string;
    issued_at?: string;
    revoked_at?: string | null;
}

interface CertificateStats {
    total_certificates: number;
    issued_certificates: number;
    revoked_certificates: number;
    eligible_candidates: number;
}

const PERFORMANCE_OPTIONS = [
    "Excellent",
    "Very Good",
    "Good",
    "Needs Improvement",
    "Poor",
];

// ==========================================
// SCREEN
// ==========================================

const AdminCertificatesScreen = () => {
    const navigation = useNavigation<any>();
    const { colors, theme } = useTheme();

    const isDark = theme === "Dark";

    const [certificates, setCertificates] = useState<Certificate[]>([]);

    const [stats, setStats] = useState<CertificateStats>({
        total_certificates: 0,
        issued_certificates: 0,
        revoked_certificates: 0,
        eligible_candidates: 0,
    });

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const [search, setSearch] = useState("");

    const [filterMenuOpen, setFilterMenuOpen] = useState(false);

    const [statusFilter, setStatusFilter] = useState("all");
    const [performanceFilter, setPerformanceFilter] = useState("all");
    const [dateFilter, setDateFilter] = useState("all");
    const [sortBy, setSortBy] = useState("newest");

    const [selectedCertificate, setSelectedCertificate] =
        useState<Certificate | null>(null);

    const [detailsLoading, setDetailsLoading] = useState(false);
    const [updatingId, setUpdatingId] = useState("");

    const [pageSize, setPageSize] = useState(10);
    const [currentPage, setCurrentPage] = useState(1);

    // ==========================================
    // FETCH CERTIFICATES
    // ==========================================

    const loadCertificates = useCallback(async (isRefresh = false) => {
        try {
            if (isRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError("");
            setNotice("");

            const statsResponse = await api.get(
                "/api/admin/certificates/stats"
            );

            console.log("CERTIFICATE STATS:", statsResponse.data);

            const certificatesResponse = await api.get(
                "/api/admin/certificates"
            );

            console.log("CERTIFICATE LIST:", certificatesResponse.data);

            if (statsResponse.data?.success) {
                setStats({
                    total_certificates:
                        statsResponse.data.stats?.total_certificates || 0,
                    issued_certificates:
                        statsResponse.data.stats?.issued_certificates || 0,
                    revoked_certificates:
                        statsResponse.data.stats?.revoked_certificates || 0,
                    eligible_candidates:
                        statsResponse.data.stats?.eligible_candidates || 0,
                });
            }

            if (certificatesResponse.data?.success) {
                setCertificates(
                    Array.isArray(certificatesResponse.data.certificates)
                        ? certificatesResponse.data.certificates
                        : []
                );
            } else {
                throw new Error(
                    certificatesResponse.data?.message ||
                    "Unable to load certificates."
                );
            }
        } catch (err: any) {
            setError(
                err.response?.data?.message ||
                err.message ||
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

    // ==========================================
    // FILTER CERTIFICATES
    // ==========================================

    const filteredCertificates = useMemo(() => {
        const query = search.trim().toLowerCase();
        const now = new Date();

        return certificates
            .filter((certificate) => {
                const matchesSearch = [
                    certificate.certificate_id,
                    certificate.candidate_name,
                    certificate.user_email,
                    certificate.user_id,
                    certificate.job_role,
                    certificate.interview_code,
                ].some((value) =>
                    String(value || "").toLowerCase().includes(query)
                );

                const matchesStatus =
                    statusFilter === "all" ||
                    String(certificate.status || "").toLowerCase() ===
                    statusFilter.toLowerCase();

                const matchesPerformance =
                    performanceFilter === "all" ||
                    String(certificate.performance_level || "").toLowerCase() ===
                    performanceFilter.toLowerCase();

                let matchesDate = true;

                if (dateFilter !== "all") {
                    const issuedDate = new Date(
                        certificate.issued_at || ""
                    );

                    if (
                        !certificate.issued_at ||
                        Number.isNaN(issuedDate.getTime())
                    ) {
                        matchesDate = false;
                    } else if (dateFilter === "today") {
                        matchesDate =
                            issuedDate.toDateString() === now.toDateString();
                    } else {
                        const days = Number(dateFilter);

                        const cutoff = new Date(
                            now.getTime() -
                            days * 24 * 60 * 60 * 1000
                        );

                        matchesDate =
                            issuedDate >= cutoff && issuedDate <= now;
                    }
                }

                return (
                    matchesSearch &&
                    matchesStatus &&
                    matchesPerformance &&
                    matchesDate
                );
            })
            .sort((a, b) => {
                const dateA = new Date(a.issued_at || 0).getTime();
                const dateB = new Date(b.issued_at || 0).getTime();

                return sortBy === "oldest"
                    ? dateA - dateB
                    : dateB - dateA;
            });
    }, [
        certificates,
        search,
        statusFilter,
        performanceFilter,
        dateFilter,
        sortBy,
    ]);

    // ==========================================
    // PAGINATION
    // ==========================================

    useEffect(() => {
        setCurrentPage(1);
    }, [search, statusFilter, performanceFilter, dateFilter, pageSize]);

    const totalPages = Math.max(
        1,
        Math.ceil(filteredCertificates.length / pageSize)
    );

    const startItem =
        filteredCertificates.length === 0
            ? 0
            : (currentPage - 1) * pageSize + 1;

    const endItem = Math.min(
        currentPage * pageSize,
        filteredCertificates.length
    );

    const paginatedCertificates = useMemo(() => {
        const startIndex = (currentPage - 1) * pageSize;

        return filteredCertificates.slice(
            startIndex,
            startIndex + pageSize
        );
    }, [filteredCertificates, currentPage, pageSize]);

    // ==========================================
    // ACTIVE FILTERS
    // ==========================================

    const hasActiveFilters =
        search.trim() !== "" ||
        statusFilter !== "all" ||
        performanceFilter !== "all" ||
        dateFilter !== "all";

    const clearFilters = () => {
        setSearch("");
        setStatusFilter("all");
        setPerformanceFilter("all");
        setDateFilter("all");
        setSortBy("newest");
    };

    // ==========================================
    // FORMAT DATE
    // ==========================================

    const formatDate = (value?: string | null) => {
        if (!value) return "—";

        const date = new Date(value);

        if (Number.isNaN(date.getTime())) return "—";

        return date.toLocaleString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });
    };

    // ==========================================
    // STATUS COLORS
    // ==========================================

    const getStatusColor = (status?: string) => {
        if (status?.toLowerCase() === "issued") {
            return {
                background: isDark ? "#173D32" : "#DCFCE7",
                text: isDark ? "#86EFAC" : "#15803D",
            };
        }

        return {
            background: isDark ? "#451F25" : "#FEE2E2",
            text: isDark ? "#FCA5A5" : "#B91C1C",
        };
    };

    // ==========================================
    // OPEN CERTIFICATE DETAILS
    // ==========================================

    const openDetails = async (certificateId: string) => {
        try {
            setDetailsLoading(true);
            setError("");
            setNotice("");

            const response = await api.get(
                `/api/admin/certificates/${encodeURIComponent(certificateId)}`
            );

            if (response.data?.success) {
                setSelectedCertificate(response.data.certificate);
            } else {
                setError(
                    response.data?.message ||
                    "Unable to load certificate details."
                );
            }
        } catch (err: any) {
            setError(
                err.response?.data?.message ||
                "Unable to load certificate details."
            );
        } finally {
            setDetailsLoading(false);
        }
    };

    // ==========================================
    // REVOKE / RESTORE CERTIFICATE
    // ==========================================

    const updateCertificateStatus = (certificate: Certificate) => {
        if (updatingId) return;

        const isRevoking = certificate.status === "issued";

        const action = isRevoking ? "revoke" : "restore";

        const actionTitle = isRevoking
            ? "Revoke Certificate"
            : "Restore Certificate";

        const actionMessage = isRevoking
            ? "Are you sure you want to revoke this certificate? It will no longer be considered valid."
            : "Are you sure you want to restore this certificate?";

        Alert.alert(
            actionTitle,
            actionMessage,
            [
                {
                    text: "Cancel",
                    style: "cancel",
                },
                {
                    text: isRevoking ? "Revoke" : "Restore",
                    style: isRevoking ? "destructive" : "default",
                    onPress: async () => {
                        try {
                            setUpdatingId(certificate.certificate_id);
                            setError("");
                            setNotice("");

                            const response = await api.patch(
                                `/api/admin/certificates/${encodeURIComponent(
                                    certificate.certificate_id
                                )}/${action}`
                            );

                            if (!response.data?.success) {
                                throw new Error(
                                    response.data?.message ||
                                    "Unable to update certificate status."
                                );
                            }

                            const newStatus = isRevoking
                                ? "revoked"
                                : "issued";

                            setCertificates((previous) =>
                                previous.map((item) =>
                                    item.certificate_id ===
                                        certificate.certificate_id
                                        ? {
                                            ...item,
                                            status: newStatus,
                                            revoked_at: isRevoking
                                                ? new Date().toISOString()
                                                : null,
                                        }
                                        : item
                                )
                            );

                            setSelectedCertificate((previous) =>
                                previous?.certificate_id ===
                                    certificate.certificate_id
                                    ? {
                                        ...previous,
                                        status: newStatus,
                                        revoked_at: isRevoking
                                            ? new Date().toISOString()
                                            : null,
                                    }
                                    : previous
                            );

                            setNotice(
                                response.data?.message ||
                                `Certificate ${certificate.certificate_id} ${newStatus} successfully.`
                            );

                            // Refresh statistics
                            try {
                                const statsResponse = await api.get(
                                    "/api/admin/certificates/stats"
                                );

                                if (statsResponse.data?.success) {
                                    setStats(statsResponse.data.stats);
                                }
                            } catch {
                                // Keep the current statistics if refresh fails.
                            }
                        } catch (err: any) {
                            setError(
                                err.response?.data?.message ||
                                err.message ||
                                "Unable to update certificate status."
                            );
                        } finally {
                            setUpdatingId("");
                        }
                    },
                },
            ]
        );
    };

    // ==========================================
    // STYLES
    // ==========================================

    const styles = StyleSheet.create({
        container: {
            marginTop: 10,
            flex: 1,
            backgroundColor: colors.background,
        },
        content: {
            padding: 16,
            paddingBottom: 35,
        },
        headerCard: {
            backgroundColor: colors.card,
            borderRadius: 15,
            padding: 18,
            borderWidth: 1,
            borderColor: colors.border,
            marginBottom: 10,
        },
        eyebrow: {
            color: colors.primary,
            fontSize: 11,
            fontWeight: "800",
            letterSpacing: 1.2,
            marginBottom: 8,
        },
        title: {
            color: colors.text,
            fontSize: 25,
            fontWeight: "800",
        },
        subtitle: {
            color: colors.muted,
            fontSize: 13,
            lineHeight: 20,
            marginTop: 7,
        },
        backButton: {
            marginTop: 16,
            paddingVertical: 12,
            borderRadius: 10,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: colors.header,
        },
        backButtonText: {
            color: colors.primary,
            fontSize: 14,
            fontWeight: "700",
        },
        notice: {
            padding: 13,
            borderRadius: 10,
            marginBottom: 14,
            borderWidth: 1,
        },
        errorNotice: {
            backgroundColor: isDark ? "#451F25" : "#FEF2F2",
            borderColor: isDark ? "#7F303B" : "#FECACA",
        },
        successNotice: {
            backgroundColor: isDark ? "#173D32" : "#F0FDF4",
            borderColor: isDark ? "#27634E" : "#BBF7D0",
        },
        errorText: {
            color: isDark ? "#FCA5A5" : "#B91C1C",
            fontSize: 13,
            fontWeight: "600",
        },
        successText: {
            color: isDark ? "#86EFAC" : "#15803D",
            fontSize: 13,
            fontWeight: "600",
        },
        statsGrid: {
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 5,
            marginBottom: 10,
        },
        statCard: {
            width: "48%",
            flexGrow: 1,
            minHeight: 65,
            padding: 14,
            borderRadius: 13,
            backgroundColor: colors.card,
            borderWidth: 1,
            borderColor: colors.border,
            justifyContent: "space-between",
        },
        statTop: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
        },
        statIcon: {
            fontSize: 21,
        },
        statValue: {
            fontSize: 25,
            fontWeight: "800",
            color: colors.text,
        },
        statLabel: {
            color: colors.muted,
            fontSize: 12,
            fontWeight: "600",
            marginTop: 5,
        },
        purpleAccent: {
            borderLeftWidth: 4,
            borderLeftColor: "#8B5CF6",
        },
        greenAccent: {
            borderLeftWidth: 4,
            borderLeftColor: "#22C55E",
        },
        redAccent: {
            borderLeftWidth: 4,
            borderLeftColor: "#EF4444",
        },
        orangeAccent: {
            borderLeftWidth: 4,
            borderLeftColor: "#F59E0B",
        },
        recordsCard: {
            backgroundColor: colors.card,
            borderRadius: 15,
            borderWidth: 1,
            borderColor: colors.border,
            padding: 16,
        },
        recordsHeader: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
        },
        recordsTitle: {
            color: colors.text,
            fontSize: 18,
            fontWeight: "800",
        },
        recordsSubtitle: {
            color: colors.muted,
            fontSize: 12,
            marginTop: 5,
            marginBottom: 15,
        },
        recordsToolbar: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            marginTop: 5,
            marginBottom: 12,
        },
        smallPaginationPicker: {
            width: 85,
            height: 42,
            backgroundColor: colors.input,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 8,
            overflow: "hidden",
            justifyContent: "center",
        },
        smallPicker: {
            color: colors.text,
            height: 60,
            width: "100%",
        },
        searchInput: {
            backgroundColor: colors.input,
            color: colors.text,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 10,
            paddingHorizontal: 13,
            paddingVertical: 12,
            fontSize: 13,
            marginBottom: 11,
        },
        toolbarRow: {
            flexDirection: "row",
            gap: 9,
            marginBottom: 3,
        },
        toolbarButton: {
            flex: 1,
            paddingVertical: 11,
            borderRadius: 9,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: colors.header,
        },
        toolbarButtonText: {
            color: colors.primary,
            fontSize: 12,
            fontWeight: "700",
        },
        activeFilterButton: {
            borderWidth: 1,
            borderColor: colors.primary,
        },
        certificateCard: {
            backgroundColor: colors.background,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: colors.border,
            padding: 14,
            marginBottom: 12,
        },
        certificateTop: {
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 11,
        },
        certificateId: {
            color: colors.primary,
            fontSize: 12,
            fontWeight: "800",
            flex: 1,
        },
        statusBadge: {
            paddingHorizontal: 10,
            paddingVertical: 5,
            borderRadius: 20,
        },
        statusBadgeText: {
            fontSize: 10,
            fontWeight: "800",
            textTransform: "capitalize",
        },
        candidateName: {
            color: colors.text,
            fontSize: 16,
            fontWeight: "800",
            marginBottom: 5,
        },
        jobRole: {
            color: colors.muted,
            fontSize: 12,
            marginBottom: 12,
        },
        certificateInfo: {
            borderTopWidth: 1,
            borderTopColor: colors.border,
            paddingTop: 10,
            gap: 7,
        },
        certificateInfoText: {
            color: colors.muted,
            fontSize: 11,
        },
        scoreText: {
            color: colors.text,
            fontSize: 13,
            fontWeight: "800",
        },
        viewButton: {
            backgroundColor: colors.primary,
            borderRadius: 9,
            paddingVertical: 11,
            alignItems: "center",
            marginTop: 13,
        },
        viewButtonText: {
            color: "#FFFFFF",
            fontSize: 12,
            fontWeight: "700",
        },
        emptyContainer: {
            paddingVertical: 35,
            alignItems: "center",
        },
        emptyIcon: {
            fontSize: 35,
            marginBottom: 12,
        },
        emptyTitle: {
            color: colors.text,
            fontSize: 16,
            fontWeight: "800",
        },
        emptyText: {
            color: colors.muted,
            fontSize: 12,
            textAlign: "center",
            marginTop: 7,
            lineHeight: 19,
        },
        paginationContainer: {
            backgroundColor: colors.card,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 12,
            padding: 14,
            marginTop: 5,
            marginBottom: 15,
        },

        paginationLabel: {
            color: colors.text,
            fontSize: 12,
            fontWeight: "700",
            marginBottom: 7,
        },

        paginationPicker: {
            backgroundColor: colors.input,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 9,
            overflow: "hidden",
        },

        paginationInfo: {
            color: colors.muted,
            fontSize: 12,
            fontWeight: "600",
            textAlign: "center",
            marginVertical: 13,
        },

        paginationButtons: {
            flexDirection: "row",
            justifyContent: "space-between",
            gap: 10,
        },

        pageButton: {
            flex: 1,
            backgroundColor: colors.header,
            paddingVertical: 11,
            borderRadius: 9,
            alignItems: "center",
            borderWidth: 1,
            borderColor: colors.border,
        },

        disabledPageButton: {
            opacity: 0.4,
        },

        pageButtonText: {
            color: colors.primary,
            fontSize: 12,
            fontWeight: "700",
        },
        loadingContainer: {
            paddingVertical: 35,
            alignItems: "center",
        },
        loadingText: {
            color: colors.muted,
            marginTop: 10,
            fontSize: 13,
        },
        modalOverlay: {
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.65)",
            justifyContent: "center",
            padding: 15,
        },
        modalCard: {
            backgroundColor: colors.card,
            borderRadius: 17,
            maxHeight: "90%",
            overflow: "hidden",
        },
        modalHeader: {
            padding: 18,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
        },
        modalEyebrow: {
            color: colors.primary,
            fontSize: 11,
            fontWeight: "800",
        },
        modalTitle: {
            color: colors.text,
            fontSize: 19,
            fontWeight: "800",
            marginTop: 5,
        },
        closeButton: {
            width: 34,
            height: 34,
            borderRadius: 17,
            backgroundColor: colors.background,
            alignItems: "center",
            justifyContent: "center",
        },
        closeButtonText: {
            color: colors.text,
            fontSize: 22,
        },
        modalBody: {
            padding: 17,
            paddingBottom: 20,
        },
        highlightBox: {
            backgroundColor: colors.header,
            padding: 14,
            borderRadius: 11,
            marginBottom: 15,
        },
        detailLabel: {
            color: colors.muted,
            fontSize: 11,
            fontWeight: "700",
            marginBottom: 6,
        },
        highlightTitle: {
            color: colors.text,
            fontSize: 16,
            fontWeight: "800",
        },
        detailGrid: {
            gap: 12,
            marginBottom: 17,
        },
        detailItem: {
            backgroundColor: colors.background,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 10,
            padding: 12,
        },
        detailValue: {
            color: colors.text,
            fontSize: 13,
            fontWeight: "600",
        },
        actionButton: {
            paddingVertical: 13,
            borderRadius: 10,
            alignItems: "center",
            marginBottom: 10,
        },
        revokeButton: {
            backgroundColor: isDark ? "#5B252B" : "#FEE2E2",
            borderWidth: 1,
            borderColor: isDark ? "#8B343D" : "#FECACA",
        },
        restoreButton: {
            backgroundColor: isDark ? "#173D32" : "#DCFCE7",
            borderWidth: 1,
            borderColor: isDark ? "#27634E" : "#BBF7D0",
        },
        revokeButtonText: {
            color: isDark ? "#FCA5A5" : "#B91C1C",
            fontSize: 13,
            fontWeight: "800",
        },
        restoreButtonText: {
            color: isDark ? "#86EFAC" : "#15803D",
            fontSize: 13,
            fontWeight: "800",
        },
        modalFooter: {
            padding: 15,
            borderTopWidth: 1,
            borderTopColor: colors.border,
        },
        closeModalButton: {
            backgroundColor: colors.header,
            paddingVertical: 13,
            borderRadius: 10,
            alignItems: "center",
        },
        closeModalText: {
            color: colors.primary,
            fontSize: 13,
            fontWeight: "800",
        },
        filterModalOverlay: {
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.65)",
            justifyContent: "center",
            alignItems: "center",
            padding: 18,
        },
        filterModalCard: {
            width: "100%",
            maxWidth: 500,
            maxHeight: "85%",
            backgroundColor: colors.card,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: colors.border,
            overflow: "hidden",
        },
        filterModalHeader: {
            padding: 18,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
        },
        filterModalTitle: {
            color: colors.text,
            fontSize: 20,
            fontWeight: "800",
            marginTop: 5,
        },
        filterModalSubtitle: {
            color: colors.muted,
            fontSize: 12,
            marginTop: 5,
        },
        filterModalBody: {
            padding: 18,
            paddingBottom: 20,
        },
        filterLabel: {
            color: colors.text,
            fontSize: 12,
            fontWeight: "700",
            marginBottom: 5,
            marginTop: 8,
        },
        pickerWrapper: {
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 9,
            overflow: "hidden",
            backgroundColor: colors.input,
        },
        picker: {
            color: colors.text,
            height: 53,
            width: "100%",
        },
        filterModalFooter: {
            flexDirection: "row",
            gap: 10,
            padding: 15,
            borderTopWidth: 1,
            borderTopColor: colors.border,
        },
        clearFilterButton: {
            flex: 1,
            paddingVertical: 13,
            borderRadius: 10,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: colors.header,
        },
        clearFilterButtonText: {
            color: colors.primary,
            fontSize: 13,
            fontWeight: "800",
        },
        applyFilterButton: {
            flex: 1.5,
            paddingVertical: 13,
            borderRadius: 10,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: colors.primary,
        },
        applyFilterButtonText: {
            color: "#FFFFFF",
            fontSize: 13,
            fontWeight: "800",
        },
    });

    // ==========================================
    // CERTIFICATE CARD
    // ==========================================

    const renderCertificate = ({ item }: { item: Certificate }) => {
        const status = item.status || "unknown";
        const statusColor = getStatusColor(status);

        return (
            <View style={styles.certificateCard}>
                <View style={styles.certificateTop}>
                    <Text style={styles.certificateId}>
                        {item.certificate_id || "No Certificate ID"}
                    </Text>

                    <View
                        style={[
                            styles.statusBadge,
                            { backgroundColor: statusColor.background },
                        ]}
                    >
                        <Text
                            style={[
                                styles.statusBadgeText,
                                { color: statusColor.text },
                            ]}
                        >
                            {status}
                        </Text>
                    </View>
                </View>

                <Text style={styles.candidateName}>
                    {item.candidate_name || "Unknown Candidate"}
                </Text>

                <Text style={styles.jobRole}>
                    {item.job_role || "Job role not available"}
                </Text>

                <View style={styles.certificateInfo}>
                    <Text style={styles.certificateInfoText}>
                        ✉️ {item.user_email || "—"}
                    </Text>

                    <Text style={styles.certificateInfoText}>
                        🏆 Score: {item.overall_score ?? "—"}%
                    </Text>

                    <Text style={styles.certificateInfoText}>
                        ⭐ {item.performance_level || "—"}
                    </Text>

                    <Text style={styles.certificateInfoText}>
                        📅 Issued: {formatDate(item.issued_at)}
                    </Text>
                </View>

                <TouchableOpacity
                    style={styles.viewButton}
                    onPress={() => openDetails(item.certificate_id)}
                    activeOpacity={0.8}
                >
                    <Text style={styles.viewButtonText}>
                        View Details →
                    </Text>
                </TouchableOpacity>
            </View>
        );
    };

    // ==========================================
    // SCREEN UI
    // ==========================================

    return (
        <View style={styles.container}>
            <ScrollView
                contentContainerStyle={styles.content}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => loadCertificates(true)}
                        tintColor={colors.primary}
                        colors={[colors.primary]}
                    />
                }
            >
                {/* HEADER */}

                <View style={styles.headerCard}>
                    <Text style={styles.eyebrow}>
                        ADMINISTRATION
                    </Text>

                    <Text style={styles.title}>
                        Certificate Management
                    </Text>

                    <Text style={styles.subtitle}>
                        View issued certificates, manage certificate
                        status and monitor eligible candidates.
                    </Text>

                    <TouchableOpacity
                        style={styles.backButton}
                        onPress={() =>
                            navigation.navigate("AdminDashboard")
                        }
                        activeOpacity={0.8}
                    >
                        <Text style={styles.backButtonText}>
                            ← Dashboard
                        </Text>
                    </TouchableOpacity>
                </View>

                {/* NOTICES */}

                {notice ? (
                    <View style={[styles.notice, styles.successNotice]}>
                        <Text style={styles.successText}>
                            {notice}
                        </Text>
                    </View>
                ) : null}

                {error ? (
                    <View style={[styles.notice, styles.errorNotice]}>
                        <Text style={styles.errorText}>
                            {error}
                        </Text>
                    </View>
                ) : null}

                {/* STATISTICS */}

                <View style={styles.statsGrid}>
                    <View style={[styles.statCard, styles.purpleAccent]}>
                        <View style={styles.statTop}>
                            <Text style={styles.statIcon}>🎓</Text>
                            <Text style={styles.statValue}>
                                {loading ? "..." : stats.total_certificates}
                            </Text>
                        </View>
                        <Text style={styles.statLabel}>
                            Total Certificates
                        </Text>
                    </View>

                    <View style={[styles.statCard, styles.greenAccent]}>
                        <View style={styles.statTop}>
                            <Text style={styles.statIcon}>✓</Text>
                            <Text style={styles.statValue}>
                                {loading ? "..." : stats.issued_certificates}
                            </Text>
                        </View>
                        <Text style={styles.statLabel}>
                            Issued
                        </Text>
                    </View>

                    <View style={[styles.statCard, styles.redAccent]}>
                        <View style={styles.statTop}>
                            <Text style={styles.statIcon}>🚫</Text>
                            <Text style={styles.statValue}>
                                {loading ? "..." : stats.revoked_certificates}
                            </Text>
                        </View>
                        <Text style={styles.statLabel}>
                            Revoked
                        </Text>
                    </View>

                    <View style={[styles.statCard, styles.orangeAccent]}>
                        <View style={styles.statTop}>
                            <Text style={styles.statIcon}>⭐</Text>
                            <Text style={styles.statValue}>
                                {loading ? "..." : stats.eligible_candidates}
                            </Text>
                        </View>
                        <Text style={styles.statLabel}>
                            Eligible Candidates
                        </Text>
                    </View>
                </View>

                {/* CERTIFICATE RECORDS */}

                <View style={styles.recordsCard}>
                    <View style={styles.recordsHeader}>
                        <Text style={styles.recordsTitle}>
                            Certificate Records
                        </Text>

                        <View style={styles.smallPaginationPicker}>
                            <Picker
                                selectedValue={pageSize}
                                onValueChange={(value) => {
                                    setPageSize(Number(value));
                                    setCurrentPage(1);
                                }}
                                style={styles.smallPicker}
                                dropdownIconColor={colors.text}
                            >
                                <Picker.Item label="10" value={10} />
                                <Picker.Item label="20" value={20} />
                                <Picker.Item label="50" value={50} />
                                <Picker.Item label="100" value={100} />
                            </Picker>
                        </View>
                    </View>

                    <Text style={styles.recordsSubtitle}>
                        {loading
                            ? "Loading certificates..."
                            : `Showing ${startItem}-${endItem} of ${filteredCertificates.length} records`}
                    </Text>

                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search certificate, candidate or ID..."
                        placeholderTextColor={colors.muted}
                        value={search}
                        onChangeText={setSearch}
                        autoCapitalize="none"
                        clearButtonMode="while-editing"
                    />

                    <View style={styles.toolbarRow}>
                        <TouchableOpacity
                            style={[
                                styles.toolbarButton,
                                hasActiveFilters && styles.activeFilterButton,
                            ]}
                            onPress={() => setFilterMenuOpen(true)}
                        >
                            <Text style={styles.toolbarButtonText}>
                                ☷ Filters {hasActiveFilters ? "•" : ""} ▼
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.toolbarButton}
                            onPress={() => loadCertificates(true)}
                            disabled={loading || refreshing}
                        >
                            <Text style={styles.toolbarButtonText}>
                                ↻ Refresh
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* CERTIFICATE LIST */}

                <View style={{ marginTop: 14 }}>
                    {loading ? (
                        <View
                            style={[
                                styles.recordsCard,
                                styles.loadingContainer,
                            ]}
                        >
                            <ActivityIndicator
                                size="large"
                                color={colors.primary}
                            />
                            <Text style={styles.loadingText}>
                                Loading certificates...
                            </Text>
                        </View>
                    ) : filteredCertificates.length === 0 ? (
                        <View
                            style={[
                                styles.recordsCard,
                                styles.emptyContainer,
                            ]}
                        >
                            <Text style={styles.emptyIcon}>🎓</Text>

                            <Text style={styles.emptyTitle}>
                                No certificates found
                            </Text>

                            <Text style={styles.emptyText}>
                                {certificates.length === 0
                                    ? "No certificates have been issued yet."
                                    : "Try changing your search or filters."}
                            </Text>
                        </View>
                    ) : (
                        <FlatList
                            data={paginatedCertificates}
                            renderItem={renderCertificate}
                            keyExtractor={(item, index) =>
                                item.certificate_id || String(index)
                            }
                            scrollEnabled={false}
                            removeClippedSubviews={false}
                        />
                    )}

                    {/* PAGINATION */}
                    {!loading && filteredCertificates.length > 0 && (
                        <View style={styles.paginationButtons}>
                            <TouchableOpacity
                                style={[
                                    styles.pageButton,
                                    currentPage <= 1 && styles.disabledPageButton,
                                ]}
                                disabled={currentPage <= 1}
                                onPress={() =>
                                    setCurrentPage((previous) => previous - 1)
                                }
                            >
                                <Text style={styles.pageButtonText}>
                                    ← Previous
                                </Text>
                            </TouchableOpacity>

                            <Text style={styles.paginationInfo}>
                                {currentPage} / {totalPages}
                            </Text>

                            <TouchableOpacity
                                style={[
                                    styles.pageButton,
                                    currentPage >= totalPages && styles.disabledPageButton,
                                ]}
                                disabled={currentPage >= totalPages}
                                onPress={() =>
                                    setCurrentPage((previous) => previous + 1)
                                }
                            >
                                <Text style={styles.pageButtonText}>
                                    Next →
                                </Text>
                            </TouchableOpacity>
                        </View>
                    )}
                </View>
            </ScrollView>

            {/* FILTER MODAL */}

            <Modal
                visible={filterMenuOpen}
                transparent
                animationType="fade"
                onRequestClose={() => setFilterMenuOpen(false)}
            >
                <TouchableOpacity
                    style={styles.filterModalOverlay}
                    activeOpacity={1}
                    onPress={() => setFilterMenuOpen(false)}
                >
                    <TouchableOpacity
                        style={styles.filterModalCard}
                        activeOpacity={1}
                        onPress={(event) => event.stopPropagation()}
                    >
                        <View style={styles.filterModalHeader}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.modalEyebrow}>
                                    CERTIFICATE MANAGEMENT
                                </Text>

                                <Text style={styles.filterModalTitle}>
                                    Filter Certificates
                                </Text>

                                <Text style={styles.filterModalSubtitle}>
                                    Customize your certificate list.
                                </Text>
                            </View>

                            <TouchableOpacity
                                style={styles.closeButton}
                                onPress={() => setFilterMenuOpen(false)}
                            >
                                <Text style={styles.closeButtonText}>×</Text>
                            </TouchableOpacity>
                        </View>

                        <ScrollView
                            style={{ flexGrow: 0 }}
                            contentContainerStyle={styles.filterModalBody}
                            showsVerticalScrollIndicator={false}
                            keyboardShouldPersistTaps="handled"
                        >
                            <Text style={styles.filterLabel}>
                                Certificate Status
                            </Text>

                            <View style={styles.pickerWrapper}>
                                <Picker
                                    selectedValue={statusFilter}
                                    onValueChange={setStatusFilter}
                                    style={styles.picker}
                                    dropdownIconColor={colors.text}
                                >
                                    <Picker.Item
                                        label="All statuses"
                                        value="all"
                                    />
                                    <Picker.Item
                                        label="Issued"
                                        value="issued"
                                    />
                                    <Picker.Item
                                        label="Revoked"
                                        value="revoked"
                                    />
                                </Picker>
                            </View>

                            <Text style={styles.filterLabel}>
                                Performance Level
                            </Text>

                            <View style={styles.pickerWrapper}>
                                <Picker
                                    selectedValue={performanceFilter}
                                    onValueChange={setPerformanceFilter}
                                    style={styles.picker}
                                    dropdownIconColor={colors.text}
                                >
                                    <Picker.Item
                                        label="All performance levels"
                                        value="all"
                                    />

                                    {PERFORMANCE_OPTIONS.map((level) => (
                                        <Picker.Item
                                            key={level}
                                            label={level}
                                            value={level}
                                        />
                                    ))}
                                </Picker>
                            </View>

                            <Text style={styles.filterLabel}>
                                Issue Date
                            </Text>

                            <View style={styles.pickerWrapper}>
                                <Picker
                                    selectedValue={dateFilter}
                                    onValueChange={setDateFilter}
                                    style={styles.picker}
                                    dropdownIconColor={colors.text}
                                >
                                    <Picker.Item
                                        label="Any time"
                                        value="all"
                                    />
                                    <Picker.Item
                                        label="Today"
                                        value="today"
                                    />
                                    <Picker.Item
                                        label="Last 7 days"
                                        value="7"
                                    />
                                    <Picker.Item
                                        label="Last 30 days"
                                        value="30"
                                    />
                                    <Picker.Item
                                        label="Last 90 days"
                                        value="90"
                                    />
                                </Picker>
                            </View>

                            <Text style={styles.filterLabel}>
                                Sort By
                            </Text>

                            <View style={styles.pickerWrapper}>
                                <Picker
                                    selectedValue={sortBy}
                                    onValueChange={setSortBy}
                                    style={styles.picker}
                                    dropdownIconColor={colors.text}
                                >
                                    <Picker.Item
                                        label="Newest first"
                                        value="newest"
                                    />
                                    <Picker.Item
                                        label="Oldest first"
                                        value="oldest"
                                    />
                                </Picker>
                            </View>
                        </ScrollView>

                        <View style={styles.filterModalFooter}>
                            <TouchableOpacity
                                style={styles.clearFilterButton}
                                onPress={clearFilters}
                                activeOpacity={0.8}
                            >
                                <Text style={styles.clearFilterButtonText}>
                                    Clear All
                                </Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={styles.applyFilterButton}
                                onPress={() => setFilterMenuOpen(false)}
                                activeOpacity={0.8}
                            >
                                <Text style={styles.applyFilterButtonText}>
                                    Show {filteredCertificates.length} Results
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </TouchableOpacity>
                </TouchableOpacity>
            </Modal>

            {/* DETAILS LOADING MODAL */}

            <Modal
                visible={detailsLoading}
                transparent
                animationType="fade"
                onRequestClose={() => setDetailsLoading(false)}
            >
                <View style={styles.modalOverlay}>
                    <View
                        style={[
                            styles.modalCard,
                            {
                                padding: 30,
                                alignItems: "center",
                                justifyContent: "center",
                            },
                        ]}
                    >
                        <ActivityIndicator
                            size="large"
                            color={colors.primary}
                        />
                        <Text style={styles.loadingText}>
                            Loading certificate details...
                        </Text>
                    </View>
                </View>
            </Modal>

            {/* CERTIFICATE DETAILS MODAL */}

            <Modal
                visible={Boolean(selectedCertificate)}
                transparent
                animationType="slide"
                onRequestClose={() => setSelectedCertificate(null)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalCard}>
                        <View style={styles.modalHeader}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.modalEyebrow}>
                                    {selectedCertificate?.certificate_id}
                                </Text>

                                <Text style={styles.modalTitle}>
                                    Certificate Details
                                </Text>
                            </View>

                            <TouchableOpacity
                                style={styles.closeButton}
                                onPress={() => setSelectedCertificate(null)}
                            >
                                <Text style={styles.closeButtonText}>×</Text>
                            </TouchableOpacity>
                        </View>

                        <ScrollView
                            style={{ flexGrow: 0 }}
                            contentContainerStyle={styles.modalBody}
                            showsVerticalScrollIndicator={false}
                        >
                            {/* CANDIDATE */}

                            <View style={styles.highlightBox}>
                                <Text style={styles.detailLabel}>
                                    CANDIDATE NAME
                                </Text>

                                <Text style={styles.highlightTitle}>
                                    {selectedCertificate?.candidate_name ||
                                        "Unknown Candidate"}
                                </Text>
                            </View>

                            {/* DETAILS */}

                            <View style={styles.detailGrid}>
                                <View style={styles.detailItem}>
                                    <Text style={styles.detailLabel}>
                                        Certificate ID
                                    </Text>
                                    <Text style={styles.detailValue}>
                                        {selectedCertificate?.certificate_id || "—"}
                                    </Text>
                                </View>

                                <View style={styles.detailItem}>
                                    <Text style={styles.detailLabel}>
                                        Status
                                    </Text>
                                    <Text
                                        style={[
                                            styles.detailValue,
                                            {
                                                color:
                                                    selectedCertificate?.status?.toLowerCase() === "issued"
                                                        ? (isDark ? "#86EFAC" : "#16A34A")
                                                        : selectedCertificate?.status?.toLowerCase() === "revoked"
                                                            ? (isDark ? "#FCA5A5" : "#DC2626")
                                                            : colors.text,
                                            },
                                        ]}
                                    >
                                        {selectedCertificate?.status || "—"}
                                    </Text>
                                </View>

                                <View style={styles.detailItem}>
                                    <Text style={styles.detailLabel}>
                                        Email
                                    </Text>
                                    <Text style={styles.detailValue}>
                                        {selectedCertificate?.user_email || "—"}
                                    </Text>
                                </View>

                                <View style={styles.detailItem}>
                                    <Text style={styles.detailLabel}>
                                        User ID
                                    </Text>
                                    <Text style={styles.detailValue}>
                                        {selectedCertificate?.user_id || "—"}
                                    </Text>
                                </View>

                                <View style={styles.detailItem}>
                                    <Text style={styles.detailLabel}>
                                        Job Role
                                    </Text>
                                    <Text style={styles.detailValue}>
                                        {selectedCertificate?.job_role || "—"}
                                    </Text>
                                </View>

                                <View style={styles.detailItem}>
                                    <Text style={styles.detailLabel}>
                                        Interview Code
                                    </Text>
                                    <Text style={styles.detailValue}>
                                        {selectedCertificate?.interview_code || "—"}
                                    </Text>
                                </View>

                                <View style={styles.detailItem}>
                                    <Text style={styles.detailLabel}>
                                        Overall Score
                                    </Text>
                                    <Text style={styles.detailValue}>
                                        {selectedCertificate?.overall_score ?? "—"}%
                                    </Text>
                                </View>

                                <View style={styles.detailItem}>
                                    <Text style={styles.detailLabel}>
                                        Performance Level
                                    </Text>
                                    <Text style={styles.detailValue}>
                                        {selectedCertificate?.performance_level || "—"}
                                    </Text>
                                </View>

                                <View style={styles.detailItem}>
                                    <Text style={styles.detailLabel}>
                                        Experience Level
                                    </Text>
                                    <Text style={styles.detailValue}>
                                        {selectedCertificate?.experience_level || "—"}
                                    </Text>
                                </View>

                                <View style={styles.detailItem}>
                                    <Text style={styles.detailLabel}>
                                        Interview Type
                                    </Text>
                                    <Text style={styles.detailValue}>
                                        {selectedCertificate?.interview_type || "—"}
                                    </Text>
                                </View>

                                <View style={styles.detailItem}>
                                    <Text style={styles.detailLabel}>
                                        Difficulty
                                    </Text>
                                    <Text style={styles.detailValue}>
                                        {selectedCertificate?.difficulty || "—"}
                                    </Text>
                                </View>

                                <View style={styles.detailItem}>
                                    <Text style={styles.detailLabel}>
                                        Issue Date
                                    </Text>
                                    <Text style={styles.detailValue}>
                                        {formatDate(selectedCertificate?.issued_at)}
                                    </Text>
                                </View>

                                {selectedCertificate?.status === "revoked" && (
                                    <View style={styles.detailItem}>
                                        <Text style={styles.detailLabel}>
                                            Revoked At
                                        </Text>
                                        <Text style={styles.detailValue}>
                                            {formatDate(
                                                selectedCertificate?.revoked_at
                                            )}
                                        </Text>
                                    </View>
                                )}
                            </View>

                            {/* REVOKE / RESTORE */}

                            <TouchableOpacity
                                style={[
                                    styles.actionButton,
                                    selectedCertificate?.status === "issued"
                                        ? styles.revokeButton
                                        : styles.restoreButton,
                                ]}
                                disabled={
                                    updatingId ===
                                    selectedCertificate?.certificate_id
                                }
                                onPress={() => {
                                    if (selectedCertificate) {
                                        updateCertificateStatus(
                                            selectedCertificate
                                        );
                                    }
                                }}
                                activeOpacity={0.8}
                            >
                                {updatingId ===
                                    selectedCertificate?.certificate_id ? (
                                    <ActivityIndicator
                                        color={colors.primary}
                                    />
                                ) : (
                                    <Text
                                        style={
                                            selectedCertificate?.status === "issued"
                                                ? styles.revokeButtonText
                                                : styles.restoreButtonText
                                        }
                                    >
                                        {selectedCertificate?.status === "issued"
                                            ? "🚫 Revoke Certificate"
                                            : "✓ Restore Certificate"}
                                    </Text>
                                )}
                            </TouchableOpacity>
                        </ScrollView>

                        <View style={styles.modalFooter}>
                            <TouchableOpacity
                                style={styles.closeModalButton}
                                onPress={() => setSelectedCertificate(null)}
                            >
                                <Text style={styles.closeModalText}>
                                    Close
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </View>
    );
};

export default AdminCertificatesScreen;
