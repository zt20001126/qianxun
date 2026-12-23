# 周边游玩图文与音频素材

- `content.json` 是 24 条内容的文案源；图片和音频保存在 COS，不放在项目目录中。
- 绣花锦、张静江故居、刘氏梯号、张石铭旧宅和嘉业堂藏书楼图片由用户提供；象门旧藏艺术馆、金氏故居、庞氏旧宅使用参考实景资料生成的入口示意图，标注为 AI 示意图；其余非用户提供的图片由内置图像生成工具生成。生成主题见 `content.json`，通用提示为：`Create one realistic documentary-style landscape photograph-like image of [主题], a plausible Nanxun Jiangnan setting, natural lighting, no text, no watermark. This is an illustrative reconstruction, avoid invented prominent signage.`
- 音频使用 `zh-CN-XiaoxiaoNeural` 普通话女声，以稍舒缓的语速朗读标题与对应介绍。文案修改后须重新生成相应音频。
- 展示用媒体资源采用带内容摘要的 COS 对象键，清单见 `manifest.json`；小程序从现有公开素材域名按需加载。维护脚本位于 `scripts/around-guide/`。仅更新文案和页面数据时运行 `python scripts/around-guide/prepare-assets.py`。更换素材时，在项目目录外准备包含全部 `images/<id>.webp` 和 `audio/<id>.mp3` 的目录，运行 `python scripts/around-guide/prepare-assets.py --asset-dir <素材目录> --upload`，然后运行 `python scripts/around-guide/verify-assets.py` 验证云端资源。
- `create-audio.py` 需要 Python、`edge-tts` 及可访问的语音合成服务，可通过 `--proxy` 指定代理；先生成到临时目录并检查音频，再放入外部素材目录。上传需要 `cos-python-sdk-v5` 和本机 `deploy/.env` 中的 COS 配置。不要将凭据提交或写入客户端。
- `verify-assets.py` 检查 24 条文案、素材摘要及云端 HTTP 读取；需要 Pillow 和网络访问。
- 「四象浮宴」名称及具体演出待景区核实；「南浔夜宴」不固定写入存在资料分歧的地点。演出安排以景区公告为准。

## 三处新增景点的参考资料

2026-12-23 更新：三处图片参考用户上传照片中的主要特征，重新构图生成，分别呈现拔步床侧面、金氏故居入口和庞氏旧宅入口示意。页面标注 AI 示意图，建筑细节并非实拍。

- [象门旧藏艺术馆](https://you.ctrip.com/sight/huzhou68/151562360.html)参照游客照片中的石框门洞和横向金字馆牌，馆名与新版导览图一致。
- [金氏故居](https://www.zjsjw.gov.cn/zhuantizhuanlan/qinglianwenhua/qingfengzhilv/202109/t20210913_4733627.shtml)参考[金宅砖雕门楼照片](https://www.zjsjw.gov.cn/zhuantizhuanlan/qinglianwenhua/jiaguijiaxun/202604/t20260423_7344880.shtml)和[家风传承馆入口资料](https://www.sohu.com/a/713832193_121106832)重构，临街立面细节未逐项核实。
- [庞氏旧宅](https://www.thepaper.cn/detail/32236282)参考[开放报道的入口照片](https://m.thepaper.cn/newsDetail_forward_32236321)，保留高墙、石门框和竖牌的布局。
