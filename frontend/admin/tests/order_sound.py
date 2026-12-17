"""在管理后台构建后运行 python tests/order_sound.py，需要 Playwright 和 Chrome。"""
from pathlib import Path
from subprocess import Popen
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright


def mock_api(route):
    # 首次请求建立游标，下一轮模拟一笔新订单。
    url = urlparse(route.request.url)
    data = {"list": [], "total": 0, "page": 1, "size": 20}
    if url.path == "/api/admin/order-notifications":
        events = [{"type": "STAY", "order_id": "1"}] if "after=0" in url.query else []
        data = {"instance_id": "test", "next_after": "1" if url.query else "0",
                "events": events, "has_more": False, "gap": False}
    route.fulfill(json={"code": 200, "data": data})


def check(chromium, policy, gesture):
    browser = chromium.launch(channel="chrome", args=[f"--autoplay-policy={policy}"])
    page = browser.new_page()
    page.set_default_timeout(8000)
    page.route("**/api/**", mock_api)
    # 保留浏览器原生播放行为，检查实际音频进度与静音状态。
    page.add_init_script("""
        localStorage.setItem('qx_admin_token', 'test')
        localStorage.setItem('qx_admin_profile', '{"username":"test"}')
        window.Audio = class extends Audio {
            constructor(src) {
                super(src)
                if (src.includes('new-order.mp3')) window.alertAudio = this
            }
        }
    """)
    if gesture in ("click", "key"):
        # 无头浏览器可能放行自动播放，仅模拟第一次拒绝，重试仍走真实音频。
        page.add_init_script("""
            const play = HTMLMediaElement.prototype.play
            HTMLMediaElement.prototype.play = function () {
                if (this === window.alertAudio && !this.muted && !this.denied) {
                    this.denied = true
                    return Promise.reject(new DOMException('Blocked', 'NotAllowedError'))
                }
                return play.call(this)
            }
        """)
    page.goto("http://127.0.0.1:14273/points")
    page.locator(".order-alert").wait_for(state="attached")
    page.reload()
    page.locator(".order-alert").wait_for(state="attached")
    assert page.locator(".order-alert button").count() == 0
    if gesture == "before":
        page.locator(".sidebar-brand").click()
    page.locator(".order-alert-card").wait_for()
    if gesture in ("click", "key"):
        page.get_by_text("重试播放").wait_for()
        if gesture == "click":
            page.locator(".sidebar-brand").click()
        else:
            page.keyboard.press("a")
    page.wait_for_function("!alertAudio.paused && !alertAudio.muted && alertAudio.currentTime > 0")
    page.get_by_text("我知道了", exact=True).click()
    assert page.evaluate("alertAudio.paused")
    browser.close()
    print("PASS", policy, gesture)


if __name__ == "__main__":
    server = Popen(["node", "node_modules/vite/bin/vite.js", "preview", "--host",
                    "127.0.0.1", "--port", "14273", "--strictPort"],
                   cwd=Path(__file__).resolve().parents[1])
    try:
        with sync_playwright() as pw:
            assert server.poll() is None
            check(pw.chromium, "no-user-gesture-required", None)
            for action in ("before", "click", "key"):
                check(pw.chromium, "document-user-activation-required", action)
    finally:
        server.terminate()
        server.wait()
