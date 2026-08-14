from flask import (
    Flask,
    render_template,
    request,
    jsonify,
    session,
    redirect,
    url_for,
    send_from_directory
)

import sqlite3
import json
import os
import hashlib
import uuid
import webbrowser

from threading import Timer
from datetime import datetime

from werkzeug.utils import secure_filename


# ─────────────────────────────────────────────────────────
# Flask App Configuration
# ─────────────────────────────────────────────────────────

app = Flask(__name__)

app.secret_key = "resumeforge_secret_2025"

DB_PATH = "resumes.db"

UPLOAD_FOLDER = "static/uploads"

ALLOWED_EXTENSIONS = {
    "png",
    "jpg",
    "jpeg",
    "gif",
    "webp"
}

os.makedirs(UPLOAD_FOLDER, exist_ok=True)

app.config["UPLOAD_FOLDER"] = UPLOAD_FOLDER


# ─────────────────────────────────────────────────────────
# Database
# ─────────────────────────────────────────────────────────

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_db()

    # Users table
    conn.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
    """)

    # Resumes table
    conn.execute("""
        CREATE TABLE IF NOT EXISTS resumes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            name TEXT NOT NULL,
            data TEXT NOT NULL,
            photo TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    """)

    conn.commit()
    conn.close()


# ─────────────────────────────────────────────────────────
# Utility Functions
# ─────────────────────────────────────────────────────────

def hash_password(pw):
    return hashlib.sha256(pw.encode()).hexdigest()


def allowed_file(filename):
    return (
        "." in filename
        and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS
    )


# ─────────────────────────────────────────────────────────
# Login Required Decorator
# ─────────────────────────────────────────────────────────

def login_required(f):
    from functools import wraps

    @wraps(f)
    def decorated(*args, **kwargs):

        if "user_id" not in session:
            return redirect(url_for("login"))

        return f(*args, **kwargs)

    return decorated


# ─────────────────────────────────────────────────────────
# Authentication Routes
# ─────────────────────────────────────────────────────────

@app.route("/")
def root():

    if "user_id" in session:
        return redirect(url_for("index"))

    return redirect(url_for("login"))


# Login
@app.route("/login", methods=["GET", "POST"])
def login():

    if request.method == "GET":
        return render_template("login.html")

    data = request.get_json()

    email = data.get("email", "").strip().lower()

    password = hash_password(
        data.get("password", "")
    )

    conn = get_db()

    user = conn.execute(
        """
        SELECT *
        FROM users
        WHERE email = ?
        AND password = ?
        """,
        (email, password)
    ).fetchone()

    conn.close()

    if user:

        session["user_id"] = user["id"]

        session["user_name"] = user["name"]

        return jsonify({
            "success": True
        })

    return jsonify({
        "success": False,
        "message": "Invalid email or password"
    }), 401


# Register
@app.route("/register", methods=["GET", "POST"])
def register():

    if request.method == "GET":
        return render_template("register.html")

    data = request.get_json()

    name = data.get("name", "").strip()

    email = data.get("email", "").strip().lower()

    password = hash_password(
        data.get("password", "")
    )

    now = datetime.now().isoformat()

    try:

        conn = get_db()

        conn.execute(
            """
            INSERT INTO users
            (name, email, password, created_at)
            VALUES (?, ?, ?, ?)
            """,
            (
                name,
                email,
                password,
                now
            )
        )

        conn.commit()

        user = conn.execute(
            """
            SELECT *
            FROM users
            WHERE email = ?
            """,
            (email,)
        ).fetchone()

        conn.close()

        session["user_id"] = user["id"]

        session["user_name"] = user["name"]

        return jsonify({
            "success": True
        })

    except sqlite3.IntegrityError:

        return jsonify({
            "success": False,
            "message": "Email already registered"
        }), 400


# Logout
@app.route("/logout")
def logout():

    session.clear()

    return redirect(url_for("login"))


# ─────────────────────────────────────────────────────────
# Pages
# ─────────────────────────────────────────────────────────

@app.route("/dashboard")
@login_required
def index():

    return render_template(
        "index.html",
        user_name=session.get("user_name")
    )


@app.route("/builder")
@login_required
def builder():

    return render_template(
        "builder.html",
        user_name=session.get("user_name")
    )


# ─────────────────────────────────────────────────────────
# Photo Upload
# ─────────────────────────────────────────────────────────

@app.route("/api/upload-photo", methods=["POST"])
@login_required
def upload_photo():

    if "photo" not in request.files:

        return jsonify({
            "error": "No file"
        }), 400

    file = request.files["photo"]

    if file and allowed_file(file.filename):

        ext = file.filename.rsplit(
            ".",
            1
        )[1].lower()

        filename = f"{uuid.uuid4().hex}.{ext}"

        file.save(
            os.path.join(
                app.config["UPLOAD_FOLDER"],
                filename
            )
        )

        return jsonify({
            "url": f"/static/uploads/{filename}"
        })

    return jsonify({
        "error": "Invalid file type"
    }), 400


# ─────────────────────────────────────────────────────────
# Resume API
# ─────────────────────────────────────────────────────────

# Get all resumes
@app.route("/api/resumes", methods=["GET"])
@login_required
def get_resumes():

    conn = get_db()

    resumes = conn.execute(
        """
        SELECT
            id,
            name,
            photo,
            created_at,
            updated_at
        FROM resumes
        WHERE user_id = ?
        ORDER BY updated_at DESC
        """,
        (session["user_id"],)
    ).fetchall()

    conn.close()

    return jsonify([
        dict(r)
        for r in resumes
    ])


# Create new resume
@app.route("/api/resumes", methods=["POST"])
@login_required
def save_resume():

    body = request.get_json()

    name = body.get(
        "name",
        "Untitled Resume"
    )

    data = json.dumps(
        body.get("data", {})
    )

    photo = body.get(
        "photo",
        ""
    )

    now = datetime.now().isoformat()

    conn = get_db()

    cursor = conn.execute(
        """
        INSERT INTO resumes
        (
            user_id,
            name,
            data,
            photo,
            created_at,
            updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (
            session["user_id"],
            name,
            data,
            photo,
            now,
            now
        )
    )

    conn.commit()

    rid = cursor.lastrowid

    conn.close()

    return jsonify({
        "id": rid,
        "message": "Saved!"
    })


