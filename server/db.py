import os
import sqlite3
from pathlib import Path

DB_PATH = Path(os.environ.get("DB_PATH", str(Path(__file__).parent / "bookings.db")))

COLUMNS = [
    "status", "nome", "email", "telefono", "data_inizio", "data_fine",
    "orario", "ospiti", "luogo", "esperienza", "vini", "dieta", "note",
]


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db():
    conn = get_db()
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS bookings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            created_at TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            nome TEXT NOT NULL,
            email TEXT NOT NULL,
            telefono TEXT,
            data_inizio TEXT NOT NULL,
            data_fine TEXT,
            orario TEXT,
            ospiti INTEGER,
            luogo TEXT,
            esperienza TEXT,
            vini TEXT,
            dieta TEXT,
            note TEXT
        )
        """
    )
    conn.commit()
    conn.close()
