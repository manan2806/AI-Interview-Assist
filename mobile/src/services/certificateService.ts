
import api from "./api";

// GET MY CERTIFICATES
export const getMyCertificates = async () => {
    const response = await api.get("/api/certificates");
    return response.data;
};

// ISSUE CERTIFICATE
export const issueCertificate = async (interviewCode: string) => {
    const response = await api.post(
        `/api/certificates/issue/${interviewCode}`
    );
    return response.data;
};

// VERIFY CERTIFICATE (PUBLIC API)
export const verifyCertificate = async (certificateId: string) => {
    const response = await api.get(
        `/api/certificates/verify/${certificateId}`
    );
    return response.data;
};

// DOWNLOAD CERTIFICATE PDF
export const downloadCertificate = async (certificateId: string) => {
    const response = await api.get(
        `/api/certificates/download/${certificateId}`,
        {
            responseType: "arraybuffer",
        }
    );

    return response.data;
};
