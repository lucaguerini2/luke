import os
from html import escape

import requests

RESEND_API_KEY = os.environ.get("RESEND_API_KEY")
FROM_EMAIL = os.environ.get("FROM_EMAIL", "onboarding@resend.dev")
SITE_NAME = "Luca Guerini — Private Chef"
GOLD = "#c98e44"
BG = "#0a0a0a"
CREAM = "#f9f6f0"


def send_email(to, subject, html):
    """Invia una email tramite Resend. Ritorna True/False; non solleva mai eccezioni
    per non bloccare la richiesta di prenotazione se l'invio fallisce."""
    if not RESEND_API_KEY:
        print(f"[emails] RESEND_API_KEY non impostata: email a {to} NON inviata (subject: {subject})")
        return False
    try:
        resp = requests.post(
            "https://api.resend.com/emails",
            headers={
                "Authorization": f"Bearer {RESEND_API_KEY}",
                "Content-Type": "application/json",
            },
            json={"from": FROM_EMAIL, "to": [to], "subject": subject, "html": html},
            timeout=10,
        )
        if resp.status_code >= 400:
            print(f"[emails] Errore invio a {to}: {resp.status_code} {resp.text}")
            return False
        return True
    except requests.RequestException as exc:
        print(f"[emails] Eccezione invio a {to}: {exc}")
        return False


def _safe(data):
    """Neutralizza l'HTML nei dati inseriti dagli utenti."""
    return {k: escape(v) if isinstance(v, str) else v for k, v in data.items()}


def _row(label, value):
    if not value:
        return ""
    return f"""
    <tr>
      <td style="padding:8px 0;color:{GOLD};font-size:12px;letter-spacing:.08em;text-transform:uppercase;width:140px;vertical-align:top;">{label}</td>
      <td style="padding:8px 0;color:#333;font-size:15px;vertical-align:top;">{value}</td>
    </tr>
    """


def _details_table(b):
    date_range = b.get("dataInizio") or b.get("data_inizio") or ""
    fine = b.get("dataFine") or b.get("data_fine")
    if fine:
        date_range += f" &rarr; {fine}"
    rows = "".join([
        _row("Nome", b.get("nome")),
        _row("Email", b.get("email")),
        _row("Telefono", b.get("telefono")),
        _row("Data", date_range),
        _row("Orario", b.get("orario")),
        _row("Ospiti", b.get("ospiti")),
        _row("Luogo", b.get("luogo")),
        _row("Esperienza", b.get("esperienza")),
        _row("Abbinamento vini", b.get("vini")),
        _row("Restrizioni alimentari", b.get("dieta")),
        _row("Note", b.get("note")),
    ])
    return f'<table style="width:100%;border-collapse:collapse;">{rows}</table>'


def _wrapper(title, intro, body_html, cta_label=None, cta_url=None):
    cta = ""
    if cta_label and cta_url:
        cta = f"""
        <div style="text-align:center;margin:32px 0 8px;">
          <a href="{cta_url}" style="background:{GOLD};color:{BG};text-decoration:none;padding:14px 32px;border-radius:999px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;display:inline-block;">{cta_label}</a>
        </div>
        """
    return f"""
    <div style="background:#f4f2ee;padding:40px 16px;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
      <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:8px;overflow:hidden;border:1px solid #e8e4db;">
        <div style="background:{BG};padding:28px 32px;">
          <span style="color:{CREAM};font-size:18px;letter-spacing:.05em;">L.G.</span>
          <div style="color:{GOLD};font-size:11px;letter-spacing:.2em;text-transform:uppercase;margin-top:6px;">{SITE_NAME}</div>
        </div>
        <div style="padding:32px;">
          <h1 style="font-weight:400;font-size:22px;color:#111;margin:0 0 12px;">{title}</h1>
          <p style="color:#555;font-size:15px;line-height:1.6;margin:0 0 24px;">{intro}</p>
          {body_html}
          {cta}
        </div>
        <div style="padding:20px 32px;border-top:1px solid #eee;color:#999;font-size:12px;">
          Luca Guerini · Private Chef Milano · +39 345 163 0070
        </div>
      </div>
    </div>
    """


def owner_notification_email(b, admin_url=None):
    b = _safe(b)
    return _wrapper(
        "Nuova richiesta di prenotazione",
        f"Hai ricevuto una nuova richiesta da <strong>{b.get('nome')}</strong>. Rivedi i dettagli e rispondi dal pannello prenotazioni.",
        _details_table(b),
        cta_label="Apri il pannello prenotazioni" if admin_url else None,
        cta_url=admin_url,
    )


def client_receipt_email(b):
    b = _safe(b)
    return _wrapper(
        "Abbiamo ricevuto la tua richiesta",
        f"Ciao {b.get('nome')}, grazie per aver richiesto un'esperienza con Luca Guerini. "
        f"Qui sotto trovi il riepilogo di quanto inviato. <strong>Riceverai una conferma il prima possibile.</strong>",
        _details_table(b),
    )


def client_confirmed_email(b):
    b = _safe(b)
    return _wrapper(
        "La tua prenotazione è confermata!",
        f"Ciao {b.get('nome')}, la tua richiesta è stata <strong>confermata</strong>. Non vediamo l'ora di cucinare per te. "
        f"Ecco il riepilogo dell'esperienza:",
        _details_table(b),
    )


def client_rejected_email(b):
    b = _safe(b)
    return _wrapper(
        "Aggiornamento sulla tua richiesta",
        f"Ciao {b.get('nome')}, purtroppo non è possibile confermare la tua richiesta per la data indicata. "
        f"Scrivimi pure per valutare date alternative — sarà un piacere trovare una soluzione insieme.",
        _details_table(b),
    )


def owner_review_notification_email(review, admin_url=None):
    review = _safe(review)
    stars = "★" * int(review.get("rating", 0)) + "☆" * (5 - int(review.get("rating", 0)))
    body = f"""
    <div style="border:1px solid #eee;border-radius:6px;padding:20px;">
      <div style="color:{GOLD};font-size:16px;letter-spacing:2px;margin-bottom:10px;">{stars}</div>
      <p style="color:#333;font-size:15px;font-style:italic;margin:0 0 14px;">"{review.get('testo')}"</p>
      <p style="color:#555;font-size:14px;margin:0;"><strong>{review.get('nome')}</strong></p>
    </div>
    """
    return _wrapper(
        "Nuova recensione da approvare",
        f"Hai ricevuto una nuova recensione sul sito. Non comparirà pubblicamente finché non la approvi dal pannello.",
        body,
        cta_label="Apri il pannello recensioni" if admin_url else None,
        cta_url=admin_url,
    )
