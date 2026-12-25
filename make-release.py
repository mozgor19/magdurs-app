from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib

files = ["app.js","server.py","production.py","index.html","style.css","sw.js",
         "manifest.webmanifest","icon-180.png","icon-192.png","icon-512.png",
         "deploy/Caddyfile","deploy/compose.yaml","deploy/Dockerfile",
         "deploy/.dockerignore","deploy/requirements.txt","deploy/README.md"]
out=Path('release/magdurs-web.zip')
out.parent.mkdir(exist_ok=True)
with ZipFile(out,'w',ZIP_DEFLATED) as z:
    for item in files:
        path=Path(item)
        if not path.is_file() or path.is_symlink():
            raise ValueError(item)
        z.write(path,'magdurs/'+path.name)
with ZipFile(out) as z:
    assert not z.testzip()
    assert len(z.namelist())==len(files)
digest=hashlib.sha256(out.read_bytes()).hexdigest()
out.with_suffix('.zip.sha256').write_text(digest+'  '+out.name+'\n')
print(out,out.stat().st_size,digest)

