from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from datetime import datetime, timezone
import logging
import database

from utils.auth_utils import admin_required
from push_notification_service import send_push_notification

push_bp = Blueprint("push_notifications", __name__)

logger = logging.getLogger(__name__)


# ==========================================
# HELPER FUNCTIONS
# ==========================================
def get_current_time():
    return datetime.now(timezone.utc).replace(tzinfo=None)


def get_push_collection():
    if database.db is None:
        raise RuntimeError("MongoDB database is not connected.")

    return database.db["push_tokens"]


# ==========================================
# REGISTER PUSH NOTIFICATION TOKEN
# ==========================================
@push_bp.route("/api/push/register", methods=["POST"])
@jwt_required()
def register_push_token():
    try:
        user_id = get_jwt_identity()

        logger.info("Push registration request received for user: %s", user_id)

        data = request.get_json(silent=True)

        if not isinstance(data, dict):
            return (
                jsonify({"success": False, "message": "Please send valid JSON data."}),
                400,
            )

        expo_push_token = data.get("expo_push_token")
        platform = data.get("platform", "android")
        app_version = data.get("app_version", "")

        # VALIDATE TOKEN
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

        # CHECK DATABASE
        if database.db is None:
            logger.error("MongoDB is not connected.")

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

        push_tokens = get_push_collection()
        now = get_current_time()

        # SAVE OR UPDATE TOKEN
        result = push_tokens.update_one(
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

        logger.info(
            "Push token saved. User: %s, Upserted: %s, Modified: %s",
            user_id,
            result.upserted_id is not None,
            result.modified_count,
        )

        return (
            jsonify(
                {
                    "success": True,
                    "message": "Push notification token registered successfully.",
                    "registered": True,
                }
            ),
            200,
        )

    except Exception:
        logger.exception("Push token registration error")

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
# UNREGISTER PUSH NOTIFICATION TOKEN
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

        result = get_push_collection().update_one(
            {"user_id": user_id, "expo_push_token": expo_push_token.strip()},
            {"$set": {"is_active": False, "updated_at": get_current_time()}},
        )

        logger.info(
            "Push token unregistration. User: %s, Matched: %s",
            user_id,
            result.matched_count,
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
        logger.exception("Push token unregistration error")

        return (
            jsonify(
                {
                    "success": False,
                    "message": "Unable to deactivate push notification token.",
                }
            ),
            500,
        )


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

        tokens = get_push_collection().find({"is_active": True})

        total_devices = 0
        successful_notifications = 0
        failed_notifications = 0

        for token_record in tokens:
            total_devices += 1

            expo_push_token = token_record.get("expo_push_token")

            if not expo_push_token:
                failed_notifications += 1
                continue

            try:
                success = send_push_notification(
                    expo_push_token=expo_push_token,
                    title=title,
                    message=message,
                    data={"type": "admin_notification"},
                )

                if success:
                    successful_notifications += 1
                else:
                    failed_notifications += 1

            except Exception:
                failed_notifications += 1
                logger.exception("Individual push notification failed.")

        logger.info(
            "Push sending completed. Total: %s, Success: %s, Failed: %s",
            total_devices,
            successful_notifications,
            failed_notifications,
        )

        return (
            jsonify(
                {
                    "success": True,
                    "message": "Push notification sending process completed.",
                    "total_devices": total_devices,
                    "successful_notifications": successful_notifications,
                    "failed_notifications": failed_notifications,
                }
            ),
            200,
        )

    except Exception:
        logger.exception("Admin push notification error")

        return (
            jsonify(
                {"success": False, "message": "Unable to send push notifications."}
            ),
            500,
        )
