from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from datetime import datetime, timezone
import logging, database
from utils.auth_utils import admin_required
from push_notification_service import send_push_notification

push_bp = Blueprint("push_notifications", __name__)


# ==========================================
# REGISTER PUSH NOTIFICATION TOKEN
# ==========================================
@push_bp.route("/api/push/register", methods=["POST"])
@jwt_required()
def register_push_token():
    try:
        user_id = get_jwt_identity()

        data = request.get_json(silent=True)

        if not isinstance(data, dict):
            return (
                jsonify({"success": False, "message": "Please send valid JSON data."}),
                400,
            )

        expo_push_token = data.get("expo_push_token")
        platform = data.get("platform", "android")
        app_version = data.get("app_version", "")

        # VALIDATE PUSH TOKEN
        if not isinstance(expo_push_token, str):
            return (
                jsonify(
                    {"success": False, "message": "Valid Expo Push Token is required."}
                ),
                400,
            )

        expo_push_token = expo_push_token.strip()

        if not (
            expo_push_token.startswith("ExponentPushToken[")
            or expo_push_token.startswith("ExpoPushToken[")
        ) or not expo_push_token.endswith("]"):
            return (
                jsonify(
                    {"success": False, "message": "Invalid Expo Push Token format."}
                ),
                400,
            )

        # VALIDATE PLATFORM
        if platform not in ["android", "ios"]:
            return (
                jsonify({"success": False, "message": "Invalid device platform."}),
                400,
            )

        if not isinstance(app_version, str):
            return jsonify({"success": False, "message": "Invalid app version."}), 400

        if database.db is None:
            return (
                jsonify({"success": False, "message": "Database is not connected."}),
                500,
            )

        # VERIFY USER
        user = database.db["users"].find_one({"user_id": user_id})

        if not user:
            return jsonify({"success": False, "message": "User not found."}), 404

        if user.get("role") != "user":
            return (
                jsonify(
                    {
                        "success": False,
                        "message": "Push registration is only available for users.",
                    }
                ),
                403,
            )

        push_tokens = database.db["push_tokens"]

        now = datetime.now(timezone.utc).replace(tzinfo=None)

        # SAVE OR UPDATE TOKEN
        push_tokens.update_one(
            {"expo_push_token": expo_push_token},
            {
                "$set": {
                    "user_id": user_id,
                    "expo_push_token": expo_push_token,
                    "platform": platform,
                    "app_version": app_version,
                    "is_active": True,
                    "updated_at": now,
                },
                "$setOnInsert": {"created_at": now},
            },
            upsert=True,
        )

        return (
            jsonify(
                {
                    "success": True,
                    "message": "Push notification token registered successfully.",
                }
            ),
            200,
        )

    except Exception:
        logging.exception("Push token registration error")

        return (
            jsonify(
                {
                    "success": False,
                    "message": "Unable to register push notification token.",
                }
            ),
            500,
        )


# ==========================================
# DEACTIVATE PUSH NOTIFICATION TOKEN
# ==========================================
@push_bp.route("/api/push/unregister", methods=["POST"])
@jwt_required()
def unregister_push_token():
    try:
        user_id = get_jwt_identity()

        data = request.get_json(silent=True)

        if not isinstance(data, dict):
            return (
                jsonify({"success": False, "message": "Please send valid JSON data."}),
                400,
            )

        expo_push_token = data.get("expo_push_token")

        if not isinstance(expo_push_token, str) or not expo_push_token.strip():
            return (
                jsonify({"success": False, "message": "Expo Push Token is required."}),
                400,
            )

        if database.db is None:
            return (
                jsonify({"success": False, "message": "Database is not connected."}),
                500,
            )

        result = database.db["push_tokens"].update_one(
            {"user_id": user_id, "expo_push_token": expo_push_token.strip()},
            {
                "$set": {
                    "is_active": False,
                    "updated_at": datetime.now(timezone.utc).replace(tzinfo=None),
                }
            },
        )

        return (
            jsonify(
                {
                    "success": True,
                    "message": (
                        "Push token deactivated successfully."
                        if result.matched_count
                        else "No matching push token found."
                    ),
                }
            ),
            200,
        )

    except Exception:
        logging.exception("Push token deactivation error")

        return (
            jsonify(
                {
                    "success": False,
                    "message": "Unable to deactivate push notification token.",
                }
            ),
            500,
        )


