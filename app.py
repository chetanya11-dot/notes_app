"""
Notes App - Flask Backend
A simple REST API for managing notes using SQLite.
"""

from flask import Flask, request, jsonify, render_template
import sqlite3

app = Flask(__name__)

# --- Database Configuration ---
DB_PATH = "notes.db"


def get_db():
    """Create a database connection and return it."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row  # Allows dict-like access to rows
    return conn


def init_db():
    """Initialize the database and create tables if they don't exist."""
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS notes (
            id          INTEGER  PRIMARY KEY AUTOINCREMENT,
            title       TEXT     NOT NULL,
            description TEXT     NOT NULL,
            created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)
    conn.commit()
    conn.close()
    print("Database initialized.")


# ──────────────────────────────────────────────
#  ROUTES
# ──────────────────────────────────────────────

@app.route("/")
def index():
    """Serve the main HTML page."""
    return render_template("index.html")


# GET /notes — Fetch all notes (newest first)
@app.route("/notes", methods=["GET"])
def get_notes():
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM notes ORDER BY created_at DESC")
        rows = cursor.fetchall()
        conn.close()
        notes = [dict(row) for row in rows]
        return jsonify(notes), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# POST /add — Add a new note
@app.route("/add", methods=["POST"])
def add_note():
    data = request.get_json()

    # Server-side validation
    title       = (data.get("title") or "").strip()
    description = (data.get("description") or "").strip()

    if not title:
        return jsonify({"error": "Title cannot be empty."}), 400
    if not description:
        return jsonify({"error": "Description cannot be empty."}), 400

    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO notes (title, description) VALUES (?, ?)",
            (title, description)
        )
        conn.commit()
        new_id = cursor.lastrowid
        conn.close()
        return jsonify({"message": "Note added successfully.", "id": new_id}), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# PUT /update/<id> — Update an existing note
@app.route("/update/<int:note_id>", methods=["PUT"])
def update_note(note_id):
    data = request.get_json()

    title       = (data.get("title") or "").strip()
    description = (data.get("description") or "").strip()

    if not title:
        return jsonify({"error": "Title cannot be empty."}), 400
    if not description:
        return jsonify({"error": "Description cannot be empty."}), 400

    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("SELECT id FROM notes WHERE id = ?", (note_id,))
        if cursor.fetchone() is None:
            conn.close()
            return jsonify({"error": "Note not found."}), 404
        cursor.execute(
            "UPDATE notes SET title = ?, description = ? WHERE id = ?",
            (title, description, note_id)
        )
        conn.commit()
        conn.close()
        return jsonify({"message": "Note updated successfully."}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# DELETE /delete/<id> — Delete a note
@app.route("/delete/<int:note_id>", methods=["DELETE"])
def delete_note(note_id):
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("SELECT id FROM notes WHERE id = ?", (note_id,))
        if cursor.fetchone() is None:
            conn.close()
            return jsonify({"error": "Note not found."}), 404
        cursor.execute("DELETE FROM notes WHERE id = ?", (note_id,))
        conn.commit()
        conn.close()
        return jsonify({"message": "Note deleted successfully."}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500


# ──────────────────────────────────────────────
#  Entry Point
# ──────────────────────────────────────────────

if __name__ == "__main__":
    init_db()            # Create DB/tables on startup
    app.run(debug=True)  # debug=True auto-reloads on code changes 