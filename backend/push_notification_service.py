import logging, requests, database
from datetime import datetime, timezone

# ==========================================
# CONFIGURATION
# ==========================================
EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send"

logger = logging.getLogger(__name__)


# ==========================================
# HELPER FUNCTION
# ==========================================
def get_current_time():
    return datetime.now(timezone.utc).replace(tzinfo=None)


# ==========================================
# SEND ONE PUSH NOTIFICATION
# ==========================================
def send_push_notification(expo_push_token, title, message, data=None):
    """
    Send one push notification through Expo Push API.
    """
    if not expo_push_token:
        logger.error("Expo Push Token is missing.")
        return False

    if database.db is None:
        logger.error("MongoDB is not connected.")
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
        logger.info("Sending Expo push notification.")

        response = requests.post(
            EXPO_PUSH_URL,
            json=payload,
            headers=headers,
            timeout=15,
        )

        response.raise_for_status()

        result = response.json()

        # EXPO RESPONSE
        if not isinstance(result, dict):
            logger.error("Invalid Expo response format: %s", result)
            return False

        tickets = result.get("data", [])

        # Expo can return a single ticket or a list
        if isinstance(tickets, dict):
            tickets = [tickets]

        if not tickets:
            logger.error("Expo returned an empty ticket response: %s", result)
            return False

        ticket = tickets[0]

        if not isinstance(ticket, dict):
            logger.error("Invalid Expo ticket format: %s", ticket)
            return False

        if ticket.get("status") == "ok":
            logger.info("Expo push notification accepted successfully.")
            return True

        # HANDLE EXPO ERRORS
        error_details = ticket.get("details") or {}
        error_code = error_details.get("error")

        logger.error(
            "Expo push notification failed. Error: %s, Response: %s", error_code, result
        )

        # DEACTIVATE INVALID DEVICE TOKEN
        if error_code == "DeviceNotRegistered":
            database.db["push_tokens"].update_one(
                {"expo_push_token": expo_push_token},
                {
                    "$set": {
                        "is_active": False,
                        "updated_at": get_current_time(),
                    }
                },
            )

            logger.warning("Inactive Expo Push Token deactivated.")

        return False

    except requests.Timeout:
        logger.error("Expo Push API request timed out.")
        return False

    except requests.RequestException:
        logger.exception("Expo Push API request failed.")
        return False

    except ValueError:
        logger.exception("Invalid JSON response received from Expo.")
        return False

    except Exception:
        logger.exception("Unexpected push notification error.")
        return False


# ==========================================
# SEND NOTIFICATION TO ONE USER
# ==========================================
def send_notification_to_user(user_id, title, message, data=None):
    """
    Send notification to all active devices of one user.
    """
    if database.db is None:
        logger.error("MongoDB is not connected.")
        return 0

    try:
        tokens = database.db["push_tokens"].find(
            {
                "user_id": user_id,
                "is_active": True,
            }
        )

        sent_count = 0
        total_devices = 0

        for token_record in tokens:
            total_devices += 1

            success = send_push_notification(
                expo_push_token=token_record.get("expo_push_token"),
                title=title,
                message=message,
                data=data,
            )

            if success:
                sent_count += 1

        logger.info(
            "User push notification completed. User: %s, Devices: %s, Sent: %s",
            user_id,
            total_devices,
            sent_count,
        )

        return sent_count

    except Exception:
        logger.exception("Failed to send notification to user: %s", user_id)
        return 0
