import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
import asyncio
from playwright.async_api import async_playwright
JS="""async (n)=>{for(let k=0;k<n;k++){const s=G.scene.getScene('g');
 const st=s.stars.find(t=>t.area===0); st.hidden=false; st.img.setVisible(true); st.dome.setVisible(true);
 s.players[0].s.body.reset(st.x,st.y+21);
 const log=[]; let armed=false;
 const f=()=>{const p=s.players[0],b=p.s.body; if(s.riding){armed=true;return;} if(armed&&log.length<6){
   const under=s.plats.getChildren().filter(z=>z.body&&b.right>z.body.left&&b.left<z.body.right&&z.body.top<=b.bottom+60&&z.body.bottom>=b.top).map(z=>({k:z.kind,en:z.body.enable,top:z.body.top|0,bot:z.body.bottom|0,l:z.body.left,r:z.body.right, type:z.body.physicsType}));
   log.push({y:b.y|0,bot:b.bottom|0,vy:b.velocity.y|0,dy:b._dy, prevY:b.prev.y|0, under, paused:s.physics.world.isPaused});}};
 s.events.on('postupdate',f);
 await new Promise(r=>setTimeout(r,3500)); s.events.off('postupdate',f);
 if(s.players[0].s.y>8500) return log;
 s.scene.restart({}); await new Promise(r=>setTimeout(r,700)); }
 return 'nofail';}"""
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=["--use-gl=swiftshader","--enable-webgl","--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width":540,"height":960})
        await pg.goto("file://"+ROOT+"/build/test.html"); await pg.wait_for_timeout(1000)
        r = await pg.evaluate(JS, 15)
        if isinstance(r,str): print(r)
        else:
            for x in r: print(x)
        await b.close()
asyncio.run(main())
