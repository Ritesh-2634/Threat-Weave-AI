from flask import Flask, jsonify, request, Response
from flask_cors import CORS
import os
import logging
from dotenv import load_dotenv

# Load .env BEFORE importing services that read env vars at init time
load_dotenv()

from routes.vulnerability import vuln_bp
from routes.scan import scan_bp
from services.ai_service import ai_service
from utils.db_manager import db_manager
import jwt
import datetime

logging.basicConfig(level=logging.INFO, format='%(asctime)s [%(levelname)s] %(message)s')
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app, supports_credentials=True)
app.config['SECRET_KEY'] = os.getenv("SECRET_KEY", "super-secret-key")

# Initialize DB connection
db_manager.connect()


@app.route('/api/login', methods=['POST'])
def login():
    data = request.json
    username = data.get("username")
    password = data.get("password")

    if username == "admin" and password == "password":
        token = jwt.encode({
            "user": username,
            "exp": datetime.datetime.utcnow() + datetime.timedelta(hours=24)
        }, app.config['SECRET_KEY'], algorithm="HS256")
        return jsonify({"token": token, "user": username}), 200

    return jsonify({"error": "Invalid credentials"}), 401


@app.route('/api/health', methods=['GET'])
def health_check():
    return jsonify({"status": "healthy", "service": "Threat Weave-AI Backend"}), 200


@app.route('/api/chat', methods=['POST'])
def chat():
    data = request.json
    query = data.get("query")
    history = data.get("history", [])
    if not query:
        return jsonify({"error": "No query provided"}), 400

    response = ai_service.query_vulnerabilities(query, history)
    return jsonify({"response": response}), 200

@app.route('/api/chat/stream', methods=['POST'])
def chat_stream():
    data = request.json
    query = data.get("query")
    history = data.get("history", [])
    if not query:
        return jsonify({"error": "No query provided"}), 400

    def generate():
        for chunk in ai_service.query_vulnerabilities_stream(query, history):
            if chunk:
                yield f"data: {chunk}\n\n"
        yield "data: {\"type\": \"done\"}\n\n"

    return Response(generate(), mimetype='text/event-stream')


@app.route('/api/chat/remediation', methods=['POST'])
def chat_remediation():
    data = request.json
    title = data.get("title", "")
    cve_id = data.get("cve_id")
    severity = data.get("severity")
    description = data.get("description")

    if not title:
        return jsonify({"error": "Vulnerability title is required"}), 400

    response = ai_service.get_remediation(title, cve_id, severity, description)
    return jsonify({"response": response}), 200


@app.route('/api/chat/attack-path', methods=['POST'])
def chat_attack_path():
    data = request.json
    if not data:
        return jsonify({"error": "Vulnerability data is required"}), 400

    response = ai_service.get_attack_path(data)
    return jsonify({"response": response}), 200


# Register Blueprints
app.register_blueprint(vuln_bp)
app.register_blueprint(scan_bp)

if __name__ == '__main__':
    logger.info("Starting Threat Weave-AI Backend on port 5000...")
    app.run(debug=True, port=5000)
