import random
from io import BytesIO
from datetime import datetime
from bson import ObjectId
from xml.sax.saxutils import escape

from flask import Blueprint, jsonify, send_file
from flask_jwt_extended import jwt_required, get_jwt_identity

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfgen import canvas
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics.shapes import Drawing
from reportlab.graphics import renderPDF

FRONTEND_URL = "https://nextcandidate.vercel.app"

from database import interviews, users, certificates

certificates_bp = Blueprint("certificates_bp", __name__)


# ==========================================
# GENERATE UNIQUE CERTIFICATE CODE
# ==========================================
def generate_certificate_code():
    while True:
        code = f"CER-{random.randint(100000, 999999)}"

        existing_certificate = certificates.find_one({"certificate_id": code})

        if not existing_certificate:
            return code


# ==========================================
# PREMIUM LIGHT THEME CERTIFICATE PDF
# ==========================================
def generate_certificate_pdf(certificate):

    buffer = BytesIO()
    page_width, page_height = landscape(A4)
    pdf = canvas.Canvas(buffer, pagesize=landscape(A4))

    # PREMIUM LIGHT COLOURS
    ivory = colors.HexColor("#FFFCF5")
    lavender = colors.HexColor("#7955B5")
    light_lavender = colors.HexColor("#EEE7FA")
    soft_gold = colors.HexColor("#C6A45B")
    dark_text = colors.HexColor("#403653")
    muted_text = colors.HexColor("#81788E")

    # CERTIFICATE DATA
    candidate_name = certificate.get("candidate_name", "Candidate")
    job_role = certificate.get("job_role", "Professional Interview")

    safe_name = escape(str(candidate_name))
    safe_role = escape(str(job_role))

    # BACKGROUND
    pdf.setFillColor(ivory)
    pdf.rect(0, 0, page_width, page_height, fill=1, stroke=0)
    pdf.setStrokeColor(soft_gold)
    pdf.setLineWidth(2)

    pdf.roundRect(
        10 * mm,
        10 * mm,
        page_width - 20 * mm,
        page_height - 20 * mm,
        5 * mm,
        fill=0,
        stroke=1,
    )

    pdf.setStrokeColor(colors.HexColor("#D8C9EE"))
    pdf.setLineWidth(0.8)

    pdf.roundRect(
        13 * mm,
        13 * mm,
        page_width - 26 * mm,
        page_height - 26 * mm,
        4 * mm,
        fill=0,
        stroke=1,
    )

    # PREMIUM DECORATIVE CORNER ORNAMENTS
    pdf.saveState()
    pdf.setStrokeColor(soft_gold)
    pdf.setLineWidth(1.2)

    x = 19 * mm
    y = page_height - 19 * mm

    path = pdf.beginPath()
    path.moveTo(x + 1 * mm, y - 10 * mm)
    path.curveTo(
        x + 1 * mm, y - 2 * mm, x + 2 * mm, y - 1 * mm, x + 10 * mm, y - 1 * mm
    )
    pdf.drawPath(path)

    path = pdf.beginPath()
    path.moveTo(x + 3 * mm, y - 7 * mm)
    path.curveTo(x + 4 * mm, y - 3 * mm, x + 5 * mm, y - 3 * mm, x + 7 * mm, y - 3 * mm)
    pdf.drawPath(path)

    x = page_width - 19 * mm
    y = page_height - 19 * mm

    path = pdf.beginPath()
    path.moveTo(x - 1 * mm, y - 10 * mm)
    path.curveTo(
        x - 1 * mm, y - 2 * mm, x - 2 * mm, y - 1 * mm, x - 10 * mm, y - 1 * mm
    )
    pdf.drawPath(path)

    path = pdf.beginPath()
    path.moveTo(x - 3 * mm, y - 7 * mm)
    path.curveTo(x - 4 * mm, y - 3 * mm, x - 5 * mm, y - 3 * mm, x - 7 * mm, y - 3 * mm)
    pdf.drawPath(path)

    # BOTTOM CORNER ACCENTS
    for x in [19 * mm, page_width - 19 * mm]:
        pdf.setFillColor(soft_gold)
        pdf.circle(x, 19 * mm, 2.2 * mm, fill=1, stroke=0)

    pdf.restoreState()

    # TOP BRANDING
    pdf.setFillColor(lavender)
    pdf.setFont("Helvetica-Bold", 19)

    pdf.drawCentredString(page_width / 2, page_height - 27 * mm, "AI INTERVIEW ASSIST")

    pdf.setFillColor(muted_text)
    pdf.setFont("Helvetica", 8)

    pdf.drawCentredString(
        page_width / 2, page_height - 33 * mm, "TRUST  •  PRACTISE  •  SUCCESS"
    )

    # DECORATIVE DIVIDER
    pdf.setStrokeColor(soft_gold)
    pdf.setLineWidth(1)

    pdf.line(
        page_width / 2 - 38 * mm,
        page_height - 38 * mm,
        page_width / 2 + 38 * mm,
        page_height - 38 * mm,
    )

    # MAIN HEADING
    pdf.setFillColor(lavender)
    pdf.setFont("Helvetica-Bold", 27)
    pdf.drawCentredString(
        page_width / 2, page_height - 55 * mm, "CERTIFICATE OF ACHIEVEMENT"
    )
    pdf.setFillColor(muted_text)
    pdf.setFont("Helvetica", 11)
    pdf.drawCentredString(
        page_width / 2,
        page_height - 65 * mm,
        "This certificate is proudly presented to",
    )

    # CANDIDATE NAME
    pdf.setFillColor(dark_text)
    pdf.setFont("Helvetica-Bold", 25)

    pdf.drawCentredString(
        page_width / 2, page_height - 82 * mm, str(candidate_name)[:45]
    )
    pdf.setStrokeColor(soft_gold)
    pdf.setLineWidth(1.2)
    pdf.line(
        page_width / 2 - 35 * mm,
        page_height - 87 * mm,
        page_width / 2 + 35 * mm,
        page_height - 87 * mm,
    )

    # ACHIEVEMENT PARAGRAPH
    try:
        overall_score = float(certificate.get("overall_score", 0))
    except (ValueError, TypeError):
        overall_score = 0

    achievement_text = (
        f"for successfully completing an "
        f"<b>AI-Powered Interview in the role of {safe_role}</b> "
        f"with an overall score of <b>{overall_score:g}%</b>. "
        "This achievement recognizes the candidate's knowledge, "
        "confidence, dedication, and active participation throughout "
        "the interview process."
        "<br/><br/>"
        "<font color='#7955B5'><b>"
        "Congratulations on this remarkable achievement!"
        "</b></font>"
    )

    paragraph_style = ParagraphStyle(
        "Achievement",
        fontName="Helvetica",
        fontSize=10,
        leading=16,
        textColor=muted_text,
        alignment=1,
        spaceAfter=0,
    )
    achievement_paragraph = Paragraph(achievement_text, paragraph_style)
    paragraph_width = 165 * mm
    paragraph_width, paragraph_height = achievement_paragraph.wrap(
        paragraph_width, 35 * mm
    )
    achievement_paragraph.drawOn(
        pdf,
        (page_width - paragraph_width) / 2,
        page_height - 95 * mm - paragraph_height,
    )

    # LEFT COLUMN - CERTIFICATE ID & ISSUE DATE
    left_label_x = 25 * mm
    left_value_x = 50 * mm

    # CERTIFICATE ID
    pdf.setFillColor(dark_text)
    pdf.setFont("Helvetica-Bold", 8)
    pdf.drawString(left_label_x, 36 * mm, "CERTIFICATE ID:")

    pdf.setFillColor(muted_text)
    pdf.setFont("Helvetica", 9)
    pdf.drawString(left_value_x, 36 * mm, str(certificate.get("certificate_id", "")))

    # DATE OF ISSUE
    issued_at = certificate.get("issued_at")

    if isinstance(issued_at, datetime):
        issue_date = issued_at.strftime("%d %B %Y")
    else:
        issue_date = str(issued_at or "")

    pdf.setFillColor(dark_text)
    pdf.setFont("Helvetica-Bold", 8)
    pdf.drawString(left_label_x, 27 * mm, "DATE OF ISSUE:")

    pdf.setFillColor(muted_text)
    pdf.setFont("Helvetica", 9)
    pdf.drawString(left_value_x, 27 * mm, issue_date)

    # CENTER COLUMN - AUTHORIZED SIGNATORY
    signature_x = page_width / 2
    signature_y = 33 * mm
    pdf.saveState()
    pdf.setStrokeColor(lavender)
    pdf.setLineWidth(1.1)
    signature_path = pdf.beginPath()
    signature_path.moveTo(signature_x - 12 * mm, signature_y + 1 * mm)
    signature_path.curveTo(
        signature_x - 7 * mm,
        signature_y + 9 * mm,
        signature_x - 5 * mm,
        signature_y - 5 * mm,
        signature_x,
        signature_y + 3 * mm,
    )

    signature_path.curveTo(
        signature_x + 3 * mm,
        signature_y + 8 * mm,
        signature_x + 2 * mm,
        signature_y - 3 * mm,
        signature_x + 8 * mm,
        signature_y + 2 * mm,
    )

    pdf.drawPath(signature_path)

    # SIGNATURE UNDERLINE
    pdf.setStrokeColor(soft_gold)
    pdf.setLineWidth(0.8)
    pdf.line(signature_x - 15 * mm, 30 * mm, signature_x + 15 * mm, 30 * mm)

    # SIGNATORY LABEL
    pdf.setFillColor(lavender)
    pdf.setFont("Helvetica-Bold", 6.5)
    pdf.drawCentredString(signature_x, 24 * mm, "AUTHORIZED SIGNATORY")
    pdf.restoreState()

    # RIGHT COLUMN - QR CODE ONLY
    certificate_id = certificate.get("certificate_id", "")
    verification_url = f"{FRONTEND_URL}/verify-certificate/{certificate_id}"
    qr_code = QrCodeWidget(verification_url)
    qr_bounds = qr_code.getBounds()
    qr_width = qr_bounds[2] - qr_bounds[0]
    qr_height = qr_bounds[3] - qr_bounds[1]
    qr_size = 21 * mm
    qr_drawing = Drawing(
        qr_size,
        qr_size,
        transform=[
            qr_size / qr_width,
            0,
            0,
            qr_size / qr_height,
            0,
            0,
        ],
    )
    qr_drawing.add(qr_code)

    # BOTTOM RIGHT POSITION
    qr_x = page_width - 49 * mm
    qr_y = 27 * mm

    renderPDF.draw(qr_drawing, pdf, qr_x, qr_y)

    # QR CODE LABEL
    pdf.setFillColor(lavender)
    pdf.setFont("Helvetica-Bold", 6)

    pdf.drawCentredString(qr_x + qr_size / 2, 24 * mm, "VERIFY CERTIFICATE")

    # FOOTER BRAND LINE
    pdf.setStrokeColor(colors.HexColor("#D8C9EE"))
    pdf.line(25 * mm, 22 * mm, page_width - 25 * mm, 22 * mm)
    pdf.setFillColor(lavender)
    pdf.setFont("Helvetica-Bold", 8)

    pdf.drawCentredString(
        page_width / 2, 16 * mm, "AI INTERVIEW ASSIST  |  TRUST • PRACTISE • SUCCESS"
    )

    # SAVE PDF
    pdf.save()
    buffer.seek(0)

    return buffer


