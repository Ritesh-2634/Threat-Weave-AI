# Threat Weave-AI 🛡️

**Threat Weave-AI** is a premium, AI-powered vulnerability detection and intelligent query platform. It combines automated security scanning with advanced LLM-based analysis to help security professionals identify, analyze, and remediate vulnerabilities with unprecedented speed and accuracy.

---

## 🌟 Key Features

- **AI Security Analyst**: Interactive chat interface to query your vulnerability data using natural language.
- **Intelligent Remediation**: Get tailored remediation advice and secure code examples for identified threats.
- **Attack Path Analysis**: AI-driven analysis of potential exploitation paths for specific vulnerabilities.
- **Automated Scanning**: Core scanning engine to detect system and application-level security flaws.
- **Graph-Based Intelligence**: Uses Neo4j to map relationships between assets and vulnerabilities.
- **Premium UI**: Modern Glassmorphism-themed dashboard for a state-of-the-art security operation experience.

---

## 🛠️ Tech Stack

### Backend
- **Framework**: Python (Flask)
- **AI Integration**: Gemini / OpenAI (configurable)
- **Database**: MongoDB (vulnerability storage) & Neo4j (relationship mapping)
- **Auth**: JWT-based secure session management

### Frontend
- **Framework**: React 19 (Vite)
- **Logic**: Modern Hooks & Context API
- **Styling**: Vanilla CSS (Premium Glassmorphism Aesthetic)
- **Markdown**: `react-markdown` for rich AI reports

---

## 🚀 Getting Started

### Prerequisites

- [Python 3.10+](https://www.python.org/)
- [Node.js 18+](https://nodejs.org/)
- [Docker & Docker Compose](https://www.docker.com/)

### 1. Database Infrastructure

Start the required databases using Docker:

```bash
docker-compose up -d
```
*This will spin up MongoDB and Neo4j instances.*

### 2. Backend Setup

```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

**Configuration:**
Create a `.env` file in the `backend/` directory:
```env
GOOGLE_API_KEY=your_gemini_key_here
# OR
OPENAI_API_KEY=your_openai_key_here
SECRET_KEY=your_jwt_secret_key
```

**Run Backend:**
```bash
python app.py
```
*Backend will run on `http://localhost:5000`*

### 3. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```
*Frontend will run on `http://localhost:5173`*

---

## 🔐 Security Information

The platform implements:
- **JWT Authentication**: Secure access to the dashboard and API endpoints.
- **Session Protection**: Managed login flow to ensure authorized access only.
- **CORS Configuration**: Restrictive cross-origin policies for production safety.

---

## 📄 License

Copyright © 2026 Threat Weave-AI. All rights reserved.
