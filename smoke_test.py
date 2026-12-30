from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import threading
from playwright.sync_api import sync_playwright
from pathlib import Path
import os
root=Path(__file__).resolve().parent
files={"/": (root/"index.html").read_text(encoding="utf-8")}
files.update({"/"+name:(root/name).read_text(encoding="utf-8") for name in ("style.css","model.mjs","app.mjs","chart.mjs")})
class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path in ("/icons/app.png", "/icons/apple-touch-icon.png", "/favicon.ico"):
            self.send_response(200)
            self.send_header("Content-Type", "image/x-icon" if self.path.endswith(".ico") else "image/png")
            self.end_headers()
            self.wfile.write((root/self.path[1:]).read_bytes())
            return
        if self.path not in files:
            self.send_response(404); self.end_headers(); return
        data=files[self.path].encode("utf-8")
        typ="text/html" if self.path=="/" else ("text/css" if self.path.endswith(".css") else "text/javascript")
        self.send_response(200);self.send_header("Content-Type",typ+"; charset=utf-8");self.end_headers();self.wfile.write(data)
    def log_message(self,*a):pass
out=root/"test-output"
out.mkdir(exist_ok=True)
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
    assert page.locator(".brand img").evaluate("img => img.naturalWidth") == 512
    for rel, size in (("icon", 256), ("apple-touch-icon", 180)):
        link = page.locator(f'link[rel="{rel}"]')
        assert link.evaluate("async el => { const i = new Image(); i.src = el.href; await i.decode(); return i.naturalWidth }") == size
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
    # グラフ：未記録は 0 点にせず点線、名前は文字として表示する
    page.locator("#topics").scroll_into_view_if_needed()
    assert page.locator("#chart .topic").count()==2 and page.locator("#chart .span").count()==1 and page.locator("#chart .empty").count()==1
    page.locator("#chart .topic").last.focus()
    assert "次の話題" in page.locator("#chart figcaption").inner_text() and "未記録" in page.locator("#chart figcaption").inner_text()
    page.reload();page.locator("#timeline li").first.wait_for()
    assert page.locator("#people-list article").count()==1
    # 画面幅ごとの配置：はみ出し、切り替えとの重なり、押せる大きさ
    for name,width,height in (("small",320,568),("phone",390,844),("desktop",1280,800)):
        phone=width<700
        c=browser.new_context(viewport={"width":width,"height":height},device_scale_factor=2,has_touch=phone,is_mobile=phone,reduced_motion="reduce",timezone_id="Asia/Tokyo")
        view=c.new_page(); view.on("pageerror",lambda e:errors.append(str(e)));view.on("request",lambda req:requests.append(req.url))
        view.goto(f"http://127.0.0.1:{server.server_port}/");view.locator("#timeline li").first.wait_for()
        assert view.evaluate("document.documentElement.scrollWidth-innerWidth")==0,name
        small=view.evaluate("[...document.querySelectorAll('button,nav a,input,select')].filter(e=>e.offsetHeight<44||e.offsetWidth<44||(e.matches('a,button')&&e.scrollWidth>e.clientWidth)).map(e=>e.textContent||e.name)")
        assert not small,(name,small)
        assert view.locator("#chart .span").count()==2
        for link,target in (("会話","topics"),("レビュー","review"),("共通知識","knowledge"),("分析","overview")):
            view.locator("nav a",has_text=link).click()
            view.locator(f'nav a[aria-current][href="#{target}"]').wait_for()
            if target=="topics":
                view.locator("#chart").scroll_into_view_if_needed();view.screenshot(path=out/f"{name}-topics.png")
        view.screenshot(path=out/f"{name}-overview.png")
        view.evaluate("scrollTo(0,1e6)")
        if phone: assert view.evaluate("document.querySelector('nav').getBoundingClientRect().top>=document.querySelector('footer').getBoundingClientRect().bottom"),name
        c.close()
    assert not errors, errors
    assert all(url.startswith("http://127.0.0.1:") for url in requests)
    print("Chromium mobile viewport: add person safely, new conversation, add topics, overnight activity, review, knowledge, filter, reload reset, no overflow/page error/external requests PASS")
    browser.close()
server.shutdown()
