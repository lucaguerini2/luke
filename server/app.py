import os
from datetime import datetime, timedelta
from functools import wraps
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env")

from flask import Flask, request, jsonify, session, send_from_directory, abort

from db import get_db, init_db, COLUMNS
from emails import (
    send_email,
    owner_notification_email,
    client_receipt_email,
    client_confirmed_email,
    client_rejected_email,
)

ROOT = Path(__file__).parent.parent

app = Flask(__name__, static_folder=None)
app.secret_key = os.environ.get("SECRET_KEY", "dev-secret-change-me")
app.permanent_session_lifetime = timedelta(days=30)

ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "changeme")
OWNER_EMAIL = os.environ.get("OWNER_EMAIL")

init_db()


def require_admin(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if not session.get("admin"):
            return jsonify({"error": "unauthorized"}), 401
        return fn(*args, **kwargs)

    return wrapper


# ---------------------------------------------------------------------------
# Static site (Home, Portfolio, Il Percorso, Reserve, Admin)
# ---------------------------------------------------------------------------

@app.route("/")
def home():
    return send_from_directory(ROOT, "index.html")


@app.route("/admin")
@app.route("/admin/")
def admin_page():
    return send_from_directory(ROOT, "admin.html")


@app.route("/<path:filename>")
def static_files(filename):
    full = ROOT / filename
    if full.is_file():
        return send_from_directory(ROOT, filename)
    abort(404)


# ---------------------------------------------------------------------------
# API pubblica — form di prenotazione
# ---------------------------------------------------------------------------

@app.route("/api/bookings", methods=["POST"])
def create_booking():
    data = request.get_json(force=True, silent=True) or {}
    required = ["nome", "email", "dataInizio", "luogo", "esperienza"]
    missing = [f for f in required if not data.get(f)]
    if missing:
        return jsonify({"error": "Campi mancanti", "fields": missing}), 400

    conn = get_db()
    cur = conn.execute(
        """INSERT INTO bookings
        (created_at, status, nome, email, telefono, data_inizio, data_fine, orario, ospiti, luogo, esperienza, vini, dieta, note)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
        (
            datetime.utcnow().isoformat(),
            "pending",
            data.get("nome"),
            data.get("email"),
            data.get("telefono"),
            data.get("dataInizio"),
            data.get("dataFine"),
            data.get("orario"),
            data.get("ospiti"),
            data.get("luogo"),
            data.get("esperienza"),
            data.get("vini"),
            data.get("dieta"),
            data.get("note"),
        ),
    )
    conn.commit()
    booking_id = cur.lastrowid
    conn.close()

    booking = dict(data)
    booking["id"] = booking_id

    admin_url = request.url_root.rstrip("/") + "/admin"
    if OWNER_EMAIL:
        send_email(
            OWNER_EMAIL,
            f"Nuova richiesta di prenotazione — {data.get('nome')}",
            owner_notification_email(booking, admin_url),
        )
    if data.get("email"):
        send_email(
            data["email"],
            "Abbiamo ricevuto la tua richiesta",
            client_receipt_email(booking),
        )

    return jsonify({"ok": True, "id": booking_id}), 201


# ---------------------------------------------------------------------------
# API admin — login e gestione prenotazioni
# ---------------------------------------------------------------------------

@app.route("/api/admin/login", methods=["POST"])
def admin_login():
    data = request.get_json(force=True, silent=True) or {}
    if data.get("password") and data.get("password") == ADMIN_PASSWORD:
        session["admin"] = True
        session.permanent = True
        return jsonify({"ok": True})
    return jsonify({"error": "Password errata"}), 401


@app.route("/api/admin/logout", methods=["POST"])
def admin_logout():
    session.clear()
    return jsonify({"ok": True})


@app.route("/api/admin/me")
def admin_me():
    return jsonify({"authenticated": bool(session.get("admin"))})


@app.route("/api/admin/bookings", methods=["GET"])
@require_admin
def list_bookings():
    conn = get_db()
    rows = conn.execute("SELECT * FROM bookings ORDER BY data_inizio ASC").fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])


@app.route("/api/admin/bookings/<int:booking_id>", methods=["PATCH"])
@require_admin
def update_booking(booking_id):
    data = request.get_json(force=True, silent=True) or {}
    conn = get_db()
    row = conn.execute("SELECT * FROM bookings WHERE id = ?", (booking_id,)).fetchone()
    if not row:
        conn.close()
        return jsonify({"error": "not found"}), 404

    updates = {k: data[k] for k in COLUMNS if k in data}
    if updates:
        set_clause = ", ".join(f"{k} = ?" for k in updates)
        conn.execute(
            f"UPDATE bookings SET {set_clause} WHERE id = ?",
            (*updates.values(), booking_id),
        )
        conn.commit()

    updated = conn.execute("SELECT * FROM bookings WHERE id = ?", (booking_id,)).fetchone()
    conn.close()
    booking = dict(updated)

    if "status" in updates:
        if updates["status"] == "confirmed":
            send_email(booking["email"], "La tua prenotazione è confermata!", client_confirmed_email(booking))
        elif updates["status"] == "rejected":
            send_email(booking["email"], "Aggiornamento sulla tua richiesta", client_rejected_email(booking))

    return jsonify(booking)


@app.route("/api/admin/bookings/<int:booking_id>", methods=["DELETE"])
@require_admin
def delete_booking(booking_id):
    conn = get_db()
    conn.execute("DELETE FROM bookings WHERE id = ?", (booking_id,))
    conn.commit()
    conn.close()
    return jsonify({"ok": True})


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5050))
    debug = os.environ.get("FLASK_DEBUG", "1") == "1"
    app.run(host="127.0.0.1", port=port, debug=debug)
