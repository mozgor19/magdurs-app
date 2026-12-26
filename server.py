from contextlib import closing
import hashlib
import json
import os
import re
import secrets
import sqlite3
import threading
import time
from datetime import date, datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent
DB = os.getenv("DB", str(ROOT / "scores.db"))
IST = ZoneInfo("Europe/Istanbul")
FILES = {"/": ("index.html", "text/html"), "/style.css": ("style.css", "text/css"),
         "/app.js": ("app.js", "text/javascript"), "/sw.js": ("sw.js", "text/javascript"),
         "/manifest.webmanifest": ("manifest.webmanifest", "application/manifest+json"),
         **{f"/icon-{size}.png": (f"icon-{size}.png", "image/png") for size in (180, 192, 512)}}
# A single local process wakes all waiting tabs for the changed room.
changed = threading.Condition()
versions = {}


def ensure_tables(db):
    # Additive only. No migrations on service startup.
    db.execute("""CREATE TABLE IF NOT EXISTS players (
      room TEXT, token TEXT, name TEXT, PRIMARY KEY(room,token), UNIQUE(room,name))""")
    db.execute("""CREATE TABLE IF NOT EXISTS scores (
      room TEXT, token TEXT, day TEXT, game INTEGER, score TEXT,
      PRIMARY KEY(room,token,day,game))""")
    db.execute("""CREATE TABLE IF NOT EXISTS groups_v1 (
      room TEXT PRIMARY KEY, owner TEXT NOT NULL, title TEXT NOT NULL,
      invitation TEXT, expires INTEGER)""")
    db.execute("""CREATE TABLE IF NOT EXISTS revoked (
      room TEXT, token TEXT, PRIMARY KEY(room,token))""")


def safe_score(game, value):
    if game < 2:
        return value if re.fullmatch(r"[1-6X]/6", value) else ""
    hit = re.fullmatch(r"([0-9]{1,4}|[0-9][.,][0-9]{3})\s*(m|metre|meters?|puan|points?)?", value.strip(), re.I)
    if not hit:
        return ""
    depth = int(re.sub(r"[.,]", "", hit[1])) * (10 if (hit[2] or "").lower().startswith("p") else 1)
    return f"{depth} m" if depth <= 7000 else ""


def label(value):
    result = " ".join(value.split())
    if not 1 <= len(result) <= 24 or not result[0].isalnum() or not all(
            c.isalnum() or c in " ._'-" for c in result):
        raise ValueError
    return result


class Final(Exception):
    """A saved result opens the friends' results, so it cannot change any more. Neither can a past day."""


def digest(code):
    return hashlib.sha256(code.encode()).hexdigest()


def identity(value):
    return value.replace("I", "ı").replace("İ", "i").lower()


def transact(db, data, room, token, day, action):
    rows = db.execute("SELECT token,name FROM players WHERE room=? ORDER BY rowid", (room,)).fetchall()
    members = dict(rows)
    group = db.execute("SELECT owner,title FROM groups_v1 WHERE room=?", (room,)).fetchone()
    denied = {r[0] for r in db.execute("SELECT token FROM revoked WHERE room=?", (room,))}
    if not group and rows:
        group = (rows[0][0], "Arkadaşlar")
    if action == "create":
        if group:
            raise PermissionError
        group = (token, label(data["title"]))
        db.execute("INSERT INTO groups_v1(room,owner,title) VALUES(?,?,?)", (room,*group))
    elif action == "join":
        code = data.get("invite", "")
        if not group or token in members or token in denied or not re.fullmatch("[0-9a-f]{48}", code):
            raise PermissionError
        count = db.execute("""UPDATE groups_v1 SET invitation=NULL,expires=NULL
                            WHERE room=? AND invitation=? AND expires>?""",
                           (room, digest(code), int(time.time()))).rowcount
        if count != 1:
            raise PermissionError
    elif not group or token not in members or token in denied:
        raise PermissionError

    owner, title = group
    admin = owner == token
    response = {}
    if action in ("invite", "cancel", "remove"):
        if not admin:
            raise PermissionError
        db.execute("INSERT OR IGNORE INTO groups_v1(room,owner,title) VALUES(?,?,?)", (room,owner,title))
        if action == "remove":
            target = next((k for k,v in rows if v == data["target"]), None)
            if not target or target == owner:
                raise ValueError
            db.execute("INSERT OR IGNORE INTO revoked VALUES(?,?)", (room,target))
            denied.add(target)
        code = secrets.token_hex(24) if action == "invite" else None
        db.execute("UPDATE groups_v1 SET invitation=?,expires=? WHERE room=?",
                   (digest(code) if code else None, int(time.time()) + 86400 if code else None, room))
        if code:
            response["invite"] = code
    elif action in ("create", "join", "rename"):
        name = label(data["name"])
        if any(identity(v)==identity(name) and k!=token for k,v in rows):
            raise sqlite3.IntegrityError
        db.execute("""INSERT INTO players VALUES(?,?,?) ON CONFLICT(room,token)
                   DO UPDATE SET name=excluded.name""", (room,token,name))
        members[token] = name
    elif action == "save":
        # Only today takes results. The tests with a fixed calendar open the other days.
        if day != datetime.now(IST).date().isoformat() and not os.environ.get("OPEN_DAYS"):
            raise Final("Skor yalnızca bugüne girilebilir. Geçmiş günler kapalı.")
        game, value = data["game"], data["score"]
        if type(game) is not int or game not in range(4) or not isinstance(value,str):
            raise ValueError
        score = safe_score(game,value) if value else ""
        if value and not score:
            raise ValueError
        held = db.execute("SELECT score FROM scores WHERE room=? AND token=? AND day=? AND game=?",
                          (room,token,day,game)).fetchone()
        if held and safe_score(game,held[0]) != score:
            raise Final("Bu oyunun skorunu zaten girdin. Kaydedilen skor değiştirilemez.")
        if score and not held:
            db.execute("INSERT INTO scores VALUES(?,?,?,?,?)", (room,token,day,game,score))
    elif action != "read":
        raise ValueError

    players = {k:dict(name=v,me=k==token,scores=[""]*4) for k,v in members.items() if k not in denied}
    for key,game,value in db.execute("SELECT token,game,score FROM scores WHERE room=? AND day=?", (room,day)):
        if key in players:
            players[key]["scores"][game] = safe_score(game,value)
    own = players[token]["scores"]
    # A past day takes no results any more, so everybody may see it.
    past = day < datetime.now(IST).date().isoformat() and not os.environ.get("OPEN_DAYS")
    for player in players.values():
        if not player["me"] and not past:
            player["scores"] = [value if own[i] else "" for i,value in enumerate(player["scores"])]
    return dict(response,title=title,admin=admin,players=list(players.values()))


