"""生成周边游玩配图与中文音频，可选上传至项目已有的 COS。"""
import argparse
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA_ROOT = ROOT.parents[1] / 'docs/05-视觉资料/around-guide'
PREFIX = 'miniprogram/guides/around-guide-v1/'
# 用户提供的图片不推断其拍摄或生成来源。
PROVIDED_IMAGES = {'xiuhuajin', 'zhang-jingjiang', 'liushi-tihao', 'zhang-shiming', 'jiaye-library'}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--upload', action='store_true')
    parser.add_argument('--asset-dir', type=Path, help='项目目录之外的素材目录，包含 images 和 audio 子目录')
    args = parser.parse_args()
    if args.upload and not args.asset_dir:
        parser.error('--upload 需要指定 --asset-dir')
    entries = json.loads((DATA_ROOT / 'content.json').read_text(encoding='utf-8'))
    previous = {item['id']: item for item in json.loads((DATA_ROOT / 'manifest.json').read_text(encoding='utf-8'))}
    manifest = []
    for item in entries:
        result = {key: item[key] for key in ('id', 'category', 'title', 'description')}
        for kind, extension in (('image', 'webp'), ('audio', 'mp3')):
            if args.asset_dir:
                path = args.asset_dir / ('images' if kind == 'image' else 'audio') / (item['id'] + '.' + extension)
                digest = hashlib.sha256(path.read_bytes()).hexdigest()[:16]
                result[kind + 'Key'] = PREFIX + kind + '/' + item['id'] + '-' + digest + '.' + extension
            else:
                result[kind + 'Key'] = previous[item['id']][kind + 'Key']
        manifest.append(result)
    (DATA_ROOT / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    # 页面数据由同一份文案与带摘要的资源键生成，避免介绍和音频地址错配。
    page_items = []
    for item in manifest:
        entry = {key: item[key] for key in ('id', 'category', 'title', 'description')}
        entry['imageLabel'] = '图片示意' if item['id'] in PROVIDED_IMAGES else 'AI 示意图'
        entry['imageUrl'] = item['imageKey'].removeprefix('miniprogram/guides/')
        entry['audioUrl'] = item['audioKey'].removeprefix('miniprogram/guides/')
        page_items.append(entry)
    data_file = ROOT.parents[1] / 'frontend/miniprogram/pages/around-guide/guide-data.ts'
    data_file.write_text(
        '/** 周边游玩内容；由 scripts/around-guide/prepare-assets.py 生成。 */\n'
        "import { GUIDE_IMAGE_BASE_URL } from '../../config'\n\n"
        "export const GUIDE_CATEGORIES = [\n"
        "  { id: 'attractions', name: '景点', subtitle: '古镇人文与水乡风景' },\n"
        "  { id: 'performances', name: '演出', subtitle: '演艺与特色活动' },\n"
        "  { id: 'food', name: '美食', subtitle: '品味南浔地方风味' },\n"
        ']\n\n'
        'const entries = ' + json.dumps(page_items, ensure_ascii=False, indent=2) + '\n\n'
        'export const GUIDE_ITEMS = entries.map(item => ({\n'
        '  ...item,\n'
        '  imageUrl: GUIDE_IMAGE_BASE_URL + item.imageUrl,\n'
        '  audioUrl: GUIDE_IMAGE_BASE_URL + item.audioUrl,\n'
        '}))\n', encoding='utf-8')
    if args.upload:
        from qcloud_cos import CosConfig, CosS3Client
        env_path = ROOT.parents[1] / 'deploy' / '.env'
        config = {}
        for line in env_path.read_text(encoding='utf-8-sig').splitlines():
            if '=' in line and not line.lstrip().startswith('#'):
                key, value = line.split('=', 1)
                config[key.strip()] = value.strip().strip('"\'')
        client = CosS3Client(CosConfig(Region=config['COS_REGION'], SecretId=config['COS_SECRET_ID'], SecretKey=config['COS_SECRET_KEY'], Scheme='https'))
        bucket = config['COS_BUCKET']
        for item in manifest:
            for kind, ext, content_type in (('image', 'webp', 'image/webp'), ('audio', 'mp3', 'audio/mpeg')):
                path = args.asset_dir / ('images' if kind == 'image' else 'audio') / (item['id'] + '.' + ext)
                client.put_object(Bucket=bucket, Key=item[kind + 'Key'], Body=path.read_bytes(), ContentType=content_type)
                print('uploaded:', item['id'], kind, flush=True)


if __name__ == '__main__':
    main()
