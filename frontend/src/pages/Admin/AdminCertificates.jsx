
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import api from "../../services/api";
import "../../context/Admin/AdminCertificates.css";

function AdminCertificates() {
    const navigate = useNavigate();

    const [certificates, setCertificates] = useState([]);
    const [stats, setStats] = useState({
        total_certificates: 0,
        issued_certificates: 0,
        revoked_certificates: 0,
        eligible_candidates: 0,
    });

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");

    const [search, setSearch] = useState("");
    const [filterMenuOpen, setFilterMenuOpen] = useState(false);
    const [statusFilter, setStatusFilter] = useState("all");
    const [performanceFilter, setPerformanceFilter] = useState("all");
    const [dateFilter, setDateFilter] = useState("all");
    const [sortBy, setSortBy] = useState("newest");

    const [selectedCertificate, setSelectedCertificate] = useState(null);
    const [detailsLoading, setDetailsLoading] = useState(false);
    const [updatingId, setUpdatingId] = useState("");

    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);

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

    const loadCertificates = useCallback(async () => {
        setLoading(true);
        setError("");

        try {
            const [statsResponse, certificatesResponse] =
                await Promise.all([
                    api.get("/api/admin/certificates/stats"),
                    api.get("/api/admin/certificates"),
                ]);

            if (statsResponse.data?.success) {
                setStats(statsResponse.data.stats);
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
        } catch (err) {
            setError(
                err.response?.data?.message ||
                err.message ||
                "Unable to load certificates."
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!localStorage.getItem("token")) {
            navigate("/login", { replace: true });
            return;
        }

        loadCertificates();
    }, [navigate, loadCertificates]);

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
                    statusFilter;

                const matchesPerformance =
                    performanceFilter === "all" ||
                    String(certificate.performance_level || "").toLowerCase() ===
                    performanceFilter;

                let matchesDate = true;

                if (dateFilter !== "all") {
                    const created = new Date(certificate.issued_at);

                    if (!certificate.issued_at || Number.isNaN(created.getTime())) {
                        matchesDate = false;
                    } else if (dateFilter === "today") {
                        matchesDate =
                            created.toDateString() === now.toDateString();
                    } else {
                        const days = Number(dateFilter);
                        const cutoff = new Date(
                            now.getTime() - days * 24 * 60 * 60 * 1000
                        );

                        matchesDate = created >= cutoff && created <= now;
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


    // Pagination calculations
    const totalPages = Math.max(
        1,
        Math.ceil(filteredCertificates.length / pageSize)
    );

    const paginatedCertificates = useMemo(() => {
        const startIndex = (currentPage - 1) * pageSize;

        return filteredCertificates.slice(
            startIndex,
            startIndex + pageSize
        );
    }, [filteredCertificates, currentPage, pageSize]);

    const pageNumbers = useMemo(() => {
        const start = Math.max(1, currentPage - 2);
        const end = Math.min(totalPages, currentPage + 2);

        return Array.from(
            { length: end - start + 1 },
            (_, index) => start + index
        );
    }, [currentPage, totalPages]);

    useEffect(() => {
        setCurrentPage(1);
    }, [
        search,
        statusFilter,
        performanceFilter,
        dateFilter,
        sortBy,
        pageSize
    ]);

    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

    const formatDate = (value) => {
        if (!value) return "—";

        const date = new Date(value);

        return Number.isNaN(date.getTime())
            ? "—"
            : date.toLocaleString();
    };

    const getStatusClass = (status) => {
        if (status === "issued") return "issued";
        if (status === "revoked") return "revoked";
        return "invalid";
    };

    const openDetails = async (certificateId) => {
        setDetailsLoading(true);
        setError("");
        setNotice("");

        try {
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
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load certificate details."
            );
        } finally {
            setDetailsLoading(false);
        }
    };

    const updateCertificateStatus = async (certificate) => {
        const isRevoking = certificate.status === "issued";

        const action = isRevoking ? "revoke" : "restore";
        const confirmation = isRevoking
            ? `Are you sure you want to revoke certificate ${certificate.certificate_id}?`
            : `Are you sure you want to restore certificate ${certificate.certificate_id}?`;

        if (!window.confirm(confirmation)) return;

        setUpdatingId(certificate.certificate_id);
        setError("");
        setNotice("");

        try {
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

            const newStatus = isRevoking ? "revoked" : "issued";

            setCertificates((previous) =>
                previous.map((item) =>
                    item.certificate_id === certificate.certificate_id
                        ? {
                            ...item,
                            status: newStatus,
                            revoked_at: isRevoking
                                ? new Date().toISOString()
                                : "",
                        }
                        : item
                )
            );

            setSelectedCertificate((previous) =>
                previous?.certificate_id === certificate.certificate_id
                    ? {
                        ...previous,
                        status: newStatus,
                        revoked_at: isRevoking
                            ? new Date().toISOString()
                            : "",
                    }
                    : previous
            );

            setNotice(response.data.message);
            await loadCertificates();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                err.message ||
                "Unable to update certificate."
            );
        } finally {
            setUpdatingId("");
        }
    };

    return (
        <main className="admin-certificates-page">
            <header className="admin-certificates-header">
                <div>
                    <p className="admin-certificates-eyebrow">
                        ADMINISTRATION
                    </p>
                    <h1>Verified Certificates</h1>
                    <p>
                        Manage issued certificates and verify candidate achievements.
                    </p>
                </div>

                <Link
                    to="/admin-dashboard"
                    className="admin-reviews-back"
                >
                    ← Dashboard
                </Link>
            </header>

            {notice && (
                <div className="certificate-notice certificate-success">
                    <span>{notice}</span>
                    <button onClick={() => setNotice("")}>×</button>
                </div>
            )}

            {error && (
                <div className="certificate-notice certificate-error">
                    <span>{error}</span>
                    <button onClick={() => setError("")}>×</button>
                </div>
            )}

            <section className="certificates-stats-grid">
                <article className="certificates-stat-card stat-purple">
                    <span>🎓</span>
                    <div>
                        <p>Total Certificates</p>
                        <h2>{loading ? "..." : stats.total_certificates}</h2>
                    </div>
                </article>

                <article className="certificates-stat-card stat-green">
                    <span>✓</span>
                    <div>
                        <p>Issued</p>
                        <h2>{loading ? "..." : stats.issued_certificates}</h2>
                    </div>
                </article>

                <article className="certificates-stat-card stat-orange">
                    <span>🚫</span>
                    <div>
                        <p>Revoked</p>
                        <h2>{loading ? "..." : stats.revoked_certificates}</h2>
                    </div>
                </article>

                <article className="certificates-stat-card stat-blue">
                    <span>⭐</span>
                    <div>
                        <p>Eligible Candidates</p>
                        <h2>{loading ? "..." : stats.eligible_candidates}</h2>
                    </div>
                </article>
            </section>

            <section className="certificates-content-card">
                <div className="certificates-toolbar">
                    <div className="certificate-records-heading">
                        <div>
                            <h2>Certificate Records</h2>
                            <p className="certificate-records-count">
                                {loading
                                    ? "Loading certificates..."
                                    : `Showing ${filteredCertificates.length === 0
                                        ? 0
                                        : (currentPage - 1) * pageSize + 1
                                    } - ${Math.min(
                                        currentPage * pageSize,
                                        filteredCertificates.length
                                    )} of ${filteredCertificates.length} certificates`}
                            </p>
                        </div>
                    </div>

                    <div className="certificates-toolbar-actions">
                        <input
                            type="search"
                            className="certificates-search"
                            placeholder="Search ID, candidate, email..."
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            aria-label="Search certificates"
                        />

                        <div className="certificates-filter-wrapper">
                            <button
                                type="button"
                                className={`certificates-filter-button ${hasActiveFilters ? "active" : ""
                                    }`}
                                onClick={() =>
                                    setFilterMenuOpen((previous) => !previous)
                                }
                                aria-expanded={filterMenuOpen}
                            >
                                ☷ Filters {filterMenuOpen ? "▲" : "▼"}
                            </button>

                            {filterMenuOpen && (
                                <div className="certificates-filter-dropdown">
                                    <div className="certificates-filter-heading">
                                        <strong>Filter Certificates</strong>
                                        <button
                                            type="button"
                                            onClick={clearFilters}
                                        >
                                            Clear all
                                        </button>
                                    </div>

                                    <label>
                                        Status
                                        <select
                                            value={statusFilter}
                                            onChange={(event) =>
                                                setStatusFilter(event.target.value)
                                            }
                                        >
                                            <option value="all">All statuses</option>
                                            <option value="issued">Issued</option>
                                            <option value="revoked">Revoked</option>
                                        </select>
                                    </label>

                                    <label>
                                        Performance
                                        <select
                                            value={performanceFilter}
                                            onChange={(event) =>
                                                setPerformanceFilter(event.target.value)
                                            }
                                        >
                                            <option value="all">All levels</option>
                                            <option value="excellent">Excellent</option>
                                            <option value="very good">Very Good</option>
                                            <option value="good">Good</option>
                                            <option value="needs improvement">Needs Improvement</option>
                                            <option value="poor">Poor</option>
                                        </select>
                                    </label>

                                    <label>
                                        Issue date
                                        <select
                                            value={dateFilter}
                                            onChange={(event) =>
                                                setDateFilter(event.target.value)
                                            }
                                        >
                                            <option value="all">Any time</option>
                                            <option value="today">Today</option>
                                            <option value="7">Last 7 days</option>
                                            <option value="30">Last 30 days</option>
                                            <option value="90">Last 90 days</option>
                                        </select>
                                    </label>

                                    <label>
                                        Sort by
                                        <select
                                            value={sortBy}
                                            onChange={(event) =>
                                                setSortBy(event.target.value)
                                            }
                                        >
                                            <option value="newest">Newest first</option>
                                            <option value="oldest">Oldest first</option>
                                        </select>
                                    </label>
                                </div>
                            )}
                        </div>

                        <button
                            type="button"
                            className="certificates-refresh"
                            onClick={loadCertificates}
                            disabled={loading}
                        >
                            {loading ? "Loading..." : "↻ Refresh"}
                        </button>

                        <label htmlFor="certificate-page-size">Show:</label>

                        <select
                            id="certificate-page-size"
                            value={pageSize}
                            onChange={(event) => setPageSize(Number(event.target.value))}
                        >
                            <option value={10}>10</option>
                            <option value={20}>20</option>
                            <option value={50}>50</option>
                            <option value={100}>100</option>
                        </select>
                    </div>
                </div>

                {loading ? (
                    <div className="certificates-state">
                        <div className="certificates-spinner" />
                        <p>Loading certificates...</p>
                    </div>
                ) : filteredCertificates.length === 0 ? (
                    <div className="certificates-state">
                        <span>🎓</span>
                        <h3>No certificates found</h3>
                        <p>
                            {certificates.length === 0
                                ? "No certificates have been issued yet."
                                : "Try changing your search or filters."}
                        </p>
                    </div>
                ) : (
                    <div className="certificates-table-wrapper">
                        <table className="certificates-table">
                            <thead>
                                <tr>
                                    <th>Certificate ID</th>
                                    <th>Candidate</th>
                                    <th>Job Role</th>
                                    <th>Score</th>
                                    <th>Issue Date</th>
                                    <th>Status</th>
                                    <th>Action</th>
                                </tr>
                            </thead>

                            <tbody>
                                {paginatedCertificates.map((certificate) => (
                                    <tr key={certificate.certificate_id}>
                                        <td>
                                            <span className="certificate-id">
                                                {certificate.certificate_id}
                                            </span>
                                        </td>

                                        <td>
                                            <div className="certificate-candidate">
                                                {certificate.candidate_name || "Candidate"}
                                            </div>
                                            <div className="certificate-email">
                                                {certificate.user_email || "—"}
                                            </div>
                                        </td>

                                        <td>{certificate.job_role || "—"}</td>

                                        <td>
                                            <strong>
                                                {certificate.overall_score ?? 0}%
                                            </strong>
                                        </td>

                                        <td className="certificate-date">
                                            {formatDate(certificate.issued_at)}
                                        </td>

                                        <td>
                                            <span
                                                className={`certificate-status ${getStatusClass(
                                                    certificate.status
                                                )}`}
                                            >
                                                {certificate.status || "Invalid"}
                                            </span>
                                        </td>

                                        <td>
                                            <button
                                                type="button"
                                                className="certificate-view-button"
                                                onClick={() =>
                                                    openDetails(certificate.certificate_id)
                                                }
                                            >
                                                View Details
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
                {filteredCertificates.length > 0 && !loading && (
                    <div className="certificates-pagination">
                        <div className="pagination-controls">
                            <button
                                type="button"
                                disabled={currentPage === 1}
                                onClick={() => setCurrentPage((page) => page - 1)}
                            >
                                Previous
                            </button>

                            {pageNumbers.map((page) => (
                                <button
                                    type="button"
                                    key={page}
                                    className={currentPage === page ? "active" : ""}
                                    onClick={() => setCurrentPage(page)}
                                >
                                    {page}
                                </button>
                            ))}

                            <button
                                type="button"
                                disabled={currentPage === totalPages}
                                onClick={() => setCurrentPage((page) => page + 1)}
                            >
                                Next
                            </button>
                        </div>
                    </div>
                )}
            </section>

            {detailsLoading && (
                <div className="certificate-modal-overlay">
                    <div className="certificate-modal-loading">
                        <div className="certificates-spinner" />
                        <p>Loading certificate details...</p>
                    </div>
                </div>
            )}

            {selectedCertificate && (
                <div
                    className="certificate-modal-overlay"
                    onClick={() => setSelectedCertificate(null)}
                >
                    <section
                        className="certificate-details-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="certificate-details-title"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <header className="certificate-modal-header">
                            <div>
                                <span className="certificate-modal-eyebrow">
                                    {selectedCertificate.certificate_id}
                                </span>
                                <h2 id="certificate-details-title">
                                    Certificate Details
                                </h2>
                            </div>

                            <button
                                type="button"
                                onClick={() => setSelectedCertificate(null)}
                                aria-label="Close details"
                            >
                                ×
                            </button>
                        </header>

                        <div className="certificate-modal-body">
                            <div className="certificate-detail-highlight">
                                <span>Candidate</span>
                                <h3>{selectedCertificate.candidate_name}</h3>
                                <p>{selectedCertificate.user_email || "—"}</p>
                            </div>

                            <div className="certificate-detail-grid">
                                <div>
                                    <span>Certificate ID</span>
                                    <p>{selectedCertificate.certificate_id}</p>
                                </div>

                                <div>
                                    <span>Interview Code</span>
                                    <p>{selectedCertificate.interview_code || "—"}</p>
                                </div>

                                <div>
                                    <span>User ID</span>
                                    <p>{selectedCertificate.user_id || "—"}</p>
                                </div>

                                <div>
                                    <span>Status</span>
                                    <p className={getStatusClass(selectedCertificate.status)}>
                                        {selectedCertificate.status}
                                    </p>
                                </div>

                                <div>
                                    <span>Job Role</span>
                                    <p>{selectedCertificate.job_role || "—"}</p>
                                </div>

                                <div>
                                    <span>Overall Score</span>
                                    <p>{selectedCertificate.overall_score ?? 0}%</p>
                                </div>

                                <div>
                                    <span>Performance</span>
                                    <p>{selectedCertificate.performance_level || "—"}</p>
                                </div>

                                <div>
                                    <span>Experience Level</span>
                                    <p>{selectedCertificate.experience_level || "—"}</p>
                                </div>

                                <div>
                                    <span>Interview Type</span>
                                    <p>{selectedCertificate.interview_type || "—"}</p>
                                </div>

                                <div>
                                    <span>Difficulty</span>
                                    <p>{selectedCertificate.difficulty || "—"}</p>
                                </div>

                                <div>
                                    <span>Issued At</span>
                                    <p>{formatDate(selectedCertificate.issued_at)}</p>
                                </div>

                                <div>
                                    <span>Revoked At</span>
                                    <p>{formatDate(selectedCertificate.revoked_at)}</p>
                                </div>
                            </div>
                        </div>

                        <footer className="certificate-modal-footer">
                            <button
                                type="button"
                                className="certificate-close-button"
                                onClick={() => setSelectedCertificate(null)}
                            >
                                Close
                            </button>

                            {selectedCertificate.status === "issued" && (
                                <button
                                    type="button"
                                    className="certificate-revoke-button"
                                    disabled={updatingId === selectedCertificate.certificate_id}
                                    onClick={() =>
                                        updateCertificateStatus(selectedCertificate)
                                    }
                                >
                                    {updatingId === selectedCertificate.certificate_id
                                        ? "Processing..."
                                        : "Revoke Certificate"}
                                </button>
                            )}

                            {selectedCertificate.status === "revoked" && (
                                <button
                                    type="button"
                                    className="certificate-restore-button"
                                    disabled={updatingId === selectedCertificate.certificate_id}
                                    onClick={() =>
                                        updateCertificateStatus(selectedCertificate)
                                    }
                                >
                                    {updatingId === selectedCertificate.certificate_id
                                        ? "Processing..."
                                        : "Restore Certificate"}
                                </button>
                            )}
                        </footer>
                    </section>
                </div>
            )}
        </main>
    );
}

export default AdminCertificates;