# ==========================================
# GET MY CERTIFICATES
# ==========================================
@certificates_bp.route("/api/certificates", methods=["GET"])
@jwt_required()
def get_my_certificates():

    try:
        user_id = get_jwt_identity()

        # Fetch completed interviews having generated results
        completed_interviews = interviews.find(
            {"user_id": user_id, "overall_result": {"$exists": True, "$ne": None}}
        ).sort("_id", -1)

        certificates_list = []

        user = users.find_one({"user_id": user_id})

        if not user:
            user = users.find_one({"_id": user_id})

        if not user:
            try:
                user = users.find_one({"_id": ObjectId(user_id)})
            except Exception:
                pass

        if not user:
            return jsonify({"success": False, "message": "User not found"}), 404

        user_name = user.get("name", user.get("full_name", "Candidate"))

        for interview in completed_interviews:

            overall_result = interview.get("overall_result", {})

            interview_code = interview.get("interview_code", "")

            # Certificate issuance will be implemented separately.
            # Do not treat every completed interview as an issued certificate.

            existing_certificate = certificates.find_one(
                {"interview_code": interview_code, "user_id": user_id}
            )

            certificates_list.append(
                {
                    "interview_id": interview_code,
                    "certificate_id": (
                        existing_certificate.get("certificate_id")
                        if existing_certificate
                        else None
                    ),
                    "candidate_name": user_name,
                    "job_role": interview.get("job_role", ""),
                    "experience_level": interview.get("experience_level", ""),
                    "interview_type": interview.get("interview_type", ""),
                    "score": overall_result.get("overall_score", 0),
                    "performance_level": overall_result.get("performance_level", ""),
                    "status": (
                        existing_certificate.get("status")
                        if existing_certificate
                        else "not_issued"
                    ),
                    "issued_at": (
                        existing_certificate.get("issued_at").isoformat()
                        if existing_certificate
                        and existing_certificate.get("issued_at")
                        else None
                    ),
                    "revoked_at": (
                        existing_certificate.get("revoked_at").isoformat()
                        if existing_certificate
                        and isinstance(existing_certificate.get("revoked_at"), datetime)
                        else None
                    ),
                }
            )
        return (
            jsonify(
                {
                    "success": True,
                    "message": "Interview certificate records retrieved successfully",
                    "certificates": certificates_list,
                }
            ),
            200,
        )

    except Exception as e:
        print("Get Certificates Error:", str(e))

        return (
            jsonify({"success": False, "message": "Unable to retrieve certificates"}),
            500,
        )


