"""WSGI entry point for the private group deployment."""
import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import sys
from http import HTTPStatus
from pathlib import Path

import server

DATA = Path(os.environ.get("DATA_DIR", "/data"))
KEY = DATA / "instance.key"
server.DB = str(DATA / "groups.db")


def load_secret(create=False):
    if not KEY.exists() and create:
        if Path(server.DB).exists():
            raise RuntimeError("Restore instance.key with the existing groups.db")
        with KEY.open("xb") as out:
            out.write(secrets.token_bytes(32))
    value = KEY.read_bytes()
    if len(value)!=32:
        raise RuntimeError("Invalid instance.key")
    return value


def mac(secret, data):
    return hmac.new(secret, data.encode(), hashlib.sha256).hexdigest()


def application(secret, domain):
    if not re.fullmatch(r"[a-z0-9][a-z0-9.-]+[a-z0-9]", domain):
        raise ValueError("Set DOMAIN to a lowercase hostname")
    creation_key = mac(secret, "create:v1")
    def app(env, start):
        def send(value, code=200, mime="application/json"):
            content = value if isinstance(value,bytes) else json.dumps(value).encode()
            start(f"{code} {HTTPStatus(code).phrase}", [
                ("Content-Type",mime if mime=="image/png" else mime+"; charset=utf-8"),
                ("Content-Length",str(len(content))),
                ("Cache-Control","no-store"),("Referrer-Policy","no-referrer"),
                ("X-Frame-Options","DENY"),("X-Content-Type-Options","nosniff"),
                ("Content-Security-Policy","default-src 'self'; frame-src https://wordleturkce.bundle.app; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'")])
            return [content]

        path = env["PATH_INFO"]
        if env.get("HTTP_HOST") not in (domain, domain+":443"):
            return send({},403)
        if env["REQUEST_METHOD"] in ("GET","HEAD"):
            file = server.FILES.get(path)
            if not file:
                return send({},404)
            return send((server.ROOT/file[0]).read_bytes(),mime=file[1])
        if path!="/api" or env["REQUEST_METHOD"]!="POST":
            return send({},404)
        try:
            length = int(env.get("CONTENT_LENGTH") or 0)
            if env.get("HTTP_ORIGIN")!="https://"+domain:
                return send("Geçersiz kaynak.",403)
            if not 0<length<=8192 or env.get("CONTENT_TYPE")!="application/json":
                raise ValueError
            body = json.loads(env["wsgi.input"].read(length))
            if body.get("action")=="create" and not hmac.compare_digest(body.get("key",""),creation_key):
                return send("Grup oluşturmak için sunucu sahibinden kod al.",401)
            # Only scoped, keyed identifiers go into the production database.
            if not re.fullmatch("[0-9a-f]{32}",body["token"]):
                raise ValueError
            body["token"]=mac(secret,"member:v1:"+body["room"]+":"+body["token"])[:32]
            return send(server.handle(body))
        except PermissionError:
            return send("Üyelik veya geçerli davet gerekli.",403)
        except server.Final:
            return send("Bu oyunun skorunu zaten girdin. Kaydedilen skor değiştirilemez.",409)
        except sqlite3.IntegrityError:
            return send("Bu ad kullanılıyor.",409)
        except sqlite3.Error:
            return send("Veritabanı açılamadı.",503)
        except (TypeError,ValueError,KeyError,AttributeError,IndexError,RecursionError):
            return send("Bilgileri kontrol et.",400)
    return app


if __name__=="__main__":
    os.umask(0o077)
    if sys.argv[1:]==["code"]:
        print(mac(load_secret(),"create:v1"))
    else:
        from waitress import serve
        serve(application(load_secret(create=True),os.environ["DOMAIN"]),
              listen="0.0.0.0:8080",threads=48,connection_limit=128,
              max_request_body_size=16384,channel_timeout=40)

