import { useState } from "react";
import { useNavigate } from "react-router-dom";

import api from "../../services/api";
import "../../context/Admin/AdminUpdateEmails.css";

function AdminUpdateEmails() {
    const navigate = useNavigate();

    const [version, setVersion] = useState("");
    const [releaseNotes, setReleaseNotes] = useState("");
    const [preview, setPreview] = useState(null);
    const [editedEmailBody, setEditedEmailBody] = useState("");

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [showConfirm, setShowConfirm] = useState(false);

    // GENERATE EMAIL PREVIEW
    const handlePreview = async (event) => {
        event.preventDefault();

        setError("");
        setSuccess("");
        setPreview(null);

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
                setEditedEmailBody(response.data.email_body || "");
            } else {
                setError(
                    response.data?.message ||
                    "Unable to generate email preview."
                );
            }
        } catch (err) {
            console.error("Update email preview error:", err);

            if (err.response?.status === 401) {
                setError("Session expired. Please log in again.");
            } else if (err.response?.status === 403) {
                setError("Admin access denied.");
            } else {
                setError(
                    err.response?.data?.message ||
                    err.message ||
                    "Unable to generate preview. Please try again."
                );
            }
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
        } catch (err) {
            console.error("Update email sending error:", err);

            if (err.response?.status === 401) {
                setError("Session expired. Please log in again.");
            } else if (err.response?.status === 403) {
                setError("Admin access denied.");
            } else {
                setError(
                    err.response?.data?.message ||
                    err.message ||
                    "Unable to send update emails. Please try again."
                );
            }
        } finally {
            setLoading(false);
        }
    };

    // CLEAR PREVIEW WHEN FORM CHANGES
    const handleVersionChange = (event) => {
        setVersion(event.target.value);
        setPreview(null);
        setError("");
        setSuccess("");
    };

    const handleReleaseNotesChange = (event) => {
        setReleaseNotes(event.target.value);
        setPreview(null);
        setError("");
        setSuccess("");
    };

    return (
        <main className="admin-update-page">
            {/* PAGE CONTENT */}
            <div className="update-page-container">
                {/* PAGE HEADER */}
                <header className="update-page-header">
                    <div>
                        <p className="update-header-eyebrow">
                            ADMINISTRATION
                        </p>

                        <h1>Mobile App Update Emails</h1>

                        <p>
                            Manage and send mobile app release announcements.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="update-header-back"
                        onClick={() => navigate("/admin-dashboard")}
                    >
                        ← Dashboard
                    </button>
                </header>

                {/* ERROR MESSAGE */}
                {error && (
                    <div
                        className="update-alert update-alert-error"
                        role="alert"
                    >
                        <span>⚠️</span>
                        <p>{error}</p>

                        {error.includes("Session expired") && (
                            <button
                                type="button"
                                onClick={() => navigate("/login", {
                                    replace: true
                                })}
                            >
                                Login Again
                            </button>
                        )}
                    </div>
                )}

                {/* SUCCESS MESSAGE */}
                {success && (
                    <div
                        className="update-alert update-alert-success"
                        role="status"
                    >
                        <span>✅</span>
                        <p>{success}</p>
                    </div>
                )}

                {/* MAIN CONTENT GRID */}
                <div className="update-main-grid">
                    {/* RELEASE FORM */}
                    <section className="update-form-card">
                        <div className="update-card-heading">
                            <div className="update-heading-icon purple">
                                🚀
                            </div>

                            <div>
                                <span className="update-step-label">
                                    STEP 01
                                </span>

                                <h2>Release Information</h2>

                                <p>
                                    Add your latest mobile app release details.
                                </p>
                            </div>
                        </div>

                        <form onSubmit={handlePreview}>
                            <div className="update-form-group">
                                <label htmlFor="app-version">
                                    Mobile App Version
                                    <span>*</span>
                                </label>

                                <input
                                    id="app-version"
                                    type="text"
                                    placeholder="Example: 1.0.2"
                                    value={version}
                                    onChange={handleVersionChange}
                                    disabled={loading}
                                    maxLength={30}
                                    required
                                />

                                <small>
                                    Enter the exact version from your update
                                    configuration.
                                </small>
                            </div>

                            <div className="update-form-group">
                                <label htmlFor="release-notes">
                                    Release Notes
                                    <span>*</span>
                                </label>

                                <textarea
                                    id="release-notes"
                                    rows={7}
                                    maxLength={3000}
                                    placeholder={`Example:

• Improved app performance
• Fixed login issues
• Updated notification system`}
                                    value={releaseNotes}
                                    onChange={handleReleaseNotesChange}
                                    disabled={loading}
                                    required
                                />

                                <div className="update-character-count">
                                    {releaseNotes.length}/3000 characters
                                </div>
                            </div>

                            <button
                                type="button"
                                className="update-preview-button"
                                onClick={handlePreview}
                                disabled={loading}
                            >
                                {loading ? "Loading Preview..." : "✉ Preview Email"}
                            </button>
                        </form>
                    </section>

                    {/* SIDE INFORMATION */}
                    <aside className="update-side-card">
                        <div className="update-side-icon">
                            💡
                        </div>

                        <h3>Before You Send</h3>

                        <p>
                            Follow these simple steps to announce your
                            mobile app release safely.
                        </p>

                        <div className="update-tip-list">
                            <div>
                                <span>01</span>
                                <p>
                                    Enter the correct app version.
                                </p>
                            </div>

                            <div>
                                <span>02</span>
                                <p>
                                    Add clear release notes.
                                </p>
                            </div>

                            <div>
                                <span>03</span>
                                <p>
                                    Preview the complete email.
                                </p>
                            </div>

                            <div>
                                <span>04</span>
                                <p>
                                    Confirm before sending.
                                </p>
                            </div>

                        </div>

                        <div className="update-side-warning">
                            <span>⚠️</span>
                            <p>
                                The same version campaign cannot be sent
                                again once it has been claimed.
                            </p>
                        </div>
                    </aside>
                </div>

                {/* EMAIL PREVIEW POPUP */}
                {preview && (
                    <div
                        className="email-preview-overlay"
                        onClick={() => setPreview(null)}
                    >
                        <div
                            className="email-preview-modal"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="email-modal-header">
                                <div>
                                    <span>EMAIL PREVIEW</span>
                                    <h2>Announcement Details</h2>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setPreview(null)}
                                    className="email-modal-close"
                                >
                                    ×
                                </button>
                            </div>

                            <div className="email-modal-details">
                                <div className="email-detail-subject">
                                    <span>Email Subject</span>
                                    <strong>{preview.subject}</strong>
                                </div>

                                <div className="email-detail-message">
                                    <span>Email Message</span>
                                    <textarea
                                        className="email-message-editor"
                                        value={editedEmailBody}
                                        onChange={(e) => setEditedEmailBody(e.target.value)}
                                        rows={12}
                                        placeholder="Enter email message..."
                                    />
                                </div>
                            </div>

                            <div className="email-modal-footer">
                                <button
                                    type="button"
                                    className="email-modal-send"
                                    onClick={() => setShowConfirm(true)}
                                    disabled={
                                        loading ||
                                        preview.version !== version.trim()
                                    }
                                >
                                    📧 Send Emails
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* CONFIRMATION MODAL */}
            {showConfirm && preview && (
                <div
                    className="update-modal-overlay"
                    onClick={(event) => {
                        if (event.target === event.currentTarget) {
                            setShowConfirm(false);
                        }
                    }}
                >
                    <div
                        className="update-confirm-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="update-confirm-heading"
                    >
                        <div className="update-confirm-icon">
                            📧
                        </div>

                        <span className="update-confirm-label">
                            FINAL CONFIRMATION
                        </span>

                        <h2 id="update-confirm-heading">
                            Send Update Emails?
                        </h2>

                        <p>
                            You are about to send the mobile app update
                            announcement to all eligible registered users.
                        </p>

                        <div className="update-confirm-details">
                            <div>
                                <span>App Version</span>
                                <strong>{preview.version}</strong>
                            </div>

                            <div>
                                <span>Recipients</span>
                                <strong>
                                    {preview.total_recipients} Users
                                </strong>
                            </div>
                        </div>

                        <div className="update-confirm-warning">
                            ⚠️ This action cannot be undone. The same
                            version campaign cannot be sent again.
                        </div>

                        <div className="update-confirm-actions">
                            <button
                                type="button"
                                className="update-cancel-button"
                                onClick={() => setShowConfirm(false)}
                                disabled={loading}
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                className="update-confirm-send-button"
                                onClick={handleSendEmails}
                                disabled={loading}
                            >
                                {loading
                                    ? "Sending..."
                                    : "Yes, Send Emails"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </main>
    );
}

export default AdminUpdateEmails;
