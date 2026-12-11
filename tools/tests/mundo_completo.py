# Recorre el juego completo: las 3 zonas sala por sala (con la tostadora de verdad), entra a cada puerta de reto
# (vence a todos, toma el premio, vuelve), cruza la puerta final, sube la persecución de la licuadora y gana.
# Revisa los eventos de Poki (niveles seguidos y zonas) y que no haya errores. Al final: editor en verde.
import os, sys, asyncio, json
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
from playwright.async_api import async_playwright
VIEW = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (540, 960)
ST = """()=>{const s=G.scene.getScene('g');const p=s.players[0];const a=s.areas[s.areaIdx];return {area:s.areaIdx,kind:a.kind,name:a.name,zone:a.zone,pos:s.rooms.indexOf(s.areaIdx),riding:!!s.riding,won:s.won,coins:s.coinCount,hp:p.hp,dead:p.dead,y:p.s.y|0}}"""
STEP = """()=>{const s=G.scene.getScene('g');if(s.riding||s.won||s.transit)return 'wait';const p=s.players[0];if(p.dead)return 'dead';
 const ai=s.areaIdx, a=s.areas[ai];
 const st=s.stars.find(t=>!t.taken&&t.area===ai);
 const es=s.enemies.getChildren().filter(e=>e.active&&e.area===ai);
 if(a.kind==='challenge'){ es.forEach(e=>{for(let i=0;i<40&&e.active;i++)s.hurt(e,1)});
   const rw=s.rewards.find(r=>r.area===ai); if(rw&&!rw.taken){ if(!rw.open) return 'cage'; p.s.body.reset(rw.gem.x,rw.gem.y); return 'gem'; }
   // monedas del bonus: las recoge todas
   s.coins.filter(c=>c.alive&&c.y>a.y0&&c.y<a.y1).forEach(c=>s.collect(c,s.time.now));
   const ex=s.exits.find(e=>e.area===ai); ex.t=9999; p.s.body.reset(ex.x, ex.y-30); return 'exit'; }
 const door=s.doors.find(d=>d.area===ai&&!d.used);
 if(door){ door.used=true; door.t=9999; p.s.body.reset(door.x, door.y-30); return 'door'; }
 if(st&&st.hidden){ es.forEach(e=>{if(e.kind==='boss')e.active2=true;for(let i=0;i<60&&e.active;i++)s.hurt(e,1)}); return 'kill'; }
 if(st&&!st.popping&&st.shownAt!==undefined||st&&!st.hidden&&!st.popping){ s.crates.filter(c=>c.body.enable).forEach(c=>{s.hitCrate(c);s.hitCrate(c)}); p.s.body.reset(st.x,st.y+20); return 'star'; }
 if(s.finalDoor&&s.finalDoor.area===ai){ s.finalDoor.t=9999; p.s.body.reset(s.finalDoor.x, s.finalDoor.y-30); return 'final'; }
 return 'nada'}"""
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=["--use-gl=swiftshader","--enable-webgl","--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width":VIEW[0],"height":VIEW[1]})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)+' '+(e.stack or '')[:300]))
        await pg.add_init_script("""window.__ev=[];window.PokiSDK={init:()=>Promise.resolve(),gameLoadingFinished(){__ev.push('loaded')},gameplayStart(){__ev.push('start')},gameplayStop(){__ev.push('stop')},measure(c,w,a){__ev.push(c+'/'+w+'/'+a)}};""")
        await pg.goto("file://"+ROOT+"/build/test.html"); await pg.evaluate("()=>localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(1200)
        await pg.keyboard.press("ArrowLeft")
        last=None; steps=0; visited=[]; shots=0
        while steps < 900:
            st = await pg.evaluate(ST)
            if st["won"]: break
            key=(st["area"])
            if key!=last:
                visited.append(f'{st["kind"][0]}{st["pos"]+1 if st["pos"]>=0 else ""}:{st["name"]}')
                last=key
                if st["kind"]=="room" and st["pos"] in (0, 12, 21, 27, 33) or st["kind"] in ("chase",):
                    await pg.wait_for_timeout(700); await pg.screenshot(path=f"/tmp/mc_{shots:02d}.png"); shots+=1
            r = await pg.evaluate(STEP)
            await pg.wait_for_timeout(350 if r in ('wait','cage') else 600)
            steps+=1
        st = await pg.evaluate(ST); print("final", st, "pasos", steps)
        print(" -> ".join(visited))
        await pg.wait_for_timeout(1500); await pg.screenshot(path="/tmp/mc_win.png")
        ev = await pg.evaluate("()=>__ev")
        lv=[e for e in ev if e.startswith('level/')]; wd=[e for e in ev if e.startswith('world/')]
        starts=[int(e.split('/')[1]) for e in lv if e.endswith('start')]; comps=[int(e.split('/')[1]) for e in lv if e.endswith('complete')]
        print("niveles start", starts[0], "..", starts[-1], "seguidos:", starts==list(range(1,len(starts)+1)), "| complete", len(comps), "seguidos:", comps==list(range(1,len(comps)+1)))
        print("zonas", wd)
        await pg.wait_for_timeout(4000); print("reinicio", await pg.evaluate(ST))
        await pg.evaluate("()=>G.scene.getScene('g').scene.start('ed',{})"); await pg.wait_for_timeout(600)
        print("editor valid", await pg.evaluate("()=>{const e=G.scene.getScene('ed');return [e.okDot.fillColor.toString(16), e.badRows]}"))
        print("ERR", errs[:5])
        await b.close()
asyncio.run(main())
