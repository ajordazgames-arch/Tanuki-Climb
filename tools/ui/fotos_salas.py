# Foto de cada sala (desde su punto de llegada) para revisar la composición. Uso: fotos_salas.py SALIDA desde hasta
import os, sys, asyncio
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
from playwright.async_api import async_playwright
from PIL import Image, ImageDraw
OUT = sys.argv[1]; A = int(sys.argv[2]); B = int(sys.argv[3]); os.makedirs(OUT, exist_ok=True)
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=["--use-gl=swiftshader","--enable-webgl","--ignore-gpu-blocklist"])
        pg = await b.new_page(viewport={"width":540,"height":960})
        await pg.goto("file://"+ROOT+"/build/test.html"); await pg.evaluate("()=>localStorage.clear()"); await pg.reload(); await pg.wait_for_timeout(1000)
        files = []
        for ai in range(A, B):
            info = await pg.evaluate("""(ai)=>{const s=G.scene.getScene('g');const a=s.areas[ai];if(!a)return null;
              const l=s.landings.filter(l=>l.area===ai).sort((x,y)=>y.y-x.y)[0]||(ai===0?s.spawn:null)||(s.exits.find(e=>e.area===ai)&&{x:s.exits.find(e=>e.area===ai).x+50,y:s.exits.find(e=>e.area===ai).y-29})||(s.chaseStart&&a.kind==='chase'&&{x:s.chaseStart.x+50,y:s.chaseStart.y-29});
              s.teleport(l.x,l.y,ai,false);s.stopChase();
              // en salas altas, la cámara a la mitad para ver más
              return {name:a.name, kind:a.kind, h:a.y1-a.y0}}""", ai)
            if not info: break
            await pg.wait_for_timeout(900)
            # si es alta, dos fotos (abajo y arriba)
            f = f"{OUT}/{ai:02d}.png"; await pg.screenshot(path=f); shots=[f]
            if info["h"] > 900:
                await pg.evaluate("(ai)=>{const s=G.scene.getScene('g');const a=s.areas[ai];s.players[0].s.body.reset(270,a.y0+120);s.players[0].s.body.setAllowGravity(false)}", ai)
                await pg.wait_for_timeout(1200); f2=f"{OUT}/{ai:02d}b.png"; await pg.screenshot(path=f2); shots.insert(0,f2)
                await pg.evaluate("()=>{G.scene.getScene('g').players[0].s.body.setAllowGravity(true)}")
            files.append((ai, info["name"], shots))
        await b.close()
    TW = 216; tiles = []
    for ai, name, shots in files:
        ims = [Image.open(x).resize((TW, 384)) for x in shots]
        t = Image.new("RGB", (TW * len(ims), 400), (30, 30, 36))
        for k, im in enumerate(ims): t.paste(im, (k * TW, 16))
        ImageDraw.Draw(t).text((3, 2), f"{ai+1} {name}", fill=(255, 255, 255)); tiles.append(t)
    W = 1800; rows=[]; cur=[]
    for t in tiles:
        if sum(x.width + 6 for x in cur) + t.width > W: rows.append(cur); cur=[]
        cur.append(t)
    rows.append(cur)
    sheet = Image.new("RGB", (W, 406 * len(rows)), (20, 20, 24))
    for r, row in enumerate(rows):
        x = 0
        for t in row: sheet.paste(t, (x, r * 406)); x += t.width + 6
    sheet.save(f"{OUT}/hoja.png"); print(f"{OUT}/hoja.png", len(files))
asyncio.run(main())