# Get single resume
@app.route("/api/resumes/<int:rid>", methods=["GET"])
@login_required
def get_resume(rid):

    conn = get_db()

    r = conn.execute(
        """
        SELECT *
        FROM resumes
        WHERE id = ?
        AND user_id = ?
        """,
        (
            rid,
            session["user_id"]
        )
    ).fetchone()

    conn.close()

    if not r:

        return jsonify({
            "error": "Not found"
        }), 404

    result = dict(r)

    result["data"] = json.loads(
        result["data"]
    )

    return jsonify(result)


# Update resume
@app.route("/api/resumes/<int:rid>", methods=["PUT"])
@login_required
def update_resume(rid):

    body = request.get_json()

    name = body.get(
        "name",
        "Untitled Resume"
    )

    data = json.dumps(
        body.get("data", {})
    )

    photo = body.get(
        "photo",
        ""
    )

    now = datetime.now().isoformat()

    conn = get_db()

    conn.execute(
        """
        UPDATE resumes
        SET
            name = ?,
            data = ?,
            photo = ?,
            updated_at = ?
        WHERE id = ?
        AND user_id = ?
        """,
        (
            name,
            data,
            photo,
            now,
            rid,
            session["user_id"]
        )
    )

    conn.commit()

    conn.close()

    return jsonify({
        "message": "Updated!"
    })


# Delete resume
@app.route("/api/resumes/<int:rid>", methods=["DELETE"])
@login_required
def delete_resume(rid):

    conn = get_db()

    conn.execute(
        """
        DELETE FROM resumes
        WHERE id = ?
        AND user_id = ?
        """,
        (
            rid,
            session["user_id"]
        )
    )

    conn.commit()

    conn.close()

    return jsonify({
        "message": "Deleted"
    })


# ─────────────────────────────────────────────────────────
# Automatically Open Browser
# ─────────────────────────────────────────────────────────

def open_browser():

    webbrowser.open(
        "http://127.0.0.1:5000"
    )


# ─────────────────────────────────────────────────────────
# Run Application
# ─────────────────────────────────────────────────────────

if __name__ == "__main__":

    # Create database tables
    init_db()

    print(
        "\n✅ ResumeForge v2 running at "
        "http://127.0.0.1:5000\n"
    )

    # Open browser automatically
    Timer(
        1,
        open_browser
    ).start()

    # Start Flask server
    # use_reloader=False prevents the browser
    # from opening twice when debug mode is enabled.
    app.run(
        debug=True,
        use_reloader=False
    )