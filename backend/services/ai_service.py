import os
import time
import queue
import threading
import logging
import json
import hashlib
import google.generativeai as genai
from utils.db_manager import db_manager

logger = logging.getLogger(__name__)

class AIService:
    def __init__(self):
        self.api_key = "AIzaSyDIL0dYn-2eXzpJKyPiO5Tld5WcrneChqY"
        self.request_queue = queue.Queue()
        self._rate_lock = threading.Lock()
        
        # Rate Limiting
        self.min_request_interval = 2.0
        self._last_request_time = 0.0
        
        # Caching
        self.cache = {}
        self.cache_ttl = 300  # 5 minutes
        
        try:
            genai.configure(api_key=self.api_key)
            self.model = genai.GenerativeModel('gemini-2.5-flash')
            self.active = True
            logger.info("AI Service initialized with Google Gemini API. Starting worker thread...")
            self.worker_thread = threading.Thread(target=self._worker_loop, daemon=True)
            self.worker_thread.start()
        except Exception as e:
            self.model = None
            self.active = False
            logger.error(f"Failed to initialize Gemini API: {e}")

    def _get_cache_key(self, prompt):
        return hashlib.md5(prompt.encode('utf-8')).hexdigest()
        
    def _clean_cache(self):
        now = time.time()
        expired_keys = [k for k, v in self.cache.items() if now - v['timestamp'] > self.cache_ttl]
        for k in expired_keys:
            del self.cache[k]

    def _throttle(self):
        with self._rate_lock:
            now = time.time()
            elapsed = now - self._last_request_time
            if elapsed < self.min_request_interval:
                time.sleep(self.min_request_interval - elapsed)
            self._last_request_time = time.time()

    def _worker_loop(self):
        while True:
            task = self.request_queue.get()
            if task is None:
                continue
                
            prompt = task.get("prompt")
            response_queue = task.get("response_queue")
            is_stream = task.get("is_stream", False)
            cache_key = task.get("cache_key")
            
            try:
                self._throttle()
                logger.info("LLM API CALLED")
                
                # Token limitation: max_output_tokens=300
                config = genai.types.GenerationConfig(max_output_tokens=300)
                
                if is_stream:
                    response = self.model.generate_content(prompt, stream=True, generation_config=config)
                    full_text = ""
                    for chunk in response:
                        if chunk.text:
                            full_text += chunk.text
                            response_queue.put(json.dumps({"type": "chunk", "content": chunk.text}))
                    response_queue.put(json.dumps({"type": "done"}))
                    response_queue.put(None)
                    
                    if cache_key and full_text:
                        self.cache[cache_key] = {'text': full_text, 'timestamp': time.time()}
                        self._clean_cache()
                else:
                    response = self.model.generate_content(prompt, generation_config=config)
                    response_queue.put(response.text)
                    
                    if cache_key and response.text:
                        self.cache[cache_key] = {'text': response.text, 'timestamp': time.time()}
                        self._clean_cache()
                    
            except Exception as e:
                logger.error(f"Gemini API error: {e}")
                if is_stream:
                    response_queue.put(json.dumps({"type": "error", "content": f"\n\nError querying AI: {e}"}))
                    response_queue.put(None)
                else:
                    response_queue.put(f"Error querying AI: {e}")

    def _generate(self, prompt):
        if not self.active:
            return "AI Service is not configured."
            
        cache_key = self._get_cache_key(prompt)
        if cache_key in self.cache:
            if time.time() - self.cache[cache_key]['timestamp'] <= self.cache_ttl:
                return self.cache[cache_key]['text']
                
        response_queue = queue.Queue()
        self.request_queue.put({"prompt": prompt, "response_queue": response_queue, "is_stream": False, "cache_key": cache_key})
        return response_queue.get()

    def _generate_stream(self, prompt):
        if not self.active:
            yield json.dumps({"type": "error", "content": "AI Service is not configured."})
            return
            
        cache_key = self._get_cache_key(prompt)
        if cache_key in self.cache:
            if time.time() - self.cache[cache_key]['timestamp'] <= self.cache_ttl:
                # Simulate stream
                cached_text = self.cache[cache_key]['text']
                # Stream it in small chunks
                chunk_size = 20
                for i in range(0, len(cached_text), chunk_size):
                    yield json.dumps({"type": "chunk", "content": cached_text[i:i+chunk_size]})
                    time.sleep(0.05)
                yield json.dumps({"type": "done"})
                return
                
        response_queue = queue.Queue()
        self.request_queue.put({"prompt": prompt, "response_queue": response_queue, "is_stream": True, "cache_key": cache_key})
        
        while True:
            chunk = response_queue.get()
            if chunk is None:
                break
            yield chunk

    def _build_context(self):
        # 1. Optimize RAG: top 3 relevant documents, local only
        vulns = db_manager.get_vulnerabilities()
        context_str = "Context:\n"
        for v in vulns[:3]:
            title = v.get('title', v.get('cve_id', 'Unknown'))
            sev = v.get('severity', 'N/A')
            cvss = v.get('cvss', 'N/A')
            asset = v.get('asset', v.get('target', 'N/A'))
            context_str += f"- {title}: Severity={sev}, CVSS={cvss}, Asset={asset}\n"
            
        # 2. Limit context size to ~1500 characters
        return context_str[:1500]

    def _build_history(self, history):
        history_str = "Conversation:\n"
        if history:
            # 3. Use only last 3 messages
            for msg in history[-3:]:
                role = "User" if msg.get("role") == "user" else "Assistant"
                content = msg.get('content', '')
                history_str += f"{role}: {content}\n"
        return history_str

    def query_vulnerabilities(self, user_query, history=None):
        if not self.active:
            return "AI Service is not configured."

        context_block = self._build_context()
        history_block = self._build_history(history)

        prompt = f"""You are a cybersecurity analyst.

{context_block}

{history_block}

Question:
{user_query}"""

        return self._generate(prompt)

    def query_vulnerabilities_stream(self, user_query, history=None):
        if not self.active:
            yield json.dumps({"type": "error", "content": "AI Service is not configured."})
            return

        context_block = self._build_context()
        history_block = self._build_history(history)

        prompt = f"""You are a cybersecurity analyst.

{context_block}

{history_block}

Question:
{user_query}"""

        yield from self._generate_stream(prompt)

    def get_remediation(self, vuln_title, cve_id=None, severity=None, description=None):
        if not self.active:
            return "AI Service is not configured."

        cve_line = f"CVE: {cve_id}" if cve_id else ""
        sev_line = f"Severity: {severity}" if severity else ""
        desc_line = f"Description: {description}" if description else ""

        prompt = f"""You are a cybersecurity remediation expert.

Context:
Vulnerability: {vuln_title}
{cve_line}
{sev_line}
{desc_line}

Question:
Provide detailed remediation guidance including:
1. Immediate Actions
2. Permanent Fix
3. Verification
4. Prevention"""

        return self._generate(prompt)

    def get_attack_path(self, vuln_data):
        if not self.active:
            return "AI Service is not configured."

        title = vuln_data.get('title', 'Unknown')
        cve = vuln_data.get('cve_id', '')
        severity = vuln_data.get('severity', 'Unknown')
        target = vuln_data.get('target', 'Unknown')
        port = vuln_data.get('port', '')
        desc = vuln_data.get('description', '')
        evidence = vuln_data.get('evidence', '')
        
        cve_line = f"CVE: {cve}" if cve else ""
        port_line = f"Port: {port}" if port else ""

        prompt = f"""You are a penetration testing expert.

Context:
Vulnerability: {title}
{cve_line}
Severity: {severity}
Target: {target}
{port_line}
Description: {desc}
Evidence: {evidence}

Question:
Describe the attack path as numbered steps. Include actions, techniques, info gained, and final impact."""

        return self._generate(prompt)

ai_service = AIService()