import logging, requests, database
from utils.auth_utils import admin_required
from push_notification_service import send_push_notification

EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"


def send_push_notification(expo_push_token, title, message, data=None):
    """
    Send one push notification through Expo.
    """
    if not expo_push_token:
        return False

    payload = {
        "to": expo_push_token,
        "sound": "default",
        "title": title,
        "body": message,
        "priority": "high",
        "channelId": "default",
        "data": data or {},
    }

    headers = {
        "Accept": "application/json",
        "Content-Type": "application/json",
    }

    try:
        response = requests.post(
            EXPO_PUSH_URL,
            json=payload,
            headers=headers,
            timeout=15,
        )

        response.raise_for_status()
        result = response.json()

        ticket = result.get("data", {})

        if ticket.get("status") == "ok":
            return True

        error_details = ticket.get("details", {})
        error_code = error_details.get("error")

        if error_code == "DeviceNotRegistered":
            database.db["push_tokens"].update_one(
                {"expo_push_token": expo_push_token}, {"$set": {"is_active": False}}
            )

        logging.error("Expo push notification failed: %s", result)

        return False

    except requests.RequestException:
        logging.exception("Expo Push API request failed")
        return False

    except Exception:
        logging.exception("Unexpected push notification error")
        return False


def send_notification_to_user(user_id, title, message, data=None):
    """
    Send notification to all active devices of one user.
    """
    if database.db is None:
        logging.error("MongoDB is not connected.")
        return 0

    tokens = database.db["push_tokens"].find(
        {
            "user_id": user_id,
            "is_active": True,
        }
    )

    sent_count = 0

    for token_record in tokens:
        success = send_push_notification(
            expo_push_token=token_record.get("expo_push_token"),
            title=title,
            message=message,
            data=data,
        )

        if success:
            sent_count += 1

    return sent_count


# ==========================================
# ADMIN - SEND PUSH NOTIFICATION TO ALL USERS
# ==========================================


@push_bp.route("/api/admin/push/send", methods=["POST"])
@admin_required
def admin_send_push_notification(current_user):
    try:
        if database.db is None:
            return (
                jsonify({"success": False, "message": "Database is not connected."}),
                500,
            )

        data = request.get_json(silent=True)

        if not isinstance(data, dict):
            return (
                jsonify(
                    {"success": False, "message": "Please provide valid JSON data."}
                ),
                400,
            )

        title = data.get("title")
        message = data.get("message")

        if not isinstance(title, str) or not title.strip():
            return (
                jsonify(
                    {"success": False, "message": "Notification title is required."}
                ),
                400,
            )

        if not isinstance(message, str) or not message.strip():
            return (
                jsonify(
                    {"success": False, "message": "Notification message is required."}
                ),
                400,
            )

        title = title.strip()
        message = message.strip()

        if len(title) > 100 or len(message) > 500:
            return (
                jsonify(
                    {
                        "success": False,
                        "message": "Title limit is 100 characters and message limit is 500 characters.",
                    }
                ),
                400,
            )

        tokens = database.db["push_tokens"].find({"is_active": True})

        total_devices = 0
        successful_notifications = 0

        for token_record in tokens:
            total_devices += 1

            success = send_push_notification(
                expo_push_token=token_record.get("expo_push_token"),
                title=title,
                message=message,
                data={"type": "admin_notification"},
            )

            if success:
                successful_notifications += 1

        return (
            jsonify(
                {
                    "success": True,
                    "message": "Push notification sending process completed.",
                    "total_devices": total_devices,
                    "successful_notifications": successful_notifications,
                    "failed_notifications": (total_devices - successful_notifications),
                }
            ),
            200,
        )

    except Exception:
        logging.exception("Admin push notification error")

        return (
            jsonify(
                {"success": False, "message": "Unable to send push notifications."}
            ),
            500,
        )
