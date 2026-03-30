from flask import Blueprint, request, jsonify, Response
from services.scanner_service import scanner_service
import json
import time

scan_bp = Blueprint('scan', __name__)


@scan_bp.route('/api/scan/start', methods=['POST'])
def start_scan():
    data = request.json
    target = data.get("target", "").strip()
    tools = data.get("tools", [])

    if not target:
        return jsonify({"error": "Target URL/IP is required"}), 400

    valid_tools = {"nmap", "nuclei", "openvas"}

    if "all" in tools:
        tools = list(valid_tools)
    else:
        tools = [t for t in tools if t in valid_tools]

    if not tools:
        return jsonify({"error": "At least one valid tool must be selected"}), 400

    scan_id = scanner_service.start_scan(target, tools)
    return jsonify({"scan_id": scan_id, "target": target, "tools": tools, "status": "running"}), 200


@scan_bp.route('/api/scan/progress/<scan_id>', methods=['GET'])
def scan_progress(scan_id):
    q = scanner_service.get_progress_queue(scan_id)
    if not q:
        return jsonify({"error": "Scan not found"}), 404

    def generate():
        while True:
            try:
                event = q.get(timeout=30)
                yield f"data: {json.dumps(event)}\n\n"
                if event.get("done"):
                    break
            except Exception:
                yield f"data: {json.dumps({'phase': 'Waiting', 'percent': 0, 'message': 'Waiting for scanner...', 'findings_count': 0})}\n\n"
                break

    return Response(generate(), mimetype='text/event-stream', headers={
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*'
    })


@scan_bp.route('/api/scan/results/<scan_id>', methods=['GET'])
def scan_results(scan_id):
    info = scanner_service.get_scan_info(scan_id)
    if not info:
        return jsonify({"error": "Scan not found"}), 404
    results = scanner_service.get_results(scan_id)
    return jsonify({"scan": info, "results": results}), 200


@scan_bp.route('/api/scan/history', methods=['GET'])
def scan_history():
    scans = scanner_service.get_all_scans()
    return jsonify(scans), 200


@scan_bp.route('/api/scan/export/<scan_id>', methods=['GET'])
def export_scan(scan_id):
    export = scanner_service.get_export(scan_id)
    if not export:
        return jsonify({"error": "Scan not found"}), 404
    return Response(
        json.dumps(export, indent=2),
        mimetype='application/json',
        headers={'Content-Disposition': f'attachment; filename=threat_weave_report_{scan_id}.json'}
    )
