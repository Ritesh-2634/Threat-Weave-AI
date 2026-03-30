import os
import uuid
import time
import json
import random
import threading
import subprocess
import logging
from datetime import datetime, timezone
from queue import Queue

logger = logging.getLogger(__name__)

SCANNER_MODE = os.getenv("SCANNER_MODE", "mock")


class ScannerService:
    def __init__(self):
        self.active_scans = {}
        self.scan_results = {}
        self.progress_queues = {}

    def _make_vuln(self, title, tool, severity, cvss, description, target, port=None, cve_id=None, evidence="", remediation=""):
        return {
            "id": str(uuid.uuid4()),
            "title": title,
            "tool": tool,
            "cve_id": cve_id,
            "severity": severity,
            "cvss": cvss,
            "description": description,
            "target": target,
            "port": port,
            "evidence": evidence,
            "remediation": remediation,
            "detected_at": datetime.now(timezone.utc).isoformat()
        }

    # ── Mock Scan Data ──────────────────────────────────────────────
    def _mock_nmap(self, target):
        time.sleep(2)
        return {
            "ports": [
                {"port": 21, "state": "open", "service": "ftp", "version": "vsftpd 3.0.3"},
                {"port": 22, "state": "open", "service": "ssh", "version": "OpenSSH 8.9"},
                {"port": 80, "state": "open", "service": "http", "version": "Apache/2.4.52"},
                {"port": 443, "state": "open", "service": "https", "version": "Apache/2.4.52"},
                {"port": 3306, "state": "open", "service": "mysql", "version": "MySQL 8.0.28"},
                {"port": 8080, "state": "open", "service": "http-proxy", "version": "Squid 4.13"},
            ],
            "vulnerabilities": [
                self._make_vuln(
                    "Anonymous FTP Login Allowed", "nmap", "High", 7.5,
                    "The FTP server allows anonymous login, potentially exposing sensitive files to unauthorized users.",
                    target, 21, None,
                    "ftp-anon: Anonymous FTP login allowed (FTP code 230)\n  drwxr-xr-x  2 ftp ftp  4096 Jan 01 backup/",
                    "Disable anonymous FTP login in vsftpd.conf by setting 'anonymous_enable=NO'."
                ),
                self._make_vuln(
                    "Outdated SSH Server", "nmap", "Medium", 5.3,
                    "The SSH server is running a version with known vulnerabilities that could allow information disclosure.",
                    target, 22, "CVE-2023-38408",
                    "SSH-2.0-OpenSSH_8.9 — known vulnerable to CVE-2023-38408",
                    "Update OpenSSH to version 9.3p2 or later."
                ),
                self._make_vuln(
                    "MySQL Exposed to Network", "nmap", "Critical", 9.1,
                    "MySQL database port 3306 is publicly accessible, allowing potential brute-force or injection attacks.",
                    target, 3306, None,
                    "PORT   STATE SERVICE\n3306/tcp open  mysql  MySQL 8.0.28\nHost script: mysql-empty-password: root has empty password",
                    "Restrict MySQL access using iptables/firewall rules. Set strong root password. Bind to 127.0.0.1."
                ),
            ]
        }

    def _mock_nuclei(self, target):
        time.sleep(3)
        return {
            "vulnerabilities": [
                self._make_vuln(
                    "SQL Injection in Login Form", "nuclei", "Critical", 9.8,
                    "The login page is vulnerable to SQL injection via the username parameter, allowing full database access.",
                    target, 80, "CVE-2024-1234",
                    "Parameter: username\nPayload: ' OR 1=1 --\nResponse: HTTP 200 with admin dashboard content",
                    "Use parameterized queries/prepared statements. Implement input validation and WAF rules."
                ),
                self._make_vuln(
                    "Cross-Site Scripting (XSS) — Reflected", "nuclei", "High", 7.1,
                    "A reflected XSS vulnerability exists in the search parameter, allowing script execution in user browsers.",
                    target, 80, "CVE-2024-5678",
                    "Parameter: q\nPayload: <script>alert('xss')</script>\nResponse: Reflected in page body unescaped",
                    "Sanitize all user inputs. Implement Content-Security-Policy headers. Use output encoding."
                ),
                self._make_vuln(
                    "Directory Listing Enabled", "nuclei", "Medium", 5.3,
                    "Web server directory listing is enabled, exposing internal file structure to attackers.",
                    target, 80, None,
                    "URL: /admin/\nResponse: Index of /admin/ showing config.php, database.sql, .env",
                    "Disable directory listing in Apache config: 'Options -Indexes'."
                ),
                self._make_vuln(
                    "Insecure HTTP Headers", "nuclei", "Low", 3.1,
                    "Missing security headers: X-Frame-Options, X-Content-Type-Options, Strict-Transport-Security.",
                    target, 443, None,
                    "Missing headers detected:\n- X-Frame-Options\n- X-Content-Type-Options\n- Strict-Transport-Security",
                    "Add security headers in web server configuration or via middleware."
                ),
                self._make_vuln(
                    "Server-Side Request Forgery (SSRF)", "nuclei", "High", 8.2,
                    "The URL fetch feature can be abused to access internal services and cloud metadata endpoints.",
                    target, 8080, "CVE-2024-0099",
                    "Parameter: url\nPayload: http://169.254.169.254/latest/meta-data/\nResponse: ami-id, instance-type leaked",
                    "Validate and whitelist allowed URLs. Block private IP ranges. Use network segmentation."
                ),
            ]
        }

    def _mock_openvas(self, target):
        time.sleep(4)
        return {
            "vulnerabilities": [
                self._make_vuln(
                    "Apache HTTP Server Path Traversal", "openvas", "Critical", 9.8,
                    "Apache HTTP Server 2.4.49/2.4.50 path traversal and RCE vulnerability allowing arbitrary file read and code execution.",
                    target, 80, "CVE-2021-41773",
                    "GET /cgi-bin/.%2e/.%2e/.%2e/.%2e/etc/passwd HTTP/1.1\nResponse: root:x:0:0:root:/root:/bin/bash",
                    "Upgrade Apache to 2.4.51 or later immediately. Apply patch as emergency hotfix."
                ),
                self._make_vuln(
                    "TLS 1.0/1.1 Deprecated Protocol", "openvas", "Medium", 5.9,
                    "The server supports deprecated TLS versions that are considered cryptographically weak.",
                    target, 443, "CVE-2011-3389",
                    "TLSv1.0 cipher suites offered:\n  TLS_RSA_WITH_AES_128_CBC_SHA\n  TLS_RSA_WITH_3DES_EDE_CBC_SHA",
                    "Disable TLS 1.0 and 1.1. Configure server to use TLS 1.2+ only with strong cipher suites."
                ),
                self._make_vuln(
                    "Weak SSH Host Key", "openvas", "High", 7.4,
                    "The SSH server uses a 1024-bit RSA host key, which is below the recommended minimum of 2048 bits.",
                    target, 22, None,
                    "ssh-rsa AAAAB3NzaC1yc2EA... (1024 bit)\nKey strength: WEAK",
                    "Generate a new RSA host key with at least 4096 bits: ssh-keygen -t rsa -b 4096."
                ),
                self._make_vuln(
                    "CSRF Token Missing", "openvas", "Medium", 6.1,
                    "Forms on the web application do not include CSRF tokens, allowing cross-site request forgery attacks.",
                    target, 80, None,
                    "Form: /account/settings (POST)\nNo anti-CSRF token found in form or headers",
                    "Implement CSRF tokens using framework-provided middleware. Validate Origin/Referer headers."
                ),
            ]
        }

    # ── Live Scan (subprocess) ──────────────────────────────────────
    def _live_nmap(self, target):
        try:
            result = subprocess.run(
                ["nmap", "-sV", "-sC", "--script=vuln", "-oX", "-", target],
                capture_output=True, text=True, timeout=300
            )
            # Parse XML output — simplified for now
            return {"ports": [], "vulnerabilities": []}
        except FileNotFoundError:
            logger.error("nmap not found. Install nmap or use SCANNER_MODE=mock")
            return {"ports": [], "vulnerabilities": []}
        except Exception as e:
            logger.error(f"Nmap scan error: {e}")
            return {"ports": [], "vulnerabilities": []}

    def _live_nuclei(self, target):
        try:
            result = subprocess.run(
                ["nuclei", "-u", target, "-json", "-silent"],
                capture_output=True, text=True, timeout=600
            )
            return {"vulnerabilities": []}
        except FileNotFoundError:
            logger.error("nuclei not found. Install nuclei or use SCANNER_MODE=mock")
            return {"vulnerabilities": []}
        except Exception as e:
            logger.error(f"Nuclei scan error: {e}")
            return {"vulnerabilities": []}

    def _live_openvas(self, target):
        try:
            from gvm.connections import TLSConnection
            from gvm.protocols.gmp import Gmp
            return {"vulnerabilities": []}
        except ImportError:
            logger.error("python-gvm not installed. Use SCANNER_MODE=mock")
            return {"vulnerabilities": []}
        except Exception as e:
            logger.error(f"OpenVAS scan error: {e}")
            return {"vulnerabilities": []}

    # ── Scan Orchestration ──────────────────────────────────────────
    def start_scan(self, target, tools):
        scan_id = str(uuid.uuid4())[:8]
        q = Queue()
        self.progress_queues[scan_id] = q
        
        scan_info = {
            "id": scan_id,
            "target": target,
            "tools": tools,
            "status": "running",
            "started_at": datetime.now(timezone.utc).isoformat(),
            "findings_count": 0,
        }
        self.active_scans[scan_id] = scan_info
        
        # Persist scan info immediately
        from utils.db_manager import db_manager
        db_manager.add_scan(scan_info)

        self.scan_results[scan_id] = {
            "ports": [],
            "vulnerabilities": []
        }

        thread = threading.Thread(target=self._run_scan, args=(scan_id, target, tools), daemon=True)
        thread.start()
        return scan_id

    def _run_scan(self, scan_id, target, tools):
        q = self.progress_queues[scan_id]
        all_vulns = []
        all_ports = []
        total_tools = len(tools)

        for idx, tool in enumerate(tools):
            phase = f"Running {tool.upper()}"
            base_pct = int((idx / total_tools) * 100)
            q.put({"phase": phase, "percent": base_pct, "message": f"Initializing {tool}...", "findings_count": len(all_vulns)})
            time.sleep(0.5)

            q.put({"phase": phase, "percent": base_pct + 5, "message": f"Scanning {target} with {tool}...", "findings_count": len(all_vulns)})

            if SCANNER_MODE == "mock":
                runner = {"nmap": self._mock_nmap, "nuclei": self._mock_nuclei, "openvas": self._mock_openvas}.get(tool)
            else:
                runner = {"nmap": self._live_nmap, "nuclei": self._live_nuclei, "openvas": self._live_openvas}.get(tool)

            if runner:
                result = runner(target)
                # Add scan_id to each finding
                tool_ports = result.get("ports", [])
                for p in tool_ports:
                    p['scan_id'] = scan_id
                all_ports.extend(tool_ports)
                
                tool_vulns = result.get("vulnerabilities", [])
                for v in tool_vulns:
                    v['scan_id'] = scan_id
                all_vulns.extend(tool_vulns)

            end_pct = int(((idx + 1) / total_tools) * 100)
            q.put({"phase": phase, "percent": end_pct, "message": f"{tool.upper()} complete. Found {len(result.get('vulnerabilities', []))} findings.", "findings_count": len(all_vulns)})
            time.sleep(0.3)

        self.scan_results[scan_id] = {"ports": all_ports, "vulnerabilities": all_vulns}
        
        # Update scan status in memory
        self.active_scans[scan_id]["status"] = "completed"
        self.active_scans[scan_id]["completed_at"] = datetime.now(timezone.utc).isoformat()
        self.active_scans[scan_id]["findings_count"] = len(all_vulns)

        # Update scan status in DB
        from utils.db_manager import db_manager
        db_manager.update_scan(scan_id, {
            "status": "completed",
            "completed_at": self.active_scans[scan_id]["completed_at"],
            "findings_count": len(all_vulns)
        })

        # Persist findings to main database
        for vuln in all_vulns:
            db_manager.add_vulnerability(vuln)
        if all_ports:
            db_manager.add_network_data(all_ports)
        logger.info(f"Scan {scan_id} complete: {len(all_vulns)} vulns, {len(all_ports)} ports saved to DB")

        q.put({"phase": "Complete", "percent": 100, "message": f"Scan complete. Total findings: {len(all_vulns)}", "findings_count": len(all_vulns), "done": True})

    def get_progress_queue(self, scan_id):
        return self.progress_queues.get(scan_id)

    def get_results(self, scan_id):
        # Try memory first
        if scan_id in self.scan_results:
            return self.scan_results[scan_id]
        
        # Fallback to DB
        from utils.db_manager import db_manager
        ports = db_manager.get_network_data(scan_id=scan_id)
        vulns = db_manager.get_vulnerabilities(scan_id=scan_id)
        
        if not ports and not vulns:
            return {"ports": [], "vulnerabilities": []}
            
        return {"ports": ports, "vulnerabilities": vulns}

    def get_scan_info(self, scan_id):
        # Try memory first
        if scan_id in self.active_scans:
            return self.active_scans[scan_id]
        
        # Fallback to DB
        from utils.db_manager import db_manager
        return db_manager.get_scan(scan_id)

    def get_all_scans(self):
        # Always use DB for historical history
        from utils.db_manager import db_manager
        return db_manager.get_scans()

    def get_export(self, scan_id):
        scan = self.active_scans.get(scan_id)
        results = self.scan_results.get(scan_id)
        if not scan or not results:
            return None
        return {
            "report": {
                "scan_id": scan_id,
                "target": scan.get("target"),
                "tools": scan.get("tools"),
                "status": scan.get("status"),
                "started_at": scan.get("started_at"),
                "completed_at": scan.get("completed_at", None),
                "summary": {
                    "total_findings": len(results.get("vulnerabilities", [])),
                    "critical": len([v for v in results["vulnerabilities"] if v["severity"] == "Critical"]),
                    "high": len([v for v in results["vulnerabilities"] if v["severity"] == "High"]),
                    "medium": len([v for v in results["vulnerabilities"] if v["severity"] == "Medium"]),
                    "low": len([v for v in results["vulnerabilities"] if v["severity"] == "Low"]),
                    "open_ports": len(results.get("ports", []))
                },
                "open_ports": results.get("ports", []),
                "vulnerabilities": results.get("vulnerabilities", [])
            }
        }


scanner_service = ScannerService()
