from flask import jsonify


def success_response(data=None, message="OK", status_code=200, **meta):
    payload = {"status": "success", "message": message, "data": data}
    payload.update(meta)
    return jsonify(payload), status_code


def error_response(message="Something went wrong", status_code=400, **meta):
    payload = {"status": "error", "message": message, "data": None}
    payload.update(meta)
    return jsonify(payload), status_code