# ==========================================
# ISSUE CERTIFICATE
# ==========================================
@certificates_bp.route("/api/certificates/issue/<interview_code>", methods=["POST"])
@jwt_required()
def issue_certificate(interview_code):

    try:
        user_id = get_jwt_identity()

        # FIND INTERVIEW BELONGING TO LOGGED-IN USER
        interview = interviews.find_one(
            {"interview_code": interview_code, "user_id": user_id}
        )

        if not interview:
            return jsonify({"success": False, "message": "Interview not found"}), 404

        # CHECK INTERVIEW COMPLETION
        if interview.get("status") != "completed":
            return (
                jsonify(
                    {"success": False, "message": "Interview is not completed yet"}
                ),
                400,
            )

        # CHECK OVERALL RESULT
        overall_result = interview.get("overall_result")

        if not isinstance(overall_result, dict):
            return (
                jsonify(
                    {"success": False, "message": "Interview result is not available"}
                ),
                400,
            )

        # CHECK ELIGIBILITY (70% MINIMUM)
        try:
            overall_score = float(overall_result.get("overall_score", 0))
        except (ValueError, TypeError):
            overall_score = 0

        if overall_score < 70:
            return (
                jsonify(
                    {
                        "success": False,
                        "message": "Minimum 70% score is required for certificate eligibility",
                        "overall_score": overall_score,
                        "required_score": 70,
                    }
                ),
                403,
            )

        # CHECK EXISTING CERTIFICATE
        existing_certificate = certificates.find_one({"interview_code": interview_code})

        if existing_certificate:
            return (
                jsonify(
                    {
                        "success": True,
                        "message": "Certificate already issued",
                        "certificate": {
                            "certificate_id": existing_certificate.get(
                                "certificate_id"
                            ),
                            "interview_code": existing_certificate.get(
                                "interview_code"
                            ),
                            "status": existing_certificate.get("status"),
                            "issued_at": existing_certificate.get("issued_at"),
                        },
                    }
                ),
                200,
            )

        # FIND REGISTERED USER
        user = users.find_one({"user_id": user_id})

        if not user:
            user = users.find_one({"_id": user_id})

        if not user:
            try:
                user = users.find_one({"_id": ObjectId(user_id)})
            except Exception:
                pass

        if not user:
            return jsonify({"success": False, "message": "User not found"}), 404

        candidate_name = (
            user.get("name")
            or user.get("full_name")
            or user.get("username")
            or "Candidate"
        )

        # GENERATE UNIQUE CERTIFICATE ID
        certificate_code = generate_certificate_code()

        issued_at = datetime.utcnow()

        # CREATE CERTIFICATE DOCUMENT
        certificate_document = {
            "certificate_id": certificate_code,
            "user_id": user_id,
            "interview_code": interview_code,
            "interview_object_id": str(interview.get("_id")),
            "candidate_name": candidate_name,
            "job_role": interview.get("job_role", ""),
            "experience_level": interview.get("experience_level", ""),
            "interview_type": interview.get("interview_type", ""),
            "difficulty": interview.get("difficulty", ""),
            "overall_score": overall_score,
            "performance_level": overall_result.get("performance_level", ""),
            "status": "issued",
            "issued_at": issued_at,
            "revoked_at": None,
        }

        # SAVE CERTIFICATE IN MONGODB
        certificates.insert_one(certificate_document)

        return (
            jsonify(
                {
                    "success": True,
                    "message": "Certificate issued successfully",
                    "certificate": {
                        "certificate_id": certificate_code,
                        "interview_code": interview_code,
                        "candidate_name": candidate_name,
                        "overall_score": overall_score,
                        "job_role": interview.get("job_role", ""),
                        "status": "issued",
                        "issued_at": issued_at.isoformat(),
                    },
                }
            ),
            201,
        )

    except Exception as e:
        print("Issue Certificate Error:", str(e))

        return (
            jsonify({"success": False, "message": "Unable to issue certificate"}),
            500,
        )


