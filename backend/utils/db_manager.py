import os
from pymongo import MongoClient
from neo4j import GraphDatabase
import logging

logger = logging.getLogger(__name__)


class DBManager:
    def __init__(self):
        self.mongo_uri = os.getenv("MONGO_URI", "mongodb://localhost:27017")
        self.neo4j_uri = os.getenv("NEO4J_URI", "bolt://localhost:7687")
        self.neo4j_user = os.getenv("NEO4J_USER", "neo4j")
        self.neo4j_pass = os.getenv("NEO4J_PASS", "password")

        self.mongo_db = None
        self.neo4j_driver = None

        # In-memory mock storage if DB is unreachable
        self.mock_mode = False
        self.vulnerabilities = []
        self.assets = []
        self.scans = []
        self.network_data = []

    def connect(self):
        try:
            client = MongoClient(self.mongo_uri, serverSelectionTimeoutMS=2000)
            client.server_info()
            self.mongo_db = client["cvdiqi"]
            logger.info("Connected to MongoDB")
        except Exception as e:
            logger.warning(f"MongoDB connection failed: {e}. Using in-memory mock storage.")
            self.mock_mode = True

        try:
            self.neo4j_driver = GraphDatabase.driver(
                self.neo4j_uri, auth=(self.neo4j_user, self.neo4j_pass)
            )
            self.neo4j_driver.verify_connectivity()
            logger.info("Connected to Neo4j")
        except Exception as e:
            logger.warning(f"Neo4j connection failed: {e}. Using in-memory mock storage.")
            self.mock_mode = True

    def get_vulnerabilities(self, scan_id=None):
        if self.mock_mode:
            if scan_id:
                return [v for v in self.vulnerabilities if v.get('scan_id') == scan_id]
            return self.vulnerabilities
        
        query = {}
        if scan_id:
            query['scan_id'] = scan_id
        return list(self.mongo_db.vulnerabilities.find(query, {'_id': 0}))

    def add_vulnerability(self, vuln_data):
        if self.mock_mode:
            self.vulnerabilities.append(vuln_data)
            return True
        # Copy to avoid mutating the original dict with _id
        self.mongo_db.vulnerabilities.insert_one(vuln_data.copy())
        return True

    def add_vulnerabilities_bulk(self, vuln_list):
        for v in vuln_list:
            self.add_vulnerability(v)
        return True

    def get_vulnerability_stats(self, scan_id=None):
        vulns = self.get_vulnerabilities(scan_id=scan_id)
        stats = {"total": len(vulns), "critical": 0, "high": 0, "medium": 0, "low": 0}
        for v in vulns:
            sev = v.get("severity", "").lower()
            if sev in stats:
                stats[sev] += 1
        return stats

    def get_latest_scan_id(self):
        scans = self.get_scans()
        if not scans:
            return None
        # Sort by started_at descending
        sorted_scans = sorted(scans, key=lambda x: x.get('started_at', ''), reverse=True)
        # Find the first one that is completed
        completed = [s for s in sorted_scans if s.get('status') == 'completed']
        if completed:
            return completed[0].get('id')
        return sorted_scans[0].get('id')

    # ── Scans ───────────────────────────────────────────────────────
    def add_scan(self, scan_data):
        if self.mock_mode:
            self.scans.append(scan_data)
            return True
        # Copy to avoid mutating the original dict with _id
        self.mongo_db.scans.insert_one(scan_data.copy())
        return True

    def update_scan(self, scan_id, update_data):
        if self.mock_mode:
            for s in self.scans:
                if s.get('id') == scan_id:
                    s.update(update_data)
                    return True
            return False
        self.mongo_db.scans.update_one({'id': scan_id}, {'$set': update_data})
        return True

    def get_scans(self):
        if self.mock_mode:
            return self.scans
        return list(self.mongo_db.scans.find({}, {'_id': 0}))
    
    def get_scan(self, scan_id):
        if self.mock_mode:
            for s in self.scans:
                if s.get('id') == scan_id:
                    return s
            return None
        return self.mongo_db.scans.find_one({'id': scan_id}, {'_id': 0})

    # ── Network Data ────────────────────────────────────────────────
    def add_network_data(self, data):
        if not data:
            return True
        if self.mock_mode:
            self.network_data.extend(data)
            return True
        # Copy data before inserting to avoid mutations
        data_to_save = [d.copy() for d in data]
        self.mongo_db.network.insert_many(data_to_save)
        return True

    def get_network_data(self, scan_id=None):
        if self.mock_mode:
            if scan_id:
                return [p for p in self.network_data if p.get('scan_id') == scan_id]
            return self.network_data
        
        query = {}
        if scan_id:
            query['scan_id'] = scan_id
        return list(self.mongo_db.network.find(query, {'_id': 0}))

    def close(self):
        if self.neo4j_driver:
            self.neo4j_driver.close()


db_manager = DBManager()
