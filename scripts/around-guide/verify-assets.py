"""核对图文、音频文件与 COS 公开地址的一一对应关系。"""
from concurrent.futures import ThreadPoolExecutor
import hashlib
import io
import json
from pathlib import Path
from urllib.request import Request, urlopen

from PIL import Image

root = Path(__file__).resolve().parent
data_root = root.parents[1] / 'docs/05-视觉资料/around-guide'
entries = json.loads((data_root / 'content.json').read_text(encoding='utf-8'))
manifest = json.loads((data_root / 'manifest.json').read_text(encoding='utf-8'))
assert len(entries) == len(manifest) == 21
assert len({entry['id'] for entry in entries}) == 21
urls = []
for source, item in zip(entries, manifest):
    assert all(source[key] == item[key] for key in ('id', 'category', 'title', 'description'))
    for kind, folder, extension in (('image', 'images', 'webp'), ('audio', 'audio', 'mp3')):
        urls.append(('https://qianxun-1536638067.cos.ap-shanghai.myqcloud.com/' + item[kind + 'Key'], kind, item[kind + 'Key']))

def check(value):
    url, kind, key = value
    with urlopen(Request(url), timeout=45) as response:
        expected = 'image/webp' if kind == 'image' else 'audio/mpeg'
        assert response.status == 200 and response.headers.get_content_type() == expected, url
        data = response.read()
        assert len(data) > 1000 and hashlib.sha256(data).hexdigest()[:16] in key, url
        if kind == 'image':
            with Image.open(io.BytesIO(data)) as image:
                image.verify()

with ThreadPoolExecutor(max_workers=8) as pool:
    list(pool.map(check, urls))
print('21 组文案、图片和音频校验通过，42 个云端资源可读取。')
