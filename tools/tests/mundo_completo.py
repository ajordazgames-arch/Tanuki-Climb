import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
import asyncio
from playwright.async_api import async_playwright
ST="""()=>{const s=G.scene.getScene('g');const p=s.players[0];return {x:p.s.x|0,y:p.s.y|0,area:s.areaIdx,riding:!!s.riding,won:s.won,coins:s.coinCount,hp:p.hp,hidden:s.stars.filter(t=>t.area===s.areaIdx).map(t=>t.hidden)}}"""
TO_STAR="""()=>{const s=G.scene.getScene('g');const st=s.stars.find(t=>!t.taken&&!t.hidden&&t.area===s.areaIdx);if(!st)return 'nostar';s.players[0].s.body.reset(st.x,st.y+20);return 'ok'}"""
KILL="""()=>{const s=G.scene.getScene('g');const es=s.enemies.getChildren().filter(e=>e.area===s.areaIdx);es.forEach(e=>{if(e.kind==='boss')e.active2=true;for(let i=0;i<40&&e.active;i++)s.hurt(e,1)});return es.length}"""
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=["--use-gl=swiftshader","--enable-webgl","--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width":540,"height":960})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)+' '+(e.stack or '')[:400]))
        await pg.goto("file://"+ROOT+"/build/test.html"); await pg.evaluate("()=>localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(1000)
        print("start", await pg.evaluate(ST)); await pg.screenshot(path="/tmp/w_r1.png")
        await pg.wait_for_timeout(4000); print("after shoot", await pg.evaluate(ST))
        await pg.keyboard.down("ArrowRight"); await pg.wait_for_timeout(2700); await pg.keyboard.up("ArrowRight")
        await pg.wait_for_timeout(500); await pg.screenshot(path="/tmp/w_ride1.png")
        await pg.wait_for_timeout(1500); print("room2", await pg.evaluate(ST)); await pg.screenshot(path="/tmp/w_r2.png")
        for room in range(2, 10):
            st = await pg.evaluate(ST)
            if room == 3: await pg.screenshot(path="/tmp/w_r3.png")
            if room == 5: await pg.screenshot(path="/tmp/w_r5.png")
            if room == 8:
                await pg.screenshot(path="/tmp/w_r7.png")
                # golpear el interruptor de verdad: debajo y saltar
                await pg.evaluate("()=>{const s=G.scene.getScene('g');const sw=s.plats.getChildren().find(o=>o.kind==='switch');s.players[0].s.body.reset(sw.x,sw.y+130)}")
                await pg.wait_for_timeout(500); await pg.keyboard.down("ArrowUp"); await pg.wait_for_timeout(250); await pg.keyboard.up("ArrowUp"); await pg.wait_for_timeout(900)
                print("  gate open?", await pg.evaluate("()=>{const s=G.scene.getScene('g');return s.gates.H.map(g=>g.body.enable)}"))
            if room == 9:
                await pg.wait_for_timeout(2500); await pg.screenshot(path="/tmp/w_r8.png")
                print("  boss", await pg.evaluate("()=>{const b=G.scene.getScene('g').boss;return b&&[b.active2,b.state,b.hp]}"))
            if room in (3, 6, 9): print("  killed", await pg.evaluate(KILL)); await pg.wait_for_timeout(1200)
            print(room, await pg.evaluate(ST), await pg.evaluate(TO_STAR))
            await pg.wait_for_timeout(700)
            if room == 4: await pg.screenshot(path="/tmp/w_ride4.png")
            await pg.wait_for_timeout(2200)
        await pg.wait_for_timeout(1000); await pg.screenshot(path="/tmp/w_win1.png"); print("win", await pg.evaluate(ST))
        await pg.wait_for_timeout(1300); await pg.screenshot(path="/tmp/w_win2.png")
        await pg.wait_for_timeout(2600); print("restart", await pg.evaluate(ST))
        await pg.mouse.click(270,46); await pg.wait_for_timeout(500)
        print("editor valid", await pg.evaluate("()=>{const e=G.scene.getScene('ed');return [e.okDot.fillColor.toString(16), e.badRows]}"))
        await pg.screenshot(path="/tmp/w_ed.png")
        print("ERR", errs[:5])
        await b.close()
asyncio.run(main())
