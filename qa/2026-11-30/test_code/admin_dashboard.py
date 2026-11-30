"""用 Chrome 和模拟 API 核查后台路由及经营总览。"""

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


class SpaHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path in ("/home", "/login"):
            self.path = "/index.html"
        super().do_GET()

    def log_message(self, *args):
        pass


def fulfill_fixture(route):
    """营业额和净利润使用不同数值，以便核查独立指标。"""
    month = {
        "unoccupied_order_revenue": "120.00", "checked_in_order_revenue": "80.00",
        "platform_fee": "0.00", "platform_commission": "0.00", "extra_commission": "0.00",
        "net_amount": "200.00", "expense_amount": "15.00", "operating_profit": "65.00",
        "occupancy_rate": 0,
    }
    endpoint = urlsplit(route.request.url).path.rsplit("/", 1)[-1]
    responses = {
        "dashboard": {"date": "2026-11-30", "occupied_rooms": 0, "total_rooms": 6,
                      "rooms": [], "month_summary": month},
        "overview": {**month, "paid_amount": "200.00", "order_count": 2, "night_count": 2},
    }
    route.fulfill(json={"code": 200, "message": "success", "data": responses.get(endpoint, {"list": []})})


def check_dashboard(browser, origin):
    """按页面实际渲染的指标和金额核查月度看板。"""
    anonymous = browser.new_page()
    anonymous.goto(f"{origin}/home")
    expect(anonymous).to_have_url(f"{origin}/login")
    anonymous.close()
    print("未登录访问 /home 正确跳转 /login")

    page = browser.new_page()
    page.add_init_script("""localStorage.setItem('qx_admin_token', 'qa-browser-stub');
        localStorage.setItem('qx_admin_profile', JSON.stringify({ id: 1, username: 'qa' }));""")
    page.route("**/api/admin/**", fulfill_fixture)
    page.goto(f"{origin}/home")
    page.get_by_role("button", name="按月统计").click()
    expect(page.locator(".dashboard-mode-switch .is-active-month")).to_be_visible()
    expect(page.locator(".dashboard-kpis")).to_be_visible()
    cards = page.locator(".dashboard-kpi").all_inner_texts()
    expected = {"未入住订单营业额": "120.00", "已入住订单营业额": "80.00", "净利润": "65.00"}
    missing = [label for label, amount in expected.items()
               if not any(label in card and amount in card for card in cards)]
    assert not missing, f"缺少月度指标或金额不匹配：{', '.join(missing)}"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chrome", required=True, help="Chrome 或 Chromium 可执行文件路径")
    args = parser.parse_args()
    dist = Path(__file__).resolve().parents[3] / "frontend" / "admin" / "dist"
    if not (dist / "index.html").is_file():
        parser.error("先运行 npm --prefix frontend/admin run build")

    with ThreadingHTTPServer(("127.0.0.1", 0), partial(SpaHandler, directory=str(dist))) as server:
        worker = Thread(target=server.serve_forever)
        worker.start()
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(executable_path=args.chrome)
                try:
                    check_dashboard(browser, f"http://127.0.0.1:{server.server_port}")
                finally:
                    browser.close()
        finally:
            server.shutdown()
            worker.join()


if __name__ == "__main__":
    main()
