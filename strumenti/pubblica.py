"""Rigenera l'elenco per il service worker dopo ogni modifica."""
from pathlib import Path
import hashlib,json
root=Path(__file__).resolve().parents[1]
paths=['index.html','manifest.webmanifest','privacy.html','style.css','main.js','map.js','app.js','telefono.js','archivio.js','inflate.js','regular.ttf','bold.ttf','title.ttf','DMSans-LICENSE.txt','Lora-LICENSE.txt']
for name in ['icone','dati']:
    paths.extend(sorted(str(f.relative_to(root)) for f in (root/name).iterdir() if f.is_file() and not f.name.startswith('.')))
def checksum(name):
    return hashlib.sha256((root/name).read_bytes()).hexdigest()
digests = {p:checksum(p) for p in paths}
version = hashlib.sha256((json.dumps(digests)+checksum('sw.js')).encode()).hexdigest()[:16]
(root/'risorse.js').write_text('const versione = '+json.dumps(version)+';\nconst risorse = '+json.dumps(digests,indent=2,sort_keys=True)+';\n')
print(version,len(paths),sum((root/p).stat().st_size for p in paths))
