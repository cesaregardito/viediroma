"""Prepara gli archivi web, mantenendo tutti i valori e le coordinate dell'app."""
from pathlib import Path
import json, sys, gzip, hashlib, re

root = Path(__file__).resolve().parents[1]
src = Path(sys.argv[1])
out = root / 'dati'
out.mkdir(exist_ok=True)
limit = 336000
catalog = {}

def read(name):
    return json.loads((src / (name + '.json')).read_bytes())

def encode(item):
    return json.dumps(item, separators=(',', ':'), ensure_ascii=False).encode('utf-8')

def pack(name, content):
    data = gzip.compress(content, compresslevel=9, mtime=0)
    chunks = []
    for start in range(0, len(data), limit):
        piece = data[start:start+limit]
        suffix = hashlib.sha256(piece).hexdigest()[:12]
        filename = '%s-%02d-%s.bin' % (name, len(chunks), suffix)
        (out/filename).write_bytes(piece)
        chunks.append([filename, len(piece)])
    catalog[name] = chunks
    print(name, len(data), len(chunks), flush=True)

def integer(dst, n):
    assert 0 <= n < 2**30
    while n >= 128:
        dst.append((n & 127) | 128)
        n >>= 7
    dst.append(n)

def geometry(rows, base=(0,0)):
    # La lunghezza dispari indica un codice di livello prima delle coordinate.
    buf = bytearray()
    integer(buf,len(rows))
    prev = list(base)
    for p in rows:
        integer(buf, len(p))
        if len(p)%2:
            integer(buf, int(p[0]))
        for i,v in enumerate(p[len(p)%2:]):
            n = int(v)
            assert v == n
            d = n - prev[i%2]
            prev[i%2] = n
            integer(buf, (d<<1) ^ (d>>31))
    return buf

if __name__ == '__main__':
    for f in out.glob('*.bin'):
        if re.fullmatch(r'(testi|strade|edifici)-\d+-[0-9a-f]{12}\.bin',f.name): f.unlink()
    tables = ['places','stories','facts','atlante','biografie','edizione','percorsi']
    pack('testi', encode({k:read(k) for k in tables}))
    roads = read('ways')
    buf = geometry(read('terrain'))
    integer(buf, len(roads))
    for code, paths in roads.items():
        integer(buf, int(code))
        buf.extend(geometry(paths))
    pack('strade', buf)
    buf = bytearray()
    for code in sorted(read('blocks')):
        x,y=map(int,code.split('_'))
        block=geometry(read('blocks/'+code), (x*1500,y*1500))
        integer(buf,x+1000)
        integer(buf,y+1000)
        integer(buf,len(block))
        buf.extend(block)
    pack('edifici',buf)
    (out/'indice.json').write_bytes(encode(catalog))
