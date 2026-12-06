import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../services/api";
import "../context/VerifyCertificate.css";

function VerifyCertificate() {
    const { certificateId } = useParams();
    const navigate = useNavigate();

    const [searchId, setSearchId] = useState(certificateId || "");
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState(null);

    useEffect(() => {
        setSearchId(certificateId || "");
        setResult(null);

        if (!certificateId) return;

        let active = true;

        const verifyCertificate = async () => {
            try {
                setLoading(true);

                const response = await api.get(
                    `/api/certificates/verify/${encodeURIComponent(certificateId)}`
                );

                if (active) {
                    setResult(response.data);
                }
            } catch (error) {
                if (active) {
                    setResult(
                        error.response?.data || {
                            success: false,
                            valid: false,
                            status: "error",
                            message: "Unable to verify certificate."
                        }
                    );
                }
            } finally {
                if (active) setLoading(false);
            }
        };

        verifyCertificate();

        return () => {
            active = false;
        };
    }, [certificateId]);

    const handleSubmit = (e) => {
        e.preventDefault();

        const id = searchId.trim().toUpperCase();

        if (!id) return;

        navigate(`/verify-certificate/${encodeURIComponent(id)}`);
    };

    return (
        <div className="verify-certificate-page">

            <div className="verify-certificate-container">

                <div className="verify-certificate-header">
                    <div className="verify-certificate-icon">🏆</div>

                    <div className="verify-certificate-header-content">
                        <span>CERTIFICATE AUTHENTICITY</span>

                        <h1>Verify Certificate</h1>

                        <p>
                            Verify the authenticity of an AI Interview Assist
                            achievement certificate.
                        </p>
                    </div>
                </div>

                <form
                    className="verify-certificate-form"
                    onSubmit={handleSubmit}
                >
                    <label htmlFor="certificateId">
                        Certificate ID
                    </label>

                    <input
                        id="certificateId"
                        type="text"
                        placeholder="Example: CER-847894"
                        value={searchId}
                        onChange={(e) => setSearchId(e.target.value)}
                        required
                    />

                    <button type="submit" disabled={loading}>
                        Verify Certificate
                    </button>
                </form>

                {loading && (
                    <div className="verification-loading">
                        Verifying certificate...
                    </div>
                )}

                {!loading && result && (
                    <div
                        className={`verification-result ${result.valid
                            ? "verification-valid"
                            : "verification-invalid"
                            }`}
                    >
                        <h2>
                            {result.valid
                                ? "✓ Certificate Verified"
                                : "✕ Certificate Not Found"}
                        </h2>

                        <p>{result.message}</p>

                        {result.certificate && (
                            <div className="verification-details">

                                <p>
                                    <strong>Certificate ID:</strong>{" "}
                                    {result.certificate.certificate_id}
                                </p>

                                <p>
                                    <strong>Candidate Name:</strong>{" "}
                                    {result.certificate.candidate_name}
                                </p>

                                <p>
                                    <strong>Job Role:</strong>{" "}
                                    {result.certificate.job_role}
                                </p>

                                <p>
                                    <strong>Overall Score:</strong>{" "}
                                    {result.certificate.overall_score}%
                                </p>

                                <p>
                                    <strong>Performance:</strong>{" "}
                                    {result.certificate.performance_level}
                                </p>

                                <p>
                                    <strong>Issue Date:</strong>{" "}
                                    {result.certificate.issued_at
                                        ? new Date(
                                            result.certificate.issued_at
                                        ).toLocaleDateString("en-IN")
                                        : "Not available"}
                                </p>

                                <p>
                                    <strong>Status:</strong>{" "}
                                    {result.status}
                                </p>

                            </div>
                        )}
                    </div>
                )}

                <div className="verify-certificate-footer">
                    AI INTERVIEW ASSIST
                    <p>TRUST • PRACTISE • SUCCESS</p>
                </div>

            </div>
        </div>
    );
}

export default VerifyCertificate;
