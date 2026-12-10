"""根据导览文案生成神经网络中文讲解，先写入临时目录以便整体校验。"""
import argparse
import asyncio
import hashlib
import json
import tempfile
from pathlib import Path

import edge_tts

ROOT = Path(__file__).resolve().parent
DATA_ROOT = ROOT.parents[1] / 'docs/05-视觉资料/around-guide'
VOICE = 'zh-CN-XiaoxiaoNeural'
RATE = '-6%'
ATTEMPTS = 4


async def synthesize(item, output_dir, proxy, semaphore):
    """每条失败独立重试，避免中断时覆盖现有音频。"""
    async with semaphore:
        destination = output_dir / (item['id'] + '.mp3')
        temporary = destination.with_suffix('.part')
        fingerprint_file = destination.with_suffix('.sha256')
        text = item['title'] + '。' + item['description']
        fingerprint = hashlib.sha256((VOICE + RATE + text).encode('utf-8')).hexdigest()
        if (destination.exists() and destination.stat().st_size > 1000
                and fingerprint_file.exists() and fingerprint_file.read_text(encoding='utf-8') == fingerprint):
            print('已生成:', item['id'], flush=True)
            return
        for attempt in range(ATTEMPTS):
            try:
                speech = edge_tts.Communicate(
                    text, VOICE, rate=RATE, proxy=proxy,
                )
                await speech.save(str(temporary))
                if temporary.stat().st_size <= 1000:
                    raise ValueError('音频文件为空')
                temporary.replace(destination)
                fingerprint_file.write_text(fingerprint, encoding='utf-8')
                print('已生成:', item['id'], flush=True)
                return
            except Exception as error:
                temporary.unlink(missing_ok=True)
                if attempt == ATTEMPTS - 1:
                    raise RuntimeError(f'语音生成失败: {item["id"]}') from error
                await asyncio.sleep(2 ** attempt)


async def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--proxy', help='可选的本机 HTTP 代理地址')
    parser.add_argument('--output-dir', default=str(Path(tempfile.gettempdir()) / 'qianxun-guide-neural-audio'))
    args = parser.parse_args()
    output_dir = Path(args.output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
    entries = json.loads((DATA_ROOT / 'content.json').read_text(encoding='utf-8'))
    semaphore = asyncio.Semaphore(3)
    await asyncio.gather(*(synthesize(item, output_dir, args.proxy, semaphore) for item in entries))
    print('生成完成:', len(entries), flush=True)


if __name__ == '__main__':
    asyncio.run(main())
