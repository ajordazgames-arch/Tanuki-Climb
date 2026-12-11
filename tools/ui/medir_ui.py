# Mide la UI con el código real en todas las pantallas: captura + bounds de cada objeto de HUD (px de pantalla).
import os, sys, json, asyncio
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
from playwright.async_api import async_playwright
SCREENS = [("movil",390,844,1),("movil_corto",360,640,1),("tablet_v",768,1024,1),("tablet_h",1024,768,1),("movil_h",844,390,1),
           ("poki_desktop",960,540,0),("desktop_720",1280,720,0),("desktop_768",1366,768,0),("desktop_1080",1920,1080,0),("ultrawide",2560,1080,0),("desktop_4_3",1280,960,0)]
OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp/ui"
ROOM = int(sys.argv[2]) if len(sys.argv) > 2 else 2
os.makedirs(OUT, exist_ok=True)
UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
MEASURE = """()=>{const s=G.scene.getScene('g');const cv=G.canvas.getBoundingClientRect();const sx=cv.width/G.scale.width, sy=cv.height/G.scale.height;
 const cam=s.cameras.main;const box=(o,name,world)=>{if(!o||!o.visible)return null;const b=o.getBounds();if(world){b.x-=cam.scrollX;b.y-=cam.scrollY;}return {name,x:Math.round(cv.left+b.x*sx),y:Math.round(cv.top+b.y*sy),w:Math.round(b.width*sx),h:Math.round(b.height*sy)}};
 const out=[];
 s.hearts[0].forEach((h,i)=>out.push(box(h,'heart'+i)));
 out.push(box(s.coinIcon,'coinIcon'),box(s.coinText,'coinText'),box(s.restartBtn,'restart'),box(s.editBtn,'edit'),box(s.sliderTrack,'sliderTrack'),box(s.sliderKnob,'sliderKnob'),box(s.barChest,'barChest'));
 if(s.hint)out.push(box(s.hint.box,'hint'));
 const p=s.players[0];out.push(box(p.v,'player',true));
 if(s.barN>1){const y=s.barY();out.push({name:'bar',x:Math.round(cv.left+(s.worldBarX(0)-10)*sx),y:Math.round(cv.top+(y-12)*sy),w:Math.round((s.worldBarX(s.barN)+28-s.worldBarX(0)+10)*sx),h:Math.round(24*sy)});}
 const a=s.areas[s.areaIdx];if(s.roomFits())out.push({name:'room',x:Math.round(cv.left+(-cam.scrollX)*sx),y:Math.round(cv.top+(a.y0-cam.scrollY)*sy),w:Math.round(540*sx),h:Math.round((a.y1-a.y0)*sy)});
 return {canvas:{x:cv.left|0,y:cv.top|0,w:cv.width|0,h:cv.height|0},game:{w:G.scale.width,h:G.scale.height},touch:s.isTouch,items:out.filter(Boolean)}}"""
async def main():
    res = {}
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=["--use-gl=swiftshader","--enable-webgl","--ignore-gpu-blocklist"])
        for name,w,h,touch in SCREENS:
            kw = dict(viewport={"width":w,"height":h})
            if touch: kw.update(has_touch=True, is_mobile=True, user_agent=UA)
            ctx = await b.new_context(**kw); pg = await ctx.new_page(); errs=[]
            pg.on("pageerror", lambda e: errs.append(str(e)))
            await pg.goto("file://"+ROOT+"/build/test.html"); await pg.evaluate("()=>localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(1200)
            await pg.evaluate("(n)=>{const s=G.scene.getScene('g');const ai=s.rooms[n-1];const l=s.landings.filter(l=>l.area===ai).sort((a,b)=>b.y-a.y)[0]||s.spawn;s.teleport(l.x,l.y,ai,false);s.coinCount=128;s.coinText.setText('128');s.players[0].hp=3}", ROOM)
            await pg.wait_for_timeout(1500)
            m = await pg.evaluate(MEASURE); m["errs"]=errs; res[name]=m
            await pg.screenshot(path=f"{OUT}/{name}.png")
            await ctx.close()
        await b.close()
    json.dump(res, open(f"{OUT}/medidas.json","w"), indent=1)
asyncio.run(main())
