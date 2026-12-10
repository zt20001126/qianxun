# 周边游玩图文与音频素材

- `content.json` 是 18 条内容的文案源；图片和音频保存在 COS，不放在项目目录中。
- 绣花锦、张静江故居、刘氏梯号、张石铭旧宅和嘉业堂藏书楼图片由用户提供；其他图片由内置图像生成工具生成。生成主题见 `content.json`，通用提示为：`Create one realistic documentary-style landscape photograph-like image of [主题], a plausible Nanxun Jiangnan setting, natural lighting, no text, no watermark. This is an illustrative reconstruction, avoid invented prominent signage.`
- 音频使用 `zh-CN-XiaoxiaoNeural` 普通话女声，以稍舒缓的语速朗读标题与对应介绍。文案修改后须重新生成相应音频。
- 展示用媒体资源采用带内容摘要的 COS 对象键，清单见 `manifest.json`；小程序从现有公开素材域名按需加载。维护脚本位于 `scripts/around-guide/`。仅更新文案和页面数据时运行 `python scripts/around-guide/prepare-assets.py`。更换素材时，在项目目录外准备包含全部 `images/<id>.webp` 和 `audio/<id>.mp3` 的目录，运行 `python scripts/around-guide/prepare-assets.py --asset-dir <素材目录> --upload`，然后运行 `python scripts/around-guide/verify-assets.py` 验证云端资源。
- `create-audio.py` 需要 Python、`edge-tts` 及可访问的语音合成服务，可通过 `--proxy` 指定代理；先生成到临时目录并检查音频，再放入外部素材目录。上传需要 `cos-python-sdk-v5` 和本机 `deploy/.env` 中的 COS 配置。不要将凭据提交或写入客户端。
- `verify-assets.py` 检查 18 条文案、素材摘要及云端 HTTP 读取；需要 Pillow 和网络访问。
- 「四象浮宴」名称及具体演出待景区核实；「南浔夜宴」不固定写入存在资料分歧的地点。演出安排以景区公告为准。
