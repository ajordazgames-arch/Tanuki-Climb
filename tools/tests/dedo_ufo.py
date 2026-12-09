import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
import asyncio
from playwright.async_api import async_playwright
async def run(touch):
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=["--use-gl=swiftshader","--enable-webgl","--ignore-gpu-blocklist"])
        kw = dict(viewport={"width":540,"height":960})
        if touch: kw.update(has_touch=True, is_mobile=True, user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1")
        ctx = await b.new_context(**kw); pg = await ctx.new_page(); errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto("file://"+ROOT+"/build/test.html"); await pg.wait_for_timeout(6500)
        print(await pg.evaluate("()=>{const s=G.scene.getScene('g');return [!!s.pointer, s.pointer&&s.pointer.alpha]}"))
        await pg.screenshot(path=f"/tmp/ptr_{int(touch)}.png")
        await pg.keyboard.down("ArrowRight"); await pg.wait_for_timeout(1600); await pg.keyboard.up("ArrowRight"); await pg.wait_for_timeout(600)
        print(await pg.evaluate("()=>{const s=G.scene.getScene('g');return [!!s.pointer, s.areaIdx, !!s.riding]}"))
        print(errs); await b.close()
async def main(): await run(False); await run(True)
asyncio.run(main())
