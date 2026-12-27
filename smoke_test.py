from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import threading
from playwright.sync_api import sync_playwright
from pathlib import Path
import os
root=Path(__file__).resolve().parent
files={"/": (root/"index.html").read_text(encoding="utf-8")}
files.update({"/"+name:(root/name).read_text(encoding="utf-8") for name in ("style.css","model.mjs","app.mjs")})
class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path not in files:
            self.send_response(404); self.end_headers(); return
        data=files[self.path].encode("utf-8")
        typ="text/html" if self.path=="/" else ("text/css" if self.path.endswith(".css") else "text/javascript")
        self.send_response(200);self.send_header("Content-Type",typ+"; charset=utf-8");self.end_headers();self.wfile.write(data)
    def log_message(self,*a):pass
server=ThreadingHTTPServer(("127.0.0.1",0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"),headless=True)
    page=browser.new_page(viewport={"width":390,"height":844},timezone_id="Asia/Tokyo")
    errors=[]; requests=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("request",lambda req:requests.append(req.url))
    page.goto(f"http://127.0.0.1:{server.server_port}/")
    page.locator("#timeline li").first.wait_for()
    assert page.locator("#timeline li").count()==2
    assert page.locator("#metrics").inner_text().find("850 円")>=0
    page.locator("#person-form [name=display_name]").fill("<img src=x onerror=alert(1)>")
    page.locator("#person-form button").click()
    assert page.locator("#people-list article").count()==2 and page.locator("#people-list img").count()==0
    page.locator("#new-session").click()
    page.locator("#topic-form select").select_option(label="<img src=x onerror=alert(1)>")
    page.locator("#topic-form [name=conversation_started_at]").fill("2026-01-21T19:00")
    page.locator("#topic-form [name=duration_minutes]").fill("10")
    page.locator("#topic-form [name=topic]").fill("架空テーマ")
    page.locator("#topic-form [name=self_rating]").fill("90")
    page.locator("#topic-form button").click()
    assert "架空テーマ" in page.locator("#timeline").inner_text()
    page.locator("#topic-form [name=duration_minutes]").fill("5")
    page.locator("#topic-form [name=topic]").fill("次の話題")
    page.locator("#topic-form button").click()
    assert page.locator("#timeline li").count()==2
    page.locator("#activity-form select[name=person_id]").select_option(label="<img src=x onerror=alert(1)>")
    page.locator("#activity-form [name=started_at]").fill("2026-01-21T23:50")
    page.locator("#activity-form [name=ended_at]").fill("2026-01-22T00:10")
    page.locator("#activity-form [name=cost_yen]").fill("1200")
    page.locator("#activity-form button").click()
    assert "20 分" in page.locator("#activity-list").inner_text()
    assert "2,050 円" in page.locator("#metrics").inner_text()
    page.locator("#review-select").select_option(index=1)
    page.locator("#review-form [name=good]").fill("自分の練習")
    page.locator("#review-form [name=next_action]").fill("次回は話を聞く")
    page.locator("#review-form button").click()
    assert "次回は話を聞く" in page.locator("#reviews-list").inner_text()
    page.locator("#knowledge-form [name=category]").fill("架空")
    page.locator("#knowledge-form [name=subject]").fill("例")
    page.locator("#knowledge-form [name=knowledge]").fill("架空メモ")
    page.locator("#knowledge-form [name=source_url]").fill("https://example.com/")
    page.locator("#knowledge-form button").click()
    assert "架空メモ" in page.locator("#knowledge-list").inner_text()
    page.locator("#period [name=from]").fill("2026-01-20")
    page.locator("#period button").click()
    assert "1,200 円" in page.locator("#metrics").inner_text()
    assert page.evaluate("document.documentElement.scrollWidth<=window.innerWidth")
    page.reload();page.locator("#timeline li").first.wait_for()
    assert page.locator("#people-list article").count()==1
    assert not errors, errors
    assert all(url.startswith("http://127.0.0.1:") for url in requests)
    print("Chromium mobile viewport: add person safely, new conversation, add topics, overnight activity, review, knowledge, filter, reload reset, no overflow/page error/external requests PASS")
    browser.close()
server.shutdown()