# ==========================================
# DOWNLOAD MY CERTIFICATE PDF
# ==========================================
@certificates_bp.route("/api/certificates/download/<certificate_id>", methods=["GET"])
@jwt_required()
def download_certificate(certificate_id):

    try:
        user_id = get_jwt_identity()

        # FIND CERTIFICATE BELONGING TO LOGGED-IN USER
        certificate = certificates.find_one(
            {"certificate_id": certificate_id, "user_id": user_id}
        )

        if not certificate:
            return jsonify({"success": False, "message": "Certificate not found"}), 404

        # CHECK CERTIFICATE STATUS
        if certificate.get("status") != "issued":
            return (
                jsonify(
                    {
                        "success": False,
                        "message": "This certificate is not valid for download",
                    }
                ),
                403,
            )

        # GENERATE PDF
        pdf_buffer = generate_certificate_pdf(certificate)

        return send_file(
            pdf_buffer,
            mimetype="application/pdf",
            as_attachment=True,
            download_name=f"{certificate_id}.pdf",
        )

    except Exception as e:
        print("Download Certificate Error:", str(e))

        return (
            jsonify({"success": False, "message": "Unable to download certificate"}),
            500,
        )


# ==========================================
# PUBLIC CERTIFICATE VERIFICATION
# ==========================================
@certificates_bp.route("/api/certificates/verify/<certificate_id>", methods=["GET"])
def verify_certificate(certificate_id):

    try:
        certificate = certificates.find_one({"certificate_id": certificate_id})

        # CERTIFICATE NOT FOUND
        if not certificate:
            return (
                jsonify(
                    {
                        "success": True,
                        "valid": False,
                        "status": "invalid",
                        "message": "No certificate was found with the provided Certificate ID. Please verify the ID and try again.",
                    }
                ),
                404,
            )

        # CHECK CERTIFICATE STATUS
        certificate_status = certificate.get("status", "invalid")

        if certificate_status != "issued":
            return (
                jsonify(
                    {
                        "success": True,
                        "valid": False,
                        "status": certificate_status,
                        "message": "This certificate is not valid",
                    }
                ),
                200,
            )

        issued_at = certificate.get("issued_at")

        if isinstance(issued_at, datetime):
            issued_at = issued_at.isoformat()
        else:
            issued_at = str(issued_at or "")

        return (
            jsonify(
                {
                    "success": True,
                    "valid": True,
                    "status": "issued",
                    "message": "Certificate verified successfully",
                    "certificate": {
                        "certificate_id": certificate.get("certificate_id"),
                        "candidate_name": certificate.get("candidate_name"),
                        "job_role": certificate.get("job_role"),
                        "overall_score": certificate.get("overall_score"),
                        "performance_level": certificate.get("performance_level"),
                        "issued_at": issued_at,
                    },
                }
            ),
            200,
        )

    except Exception as e:
        print("Certificate Verification Error:", str(e))

        return (
            jsonify({"success": False, "message": "Unable to verify certificate"}),
            500,
        )
