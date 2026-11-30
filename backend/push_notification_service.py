import logging, requests, database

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
