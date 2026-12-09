import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
import asyncio
from playwright.async_api import async_playwright
JS="""async ([h,vy])=>{const s=G.scene.getScene('g');const p=s.players[0];p.inv=1e9;let thr=0,tot=0,out=[];
 for(const ow of s.oneways){ for(const fx of [-0.4,0,0.4]){ const x=ow.x+fx*(ow.displayWidth-40);
   const y0=ow.body.top-28-h; if(s.blockAt(x,y0-30)||s.blockAt(x,y0+20)) continue;
   p.s.body.reset(x, y0); p.s.body.setVelocity(0, vy); p.lastBottom=null;
   await new Promise(r=>setTimeout(r,500));
   tot++; if(p.s.body.bottom>ow.body.top+3){thr++; out.push([Math.round(x),Math.round(ow.body.top),Math.round(p.s.body.bottom)]);}
 }} return [thr,tot,out];}"""
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=["--use-gl=swiftshader","--enable-webgl","--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width":540,"height":960})
        await pg.goto("file://"+ROOT+"/build/test.html"); await pg.wait_for_timeout(1000)
        print("normal", await pg.evaluate(JS, [40, 1100]))
        cdp = await pg.context.new_cdp_session(pg); await cdp.send("Emulation.setCPUThrottlingRate", {"rate": 6})
        await pg.wait_for_timeout(500); print("fps", await pg.evaluate("()=>G.loop.actualFps|0"))
        print("throttled", await pg.evaluate(JS, [40, 1100]))
        await b.close()
asyncio.run(main())
