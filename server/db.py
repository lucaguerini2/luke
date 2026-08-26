import os
import sqlite3
from pathlib import Path

DB_PATH = Path(os.environ.get("DB_PATH", str(Path(__file__).parent / "bookings.db")))

COLUMNS = [
    "status", "nome", "email", "telefono", "data_inizio", "data_fine",
    "orario", "ospiti", "luogo", "esperienza", "vini", "dieta", "note",
]

REVIEW_COLUMNS = ["status", "nome", "rating", "testo", "review_date"]

SEED_REVIEWS = [
    ("Alessandra M.", 5, "Un'esperienza indimenticabile. Luca ha trasformato la nostra cena di anniversario in qualcosa di straordinario. Ogni piatto raccontava una storia.", "Gennaio 2025"),
    ("Marco & Silvia", 5, "Professionalità al top e cucina da ristorante stellato direttamente a casa nostra. Ospiti rimasti senza parole. Lo richiameremo sicuramente.", "Dicembre 2024"),
    ("Francesca B.", 5, "La masterclass è stata incredibile — tecnica impeccabile, spiegazioni chiare, e alla fine abbiamo mangiato benissimo. Consigliatissimo.", "Novembre 2024"),
    ("Roberto L.", 5, "Menu degustazione di 7 portate preparato con ingredienti di stagione eccezionali. Luca sa come sorprendere senza mai esagerare.", "Ottobre 2024"),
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
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS reviews (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            created_at TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending',
            nome TEXT NOT NULL,
            rating INTEGER NOT NULL,
            testo TEXT NOT NULL,
            review_date TEXT
        )
        """
    )
    count = conn.execute("SELECT COUNT(*) FROM reviews").fetchone()[0]
    if count == 0:
        from datetime import datetime
        for nome, rating, testo, review_date in reversed(SEED_REVIEWS):
            conn.execute(
                "INSERT INTO reviews (created_at, status, nome, rating, testo, review_date) VALUES (?,?,?,?,?,?)",
                (datetime.utcnow().isoformat(), "approved", nome, rating, testo, review_date),
            )
    conn.commit()
    conn.close()
