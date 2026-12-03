import os, json
from flask import Flask, jsonify, redirect
from flask_cors import CORS
from dotenv import load_dotenv
from flask_jwt_extended import JWTManager
from datetime import timedelta
from extensions import limiter
from urllib.request import Request, urlopen

from routes.auth_routes import auth_bp, bcrypt
from routes.profile_routes import user_bp
from routes.interview_routes import interview_bp
from routes.support_routes import support_bp
from routes.admin_routes import admin_bp
from routes.announcements_routes import admin_announcements_bp, user_announcements_bp
from routes.reviews_routes import reviews_bp
from routes.reports_routes import reports_bp
from routes.activity_logs_routes import activity_logs_bp


def create_app():
    load_dotenv()

    app = Flask(__name__)

    app.config["JWT_SECRET_KEY"] = os.getenv("JWT_SECRET_KEY")
    app.config["JWT_ACCESS_TOKEN_EXPIRES"] = timedelta(hours=24)
    JWTManager(app)

    CORS(
        app,
        resources={
            r"/api/*": {
                "origins": [
                    "http://localhost:5173",
                    "https://interview78.vercel.app",
                    "https://nextcandidate.vercel.app",
                ],
                "methods": ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
                "allow_headers": ["Content-Type", "Authorization"],
            }
        },
    )

    bcrypt.init_app(app)
    limiter.init_app(app)

    @app.errorhandler(429)
    def handle_rate_limit(error):
        return (
            jsonify(
                {"success": False, "message": "Unable to login. Please try again."}
            ),
            429,
        )

    app.register_blueprint(auth_bp)
    app.register_blueprint(user_bp)
    app.register_blueprint(interview_bp, url_prefix="/api/interview")
    app.register_blueprint(support_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(admin_announcements_bp)
    app.register_blueprint(user_announcements_bp)
    app.register_blueprint(reviews_bp)
    app.register_blueprint(reports_bp)
    app.register_blueprint(activity_logs_bp)

    # Fetch and print latest mobile app version
    try:
        github_api_url = (
            "https://api.github.com/repos/"
            "manan2806/AI-Interview-Assist/releases/latest"
        )

        github_request = Request(
            github_api_url,
            headers={
                "Accept": "application/vnd.github+json",
                "User-Agent": "AI-Interview-Assist",
            },
        )

        with urlopen(github_request, timeout=10) as response:
            release_data = json.loads(response.read().decode("utf-8"))

        latest_version = release_data.get("tag_name", "Unknown")

        print(f"✅ Latest AI Interview Assist Mobile App Version: {latest_version}")

    except Exception as e:
        print(f"⚠️ Unable to fetch latest mobile app version: {e}")

    @app.route("/api/download/latest-apk", methods=["GET"])
    def download_latest_apk():
        try:
            github_api_url = (
                "https://api.github.com/repos/"
                "manan2806/AI-Interview-Assist/releases/latest"
            )

            request = Request(
                github_api_url,
                headers={
                    "Accept": "application/vnd.github+json",
                    "User-Agent": "AI-Interview-Assist",
                },
            )

            with urlopen(request, timeout=15) as response:
                release_data = json.loads(response.read().decode("utf-8"))

            apk_asset = next(
                (
                    asset
                    for asset in release_data.get("assets", [])
                    if asset.get("name", "").lower().endswith(".apk")
                ),
                None,
            )

            if not apk_asset:
                return (
                    jsonify(
                        {
                            "success": False,
                            "message": "No APK file found in the latest GitHub release.",
                        }
                    ),
                    404,
                )

            return redirect(apk_asset["browser_download_url"], code=302)

        except Exception:
            app.logger.exception("Latest APK download error")

            return (
                jsonify(
                    {
                        "success": False,
                        "message": "Unable to find the latest app release. Please try again later.",
                    }
                ),
                503,
            )

    @app.route("/", methods=["GET"])
    def home():
        return jsonify(
            {"success": True, "message": "AI Interview Assist Backend is Running 🚀"}
        )

    return app


app = create_app()
app.secret_key = os.getenv("FLASK_SECRET_KEY", "local-development-secret-key")
if __name__ == "__main__":
    app.run(host="0.0.0.0", debug=True, port=5000)
