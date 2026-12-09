import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
import asyncio
from playwright.async_api import async_playwright
MOCK = """window.__ev=[];const L=(...a)=>window.__ev.push(a.join(' '));
window.PokiSDK={init:()=>{L('init');return Promise.resolve()},gameLoadingFinished:()=>L('loaded'),gameplayStart:()=>L('gameplayStart'),gameplayStop:()=>L('gameplayStop'),measure:(c,w,a)=>L('measure',c,w,a),commercialBreak:()=>{L('AD!');return Promise.resolve()}};"""
TO_STAR="""()=>{const s=G.scene.getScene('g');const st=s.stars.find(t=>!t.taken&&!t.hidden&&t.area===s.areaIdx);if(!st)return 'nostar';s.players[0].s.body.reset(st.x,st.y+20);return 'ok'}"""
KILL="""()=>{const s=G.scene.getScene('g');const es=s.enemies.getChildren().filter(e=>e.area===s.areaIdx);es.forEach(e=>{if(e.kind==='boss')e.active2=true;for(let i=0;i<40&&e.active;i++)s.hurt(e,1)});return es.length}"""
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=["--use-gl=swiftshader","--enable-webgl","--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width":540,"height":960})
        await ctx.route("**/poki-sdk.js", lambda r: r.fulfill(status=200, content_type="text/javascript", body="/*mock*/"))
        await ctx.add_init_script(MOCK)
        # exponer el juego para la prueba
        pg = await ctx.new_page(); errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto("file://"+ROOT+"/build/poki_test/index.html"); await pg.wait_for_timeout(1500)
        
        print("before input:", await pg.evaluate("()=>__ev"))
        print("ui:", await pg.evaluate("()=>{const s=G.scene.getScene('g');return {edit:!!s.editBtn, restartX:s.restartBtn.x}}"))
        await pg.keyboard.down("ArrowRight"); await pg.wait_for_timeout(100); await pg.keyboard.up("ArrowRight")
        await pg.keyboard.down("3"); await pg.wait_for_timeout(100); await pg.keyboard.up("3"); await pg.wait_for_timeout(300)
        print("debug key 3 ignored? area:", await pg.evaluate("()=>G.scene.getScene('g').areaIdx"))
        await pg.wait_for_timeout(3000)
        for room in range(1, 10):
            if room in (1, 3, 6, 9):
                if room == 9: await pg.wait_for_timeout(1500)
                await pg.evaluate(KILL); await pg.wait_for_timeout(1300)
            if room == 8: await pg.evaluate("()=>{const s=G.scene.getScene('g');s.openGates('H')}"); await pg.wait_for_timeout(400)
            r = await pg.evaluate(TO_STAR); await pg.wait_for_timeout(3000)
        await pg.wait_for_timeout(5500)
        ev = await pg.evaluate("()=>__ev"); print("\n".join(ev)); print("ERR", errs)
        await b.close()
asyncio.run(main())
