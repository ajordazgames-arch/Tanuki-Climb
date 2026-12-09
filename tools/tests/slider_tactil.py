import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
import asyncio
from playwright.async_api import async_playwright
P="""()=>{const s=G.scene.getScene('g');const p=s.players[0];return {x:p.s.x|0,y:p.s.y|0,vy:p.s.body.velocity.y|0,t:{...s.touch},sid:s.slider.id,knob:s.sliderKnob.x|0}}"""
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=["--use-gl=swiftshader","--enable-webgl","--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width":540,"height":960}, has_touch=True, is_mobile=True, user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1")
        pg = await ctx.new_page(); errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto("file://"+ROOT+"/build/test.html"); await pg.wait_for_timeout(1200)
        cdp = await ctx.new_cdp_session(pg)
        async def touch(kind, pts): await cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": pts})
        print("start", await pg.evaluate(P))
        # dedo 1 en el slider, arrastra a la derecha
        await touch("touchStart", [{"x":150,"y":820,"id":1}]); await pg.wait_for_timeout(100)
        await touch("touchMove", [{"x":200,"y":820,"id":1}]); await pg.wait_for_timeout(600)
        print("slide right", await pg.evaluate(P)); await pg.screenshot(path="/tmp/sl1.png")
        # dedo 2 toca arriba en medio de la pantalla: salta mientras sigue moviéndose
        await touch("touchStart", [{"x":200,"y":820,"id":1},{"x":400,"y":500,"id":2}]); await pg.wait_for_timeout(150)
        print("+tap jump", await pg.evaluate(P))
        await touch("touchEnd", [{"x":200,"y":820,"id":1}]); await pg.wait_for_timeout(100)
        await touch("touchMove", [{"x":80,"y":820,"id":1}]); await pg.wait_for_timeout(500)
        print("slide left", await pg.evaluate(P))
        await touch("touchEnd", []); await pg.wait_for_timeout(500)
        print("released", await pg.evaluate(P))
        # pausa para ver el panel del tutorial
        await pg.wait_for_timeout(2500); await pg.screenshot(path="/tmp/sl2.png")
        print(errs); await b.close()
asyncio.run(main())