def handle(data):
    room,token,day = (data[k] for k in ("room","token","day"))
    if not all(re.fullmatch("[0-9a-f]{32}", key) for key in (room,token)) or token == room:
        raise ValueError
    if date.fromisoformat(day).isoformat()!=day or not "2000-01-01" <= day <= datetime.now(IST).date().isoformat():
        raise ValueError
    action = data.get("action","read")
    with changed:
        for attempt in range(2):
            with closing(sqlite3.connect(DB)) as db, db:
                db.execute("BEGIN IMMEDIATE" if action!="read" else "BEGIN")
                ensure_tables(db)
                response = transact(db,data,room,token,day,action)
            if action!="read":
                versions[room]=secrets.token_hex(10)
                changed.notify_all()
            version=versions.setdefault(room,secrets.token_hex(10))
            if attempt or action!="read" or data.get("wait")!=version:
                return dict(response,version=version)
            changed.wait_for(lambda:versions.get(room)!=version,timeout=18)


class Handler(BaseHTTPRequestHandler):
    def reply(self, body, status=200, mime="application/json"):
        if not isinstance(body,bytes):
            body=json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type",mime if mime=="image/png" else mime+"; charset=utf-8")
        self.send_header("Content-Length",str(len(body)))
        self.send_header("Cache-Control","no-store")
        self.send_header("Referrer-Policy","no-referrer")
        self.send_header("X-Frame-Options","DENY")
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("Content-Security-Policy","default-src 'self'; frame-src https://wordleturkce.bundle.app; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'")
        self.end_headers()
        try:
            self.wfile.write(body)
        except (BrokenPipeError,ConnectionResetError):
            pass

    def do_GET(self):
        page=FILES.get(urlsplit(self.path).path)
        if not page:
            return self.reply({},404)
        self.reply((ROOT/page[0]).read_bytes(),mime=page[1])

    def do_POST(self):
        try:
            size=int(self.headers.get("Content-Length",0))
            if self.path!="/api" or not 0<size<=8192 or self.headers.get("Content-Type")!="application/json":
                raise ValueError
            origin=self.headers.get("Origin")
            if origin and urlsplit(origin).netloc != self.headers.get("Host"):
                raise PermissionError
            self.reply(handle(json.loads(self.rfile.read(size))))
        except PermissionError:
            self.reply("Üyelik gerekli. Tek kullanımlık davet bağlantısını kontrol et.",403)
        except Final as error:
            self.reply(str(error),409)
        except sqlite3.IntegrityError:
            self.reply("Bu ad kullanılıyor. Başka bir ad seç.",409)
        except sqlite3.Error:
            self.reply("Veritabanına ulaşılamadı. Yeniden dene.",503)
        except (ValueError,KeyError,TypeError,AttributeError,IndexError):
            self.reply("Girdiğin bilgileri kontrol et.",400)


if __name__=="__main__":
    ThreadingHTTPServer((os.getenv("HOST","127.0.0.1"),int(os.getenv("PORT",8765))),Handler).serve_forever()

