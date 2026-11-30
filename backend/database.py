import os
from pymongo import MongoClient
from dotenv import load_dotenv

# LOAD ENVIRONMENT VARIABLES
load_dotenv()

MONGO_URI = os.getenv("MONGO_URI")
DB_NAME = os.getenv("DB_NAME")

# DEFAULT VALUES
client = None
db = None
users = None
interviews = None
problem_reports = None
activity_logs = None
push_tokens = None

# MONGODB CONNECTION
try:
    if not MONGO_URI:
        raise Exception("MONGO_URI is missing")

    if not DB_NAME:
        raise Exception("DB_NAME is missing")

    client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=10000)

    # Test connection
    client.admin.command("ping")

    db = client[DB_NAME]

    # COLLECTIONS
    users = db["users"]
    interviews = db["interviews"]
    problem_reports = db["problem_reports"]
    activity_logs = db["activity_logs"]
    push_tokens = db["push_tokens"]

    # ACTIVITY LOGS INDEXES
    activity_logs.create_index([("user_id", 1), ("created_at", -1)])
    activity_logs.create_index([("created_at", -1)])
    activity_logs.create_index([("action", 1)])

    # PUSH TOKEN INDEXES
    push_tokens.create_index("expo_push_token", unique=True)
    push_tokens.create_index([("user_id", 1), ("is_active", 1)])

    print("✅ MongoDB Connected Successfully!")

except Exception as e:

    print("❌ MongoDB Connection Error:", e)

    client = None
    db = None
    users = None
    interviews = None
    problem_reports = None
    activity_logs = None
    push_tokens = None
