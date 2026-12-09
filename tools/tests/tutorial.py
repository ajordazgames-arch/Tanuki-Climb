import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
import asyncio
from playwright.async_api import async_playwright
H="""()=>{const s=G.scene.getScene('g');return {area:s.areaIdx,hint:s.hint&&s.hint.kind,touch:s.isTouch}}"""
async def run(touch):
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=["--use-gl=swiftshader","--enable-webgl","--ignore-gpu-blocklist"])
        kw = dict(viewport={"width":540,"height":960})
        if touch: kw.update(has_touch=True, is_mobile=True, user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1")
        ctx = await b.new_context(**kw); pg = await ctx.new_page()
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto("file://"+ROOT+"/build/test.html"); await pg.wait_for_timeout(1000)
        tag = 't' if touch else 'd'
        for i in range(10):
            await pg.wait_for_timeout(600); h = await pg.evaluate(H)
            if h['hint']: break
        print(tag, 'room1', h); await pg.screenshot(path=f"/tmp/tut_{tag}1.png")
        await pg.keyboard.down("ArrowRight"); await pg.wait_for_timeout(300); print(' moving', await pg.evaluate(H))
        await pg.wait_for_timeout(1500); await pg.keyboard.up("ArrowRight"); await pg.wait_for_timeout(2600)
        print(tag, 'room2', await pg.evaluate(H)); await pg.screenshot(path=f"/tmp/tut_{tag}2.png")
        await pg.keyboard.down("ArrowUp"); await pg.wait_for_timeout(120); await pg.keyboard.up("ArrowUp"); await pg.wait_for_timeout(250)
        print(' after jump', await pg.evaluate(H)); await pg.screenshot(path=f"/tmp/tut_{tag}3.png")
        for i in range(3):
            await pg.keyboard.down("ArrowUp"); await pg.wait_for_timeout(80); await pg.keyboard.up("ArrowUp"); await pg.wait_for_timeout(120)
        print(' after flaps', await pg.evaluate(H))
        await pg.keyboard.down("3"); await pg.wait_for_timeout(100); await pg.keyboard.up("3"); await pg.wait_for_timeout(1500)
        print(' room3', await pg.evaluate(H)); print(' ERR', errs)
        await b.close()
async def main():
    await run(False); await run(True)
asyncio.run(main())
