
import { useState, useEffect, useRef, useMemo } from "react";
import { Link } from "react-router-dom";
import api from "../../services/api";
import "../../context/User/Certificates.css";

function Certificates() {
    // STATES
    const [certificates, setCertificates] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [issuingId, setIssuingId] = useState("");

    const [showCertificateRules, setShowCertificateRules] = useState(false);
    const certificateRulesRef = useRef(null);

    const [downloadingId, setDownloadingId] = useState(null);

    const [searchTerm, setSearchTerm] = useState("");
    const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
    const advancedFiltersRef = useRef(null);

    const [filters, setFilters] = useState({
        status: "all",
        role: "all",
        minScore: "",
        maxScore: "",
        fromDate: "",
        toDate: "",
    });

    // CLOSE RULES ON OUTSIDE CLICK
    useEffect(() => {
        const handleOutsideClick = (event) => {
            if (
                certificateRulesRef.current &&
                !certificateRulesRef.current.contains(event.target)
            ) {
                setShowCertificateRules(false);
            }
        };

        document.addEventListener("mousedown", handleOutsideClick);

        return () => {
            document.removeEventListener("mousedown", handleOutsideClick);
        };
    }, []);

    // Close advanced filters when clicking outside
    useEffect(() => {
        const handleFilterOutsideClick = (event) => {
            if (
                advancedFiltersRef.current &&
                !advancedFiltersRef.current.contains(event.target)
            ) {
                setShowAdvancedFilters(false);
            }
        };

        document.addEventListener("mousedown", handleFilterOutsideClick);

        return () => {
            document.removeEventListener(
                "mousedown",
                handleFilterOutsideClick
            );
        };
    }, []);

    // LOAD CERTIFICATES
    const loadCertificates = async () => {
        try {
            setLoading(true);
            setError("");

            const response = await api.get("/api/certificates");
            const data = response?.data;

            const certificateList = Array.isArray(data)
                ? data
                : Array.isArray(data?.certificates)
                    ? data.certificates
                    : [];

            setCertificates(certificateList);
        } catch (err) {
            console.error("Certificates Error:", err);

            setError(
                err?.response?.data?.message ||
                err?.response?.data?.error ||
                "Unable to load certificates. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadCertificates();
    }, []);

    // HELPER FUNCTIONS
    const getStatus = (certificate) => {
        return String(certificate.status || "").toLowerCase().trim();
    };

    const isIssued = (certificate) => {
        const status = getStatus(certificate);
        return status === "issued" || status === "verified";
    };

    const isEligible = (certificate) => {
        return Number(certificate.score || 0) >= 70;
    };

    const formatDate = (date) => {
        if (!date) return "Not issued yet";

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return "Date unavailable";
        }

        return parsedDate.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
    };

    const getRole = (certificate) => {
        return (
            certificate.job_role ||
            certificate.title ||
            "Interview Certificate"
        );
    };

    // CERTIFICATE COUNTS
    const totalCertificates = certificates.length;

    const issuedCertificates = certificates.filter(
        (certificate) => isIssued(certificate)
    ).length;

    const eligibleCertificates = certificates.filter(
        (certificate) =>
            isEligible(certificate) && !isIssued(certificate)
    ).length;

    // DYNAMIC ROLE OPTIONS
    const roleOptions = useMemo(() => {
        return [
            ...new Set(
                certificates
                    .map((certificate) => getRole(certificate))
                    .filter(Boolean)
            ),
        ].sort((a, b) => a.localeCompare(b));
    }, [certificates]);

    // SEARCH + ADVANCED FILTERS
    const filteredCertificates = useMemo(() => {
        const search = searchTerm.trim().toLowerCase();

        return certificates.filter((certificate) => {
            const role = getRole(certificate).toLowerCase();

            const certificateId = String(
                certificate.certificate_id || ""
            ).toLowerCase();

            const interviewId = String(
                certificate.interview_id ||
                certificate.interview_code ||
                ""
            ).toLowerCase();

            const matchesSearch =
                !search ||
                role.includes(search) ||
                certificateId.includes(search) ||
                interviewId.includes(search);

            const issued = isIssued(certificate);
            const eligible = isEligible(certificate);

            let matchesStatus = true;

            if (filters.status === "issued") {
                matchesStatus = issued;
            } else if (filters.status === "eligible") {
                matchesStatus = eligible && !issued;
            } else if (filters.status === "not_eligible") {
                matchesStatus = !eligible;
            }

            const matchesRole =
                filters.role === "all" ||
                getRole(certificate) === filters.role;

            const score = Number(certificate.score || 0);

            const matchesMinScore =
                filters.minScore === "" ||
                score >= Number(filters.minScore);

            const matchesMaxScore =
                filters.maxScore === "" ||
                score <= Number(filters.maxScore);

            const issuedDate = certificate.issued_at
                ? new Date(certificate.issued_at)
                : null;

            const matchesFromDate =
                !filters.fromDate ||
                (
                    issuedDate &&
                    !Number.isNaN(issuedDate.getTime()) &&
                    issuedDate >= new Date(`${filters.fromDate}T00:00:00`)
                );

            const matchesToDate =
                !filters.toDate ||
                (
                    issuedDate &&
                    !Number.isNaN(issuedDate.getTime()) &&
                    issuedDate <= new Date(`${filters.toDate}T23:59:59`)
                );

            return (
                matchesSearch &&
                matchesStatus &&
                matchesRole &&
                matchesMinScore &&
                matchesMaxScore &&
                matchesFromDate &&
                matchesToDate
            );
        });
    }, [certificates, searchTerm, filters]);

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
    }, [search, statusFilter, performanceFilter, dateFilter, sortBy, pageSize]);

    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

    // UPDATE FILTER
    const updateFilter = (name, value) => {
        setFilters((previous) => ({
            ...previous,
            [name]: value,
        }));
    };

    // CLEAR FILTERS
    const clearFilters = () => {
        setSearchTerm("");

        setFilters({
            status: "all",
            role: "all",
            minScore: "",
            maxScore: "",
            fromDate: "",
            toDate: "",
        });
    };

    const hasActiveFilters =
        searchTerm.trim() !== "" ||
        filters.status !== "all" ||
        filters.role !== "all" ||
        filters.minScore !== "" ||
        filters.maxScore !== "" ||
        filters.fromDate !== "" ||
        filters.toDate !== "";

    // DOWNLOAD CERTIFICATE
    const handleDownload = async (certificateId) => {
        try {
            setDownloadingId(certificateId);

            const response = await api.get(
                `/api/certificates/download/${certificateId}`,
                {
                    responseType: "blob",
                }
            );

            const blob = new Blob([response.data], {
                type: "application/pdf",
            });

            const url = window.URL.createObjectURL(blob);

            const link = document.createElement("a");
            link.href = url;
            link.download = `${certificateId}.pdf`;

            document.body.appendChild(link);
            link.click();

            link.remove();
            window.URL.revokeObjectURL(url);

        } catch (error) {
            console.error("Certificate Download Error:", error);

            alert("Unable to download certificate. Please try again.");

        } finally {
            setDownloadingId(null);
        }
    };

    // ISSUE CERTIFICATE
    const handleIssueCertificate = async (interviewId) => {
        if (!interviewId) {
            alert("Interview ID is not available.");
            return;
        }

        try {
            setIssuingId(interviewId);

            const response = await api.post(
                `/api/certificates/issue/${interviewId}`
            );

            if (response?.data?.success) {
                alert("Certificate issued successfully!");
                await loadCertificates();
            } else {
                alert(
                    response?.data?.message ||
                    "Unable to issue certificate."
                );
            }
        } catch (err) {
            alert(
                err?.response?.data?.message ||
                "Unable to issue certificate. Please try again."
            );
        } finally {
            setIssuingId("");
        }
    };

    // MAIN CONTENT
    return (
        <div className="dashboard-page certificates-page">
            <main className="dashboard-container">

                {/* PAGE HEADER */}
                <section className="welcome-section">
                    <div>
                        <p className="welcome-label">
                            🏆 Your Achievements
                        </p>

                        <h1>My Certificates</h1>

                        <p className="welcome-text">
                            View, download and verify your interview
                            certificates in one place.
                        </p>
                    </div>

                    <Link to="/dashboard" className="primary-button">
                        ← Dashboard
                    </Link>
                </section>

                {/* ==================================
                    CERTIFICATE RULES
                ================================== */}
                <section
                    ref={certificateRulesRef}
                    className={`certificate-rules-section ${showCertificateRules
                        ? "rules-expanded"
                        : "rules-collapsed"
                        }`}
                >

                    <button
                        type="button"
                        className={`certificate-rules-toggle ${showCertificateRules ? "rules-expanded" : ""
                            }`}
                        onClick={() =>
                            setShowCertificateRules((previous) => !previous)
                        }
                        aria-expanded={showCertificateRules}
                        aria-controls="certificate-rules-content"
                    >
                        <div className="certificate-rules-toggle-content">

                            <div className="certificate-rules-toggle-icon">
                                <span>🏆</span>
                            </div>

                            <div className="certificate-rules-toggle-text">
                                <span className="certificate-rules-label">
                                    CERTIFICATION GUIDELINES
                                </span>

                                <h2>Certificate Eligibility Rules</h2>

                                <p>
                                    Discover the requirements and earn your achievement certificate.
                                </p>
                            </div>

                        </div>

                        <div
                            className={`certificate-rules-arrow ${showCertificateRules ? "arrow-open" : ""
                                }`}
                        >
                            <span className="certificate-chevron" />
                        </div>
                    </button>

                    {showCertificateRules && (
                        <div
                            id="certificate-rules-content"
                            className="certificate-rules-content"
                        >
                            <div className="certificate-rules-grid">

                                <div className="certificate-rule-card rule-success">
                                    <div className="rule-icon">🏆</div>

                                    <h3>When You Will Get a Certificate</h3>

                                    <ul>
                                        <li>Complete your AI mock interview.</li>
                                        <li>Your interview result must be generated successfully.</li>
                                        <li>Score at least <strong>70%</strong> overall.</li>
                                        <li>Click the Issue Certificate button.</li>
                                        <li>Each eligible interview can have one certificate.</li>
                                    </ul>

                                    <span className="rule-status">
                                        ✓ Eligible
                                    </span>
                                </div>

                                <div className="certificate-rule-card rule-danger">
                                    <div className="rule-icon">🚫</div>

                                    <h3>When You Will Not Get a Certificate</h3>

                                    <ul>
                                        <li>Your overall score is below 70%.</li>
                                        <li>Your interview is incomplete.</li>
                                        <li>Your interview result is not available.</li>
                                        <li>You have not met the certificate eligibility criteria.</li>
                                    </ul>

                                    <span className="rule-status">
                                        ✕ Not Eligible
                                    </span>
                                </div>

                                <div className="certificate-rule-card rule-info">
                                    <div className="rule-icon">🛡️</div>

                                    <h3>Important Information</h3>

                                    <ul>
                                        <li>Certificates are issued only to the logged-in account.</li>
                                        <li>Certificates are linked to their respective interview.</li>
                                        <li>Once issued, the same interview certificate cannot be issued again.</li>
                                        <li>Your certificate ID is unique.</li>
                                    </ul>

                                    <span className="rule-status">
                                        ℹ️ Please Note
                                    </span>
                                </div>
                            </div>

                            <div className="certificate-score-notice">
                                <span>💡</span>

                                <p>
                                    <strong>Minimum passing requirement:</strong>{" "}
                                    You must achieve an overall interview score
                                    of 70% or higher to become eligible for a
                                    certificate. Meeting the score requirement
                                    does not automatically issue the certificate.
                                </p>
                            </div>
                        </div>
                    )}
                </section>

                {/* ==================================
                    CERTIFICATE SUMMARY
                ================================== */}
                <section className="certificate-stats-grid">
                    <div className="certificate-stat-card stat-total">
                        <div className="certificate-stat-icon">📄</div>

                        <div>
                            <span>Total Interviews</span>
                            <strong>{totalCertificates}</strong>
                        </div>
                    </div>

                    <div className="certificate-stat-card stat-issued">
                        <div className="certificate-stat-icon">🏆</div>

                        <div>
                            <span>Certificates Issued</span>
                            <strong>{issuedCertificates}</strong>
                        </div>
                    </div>

                    <div className="certificate-stat-card stat-eligible">
                        <div className="certificate-stat-icon">⭐</div>

                        <div>
                            <span>Eligible to Issue</span>
                            <strong>{eligibleCertificates}</strong>
                        </div>
                    </div>
                </section>

                {/* ==================================
                    CERTIFICATES SECTION
                ================================== */}
                <section className="recent-section certificate-list-section">

                    <div className="section-heading-row certificate-list-heading">
                        <div>
                            <h2>Your Certificates</h2>

                            <p>
                                Search and manage your completed interview certificates.
                            </p>
                        </div>

                        <span className="certificate-result-count">
                            {filteredCertificates.length} of {totalCertificates}
                        </span>
                    </div>

                    {/* LOADING */}
                    {loading && (
                        <div className="dashboard-loading">
                            <div className="dashboard-loader">⏳</div>

                            <h2>Loading Certificates...</h2>

                            <p>
                                Please wait while we fetch your certificates.
                            </p>
                        </div>
                    )}

                    {/* ERROR */}
                    {!loading && error && (
                        <div className="empty-interviews">
                            <div className="empty-interviews-icon">⚠️</div>

                            <h3>Unable to Load Certificates</h3>

                            <p>{error}</p>

                            <button
                                type="button"
                                className="certificate-clear-button"
                                onClick={loadCertificates}
                            >
                                Try Again
                            </button>
                        </div>
                    )}

                    {!loading && !error && (
                        <>
                            {/* SEARCH TOOLBAR */}
                            <div
                                className="certificate-search-panel"
                                ref={advancedFiltersRef}
                            >
                                <div className="certificate-search-row">
                                    <div className="certificate-search-box">
                                        <span className="certificate-search-icon">
                                            🔍
                                        </span>

                                        <input
                                            type="search"
                                            value={searchTerm}
                                            onChange={(event) =>
                                                setSearchTerm(event.target.value)
                                            }
                                            placeholder="Search by job role, certificate ID or interview ID..."
                                            aria-label="Search certificates"
                                        />

                                        {searchTerm && (
                                            <button
                                                type="button"
                                                className="certificate-search-clear"
                                                onClick={() => setSearchTerm("")}
                                                aria-label="Clear search"
                                            >
                                                ×
                                            </button>
                                        )}
                                    </div>

                                    <button
                                        type="button"
                                        className={`certificate-filter-toggle ${showAdvancedFilters ? "active" : ""
                                            }`}
                                        onClick={() =>
                                            setShowAdvancedFilters((previous) => !previous)
                                        }
                                        aria-expanded={showAdvancedFilters}
                                    >
                                        <span>⚙️</span>
                                        Advanced Filters
                                        <span className="filter-chevron">
                                            {showAdvancedFilters ? "−" : "+"}
                                        </span>
                                    </button>
                                </div>

                                {/* ADVANCED FILTERS */}
                                {showAdvancedFilters && (
                                    <div className="certificate-advanced-filters">

                                        <div className="certificate-filter-field">
                                            <label htmlFor="certificate-status">
                                                Certificate Status
                                            </label>

                                            <select
                                                id="certificate-status"
                                                value={filters.status}
                                                onChange={(event) =>
                                                    updateFilter("status", event.target.value)
                                                }
                                            >
                                                <option value="all">All Statuses</option>
                                                <option value="issued">Issued</option>
                                                <option value="eligible">Eligible</option>
                                                <option value="not_eligible">Not Eligible</option>
                                            </select>
                                        </div>

                                        <div className="certificate-filter-field">
                                            <label htmlFor="certificate-role">
                                                Job Role
                                            </label>

                                            <select
                                                id="certificate-role"
                                                value={filters.role}
                                                onChange={(event) =>
                                                    updateFilter("role", event.target.value)
                                                }
                                            >
                                                <option value="all">All Job Roles</option>

                                                {roleOptions.map((role) => (
                                                    <option key={role} value={role}>
                                                        {role}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        <div className="certificate-filter-field">
                                            <label htmlFor="certificate-min-score">
                                                Minimum Score (%)
                                            </label>

                                            <input
                                                id="certificate-min-score"
                                                type="number"
                                                min="0"
                                                max="100"
                                                placeholder="e.g. 70"
                                                value={filters.minScore}
                                                onChange={(event) =>
                                                    updateFilter("minScore", event.target.value)
                                                }
                                            />
                                        </div>

                                        <div className="certificate-filter-field">
                                            <label htmlFor="certificate-max-score">
                                                Maximum Score (%)
                                            </label>

                                            <input
                                                id="certificate-max-score"
                                                type="number"
                                                min="0"
                                                max="100"
                                                placeholder="e.g. 100"
                                                value={filters.maxScore}
                                                onChange={(event) =>
                                                    updateFilter("maxScore", event.target.value)
                                                }
                                            />
                                        </div>

                                        <div className="certificate-filter-field">
                                            <label htmlFor="certificate-from-date">
                                                Issued From
                                            </label>

                                            <input
                                                id="certificate-from-date"
                                                type="date"
                                                value={filters.fromDate}
                                                onChange={(event) =>
                                                    updateFilter("fromDate", event.target.value)
                                                }
                                            />
                                        </div>

                                        <div className="certificate-filter-field">
                                            <label htmlFor="certificate-to-date">
                                                Issued To
                                            </label>

                                            <input
                                                id="certificate-to-date"
                                                type="date"
                                                min={filters.fromDate || undefined}
                                                value={filters.toDate}
                                                onChange={(event) =>
                                                    updateFilter("toDate", event.target.value)
                                                }
                                            />
                                        </div>

                                        <div className="certificate-filter-actions">
                                            <button
                                                type="button"
                                                className="certificate-clear-button"
                                                onClick={clearFilters}
                                            >
                                                ↺ Clear Filters
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {hasActiveFilters && (
                                    <div className="certificate-active-filters">
                                        <span>
                                            Showing {filteredCertificates.length} matching result(s)
                                        </span>

                                        <button
                                            type="button"
                                            onClick={clearFilters}
                                        >
                                            Clear all
                                        </button>
                                    </div>
                                )}
                            </div>

                            {/* CERTIFICATE CARDS */}
                            {filteredCertificates.length > 0 ? (
                                <div className="certificate-card-grid">

                                    {filteredCertificates.map((certificate, index) => {
                                        const certificateKey =
                                            certificate.certificate_id ||
                                            certificate._id ||
                                            certificate.interview_id ||
                                            `certificate-${index}`;

                                        const issued = isIssued(certificate);
                                        const eligible = isEligible(certificate);

                                        const interviewId =
                                            certificate.interview_id ||
                                            certificate.interview_code;

                                        const isCurrentlyIssuing =
                                            issuingId === interviewId;

                                        return (
                                            <article
                                                className={`certificate-card ${issued
                                                    ? "certificate-card-issued"
                                                    : eligible
                                                        ? "certificate-card-eligible"
                                                        : "certificate-card-ineligible"
                                                    }`}
                                                key={certificateKey}
                                            >
                                                {/* CARD TOP */}
                                                <div className="certificate-card-top">
                                                    <div className="certificate-card-icon">
                                                        🏆
                                                    </div>

                                                    <span
                                                        className={`certificate-status-badge ${issued
                                                            ? "status-issued"
                                                            : eligible
                                                                ? "status-eligible"
                                                                : "status-ineligible"
                                                            }`}
                                                    >
                                                        {issued
                                                            ? "✓ Issued"
                                                            : eligible
                                                                ? "✓ Eligible"
                                                                : "✕ Not Eligible"}
                                                    </span>
                                                </div>

                                                {/* CARD DETAILS */}
                                                <div className="certificate-card-details">
                                                    <h3>{getRole(certificate)}</h3>

                                                    <div className="certificate-card-meta">
                                                        <div className="certificate-meta-item">
                                                            <span>Certificate ID</span>
                                                            <strong>
                                                                {certificate.certificate_id || "Pending issuance"}
                                                            </strong>
                                                        </div>

                                                        <div className="certificate-meta-item">
                                                            <span>Interview Score</span>
                                                            <strong>
                                                                {certificate.score !== undefined &&
                                                                    certificate.score !== null
                                                                    ? `${certificate.score}%`
                                                                    : "Not available"}
                                                            </strong>
                                                        </div>

                                                        <div className="certificate-meta-item">
                                                            <span>Issue Date</span>
                                                            <strong>
                                                                {issued
                                                                    ? formatDate(certificate.issued_at)
                                                                    : "Not issued yet"}
                                                            </strong>
                                                        </div>

                                                        <div className="certificate-meta-item">
                                                            <span>Interview ID</span>
                                                            <strong>
                                                                {interviewId || "Not available"}
                                                            </strong>
                                                        </div>
                                                    </div>
                                                </div>


                                                {/* CARD FOOTER */}
                                                <div className="certificate-card-footer">
                                                    {issued ? (
                                                        <>
                                                            <span className="certificate-footer-note">
                                                                <span>✓</span>
                                                                Certificate issued successfully
                                                            </span>

                                                            <button
                                                                type="button"
                                                                className="certificate-action-button certificate-download-button"
                                                                onClick={() =>
                                                                    handleDownload(certificate.certificate_id)
                                                                }
                                                                disabled={downloadingId === certificate.certificate_id}
                                                            >
                                                                <span>↓</span>
                                                                {downloadingId === certificate.certificate_id
                                                                    ? "Downloading..."
                                                                    : "Download PDF"}
                                                            </button>
                                                        </>
                                                    ) : eligible ? (
                                                        <>
                                                            <span className="certificate-footer-note">
                                                                Ready to be issued
                                                            </span>

                                                            <button
                                                                type="button"
                                                                className="certificate-action-button certificate-issue-button"
                                                                onClick={() => handleIssueCertificate(interviewId)}
                                                                disabled={isCurrentlyIssuing || !interviewId}
                                                            >
                                                                {isCurrentlyIssuing
                                                                    ? "Issuing..."
                                                                    : "🏆 Issue Certificate"}
                                                            </button>
                                                        </>
                                                    ) : (
                                                        <span className="certificate-footer-note certificate-ineligible-note">
                                                            Minimum 70% score required
                                                        </span>
                                                    )}
                                                </div>
                                            </article>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="certificate-no-results">
                                    <div>🔎</div>

                                    <h3>
                                        {certificates.length === 0
                                            ? "No Certificates Yet"
                                            : "No Matching Certificates"}
                                    </h3>

                                    <p>
                                        {certificates.length === 0
                                            ? "Complete your eligible AI mock interviews to earn certificates. Your interviews will appear here."
                                            : "Try changing your search text or filters to find certificates."}
                                    </p>

                                    {hasActiveFilters ? (
                                        <button
                                            type="button"
                                            className="certificate-clear-button"
                                            onClick={clearFilters}
                                        >
                                            Clear Search & Filters
                                        </button>
                                    ) : (
                                        <Link
                                            to="/interview/setup"
                                            className="certificate-action-button certificate-issue-button"
                                        >
                                            Start New Interview →
                                        </Link>
                                    )}
                                </div>
                            )}
                        </>
                    )}
                </section>
            </main>
        </div>
    );
}

export default Certificates;
