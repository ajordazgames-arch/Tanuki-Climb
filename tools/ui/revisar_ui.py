# Revisa las reglas y arma una hoja con todas las pantallas.
import sys, json
from PIL import Image, ImageDraw
OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp/ui"
M = json.load(open(f"{OUT}/medidas.json"))
fails = []
for name, m in M.items():
    W0, H0 = [int(x) for x in {"movil":(390,844),"movil_corto":(360,640),"tablet_v":(768,1024),"tablet_h":(1024,768),"movil_h":(844,390),"poki_desktop":(960,540),"desktop_720":(1280,720),"desktop_768":(1366,768),"desktop_1080":(1920,1080),"ultrawide":(2560,1080),"desktop_4_3":(1280,960)}[name]]
    land = W0 > H0
    it = {i["name"]: i for i in m["items"]}
    hud = [i for i in m["items"] if i["name"] not in ("player", "hint", "room")]
    room = it_room = next((i for i in m["items"] if i["name"] == "room"), None)
    if room:  # solo se mide la sala cuando cabe entera (en las altas la cámara recorre y es normal que el HUD pase por encima)
        for i in m["items"]:
            if i["name"] in ("player", "room", "hint", "sliderTrack", "sliderKnob"): continue
            if i["x"] < room["x"] + room["w"] and room["x"] < i["x"] + i["w"] and i["y"] < room["y"] + room["h"] and room["y"] < i["y"] + i["h"]: fails.append(f"{name}: {i['name']} encima de la sala")
    for i in m["items"]:
        if i["name"] == "room": continue
        if i["x"] < -1 or i["y"] < -1 or i["x"] + i["w"] > W0 + 1 or i["y"] + i["h"] > H0 + 1: fails.append(f"{name}: {i['name']} se sale de la pantalla")
    for a in range(len(hud)):
        for c in range(a + 1, len(hud)):
            A, B = hud[a], hud[c]
            if {A['name'], B['name']} in ({'sliderTrack','sliderKnob'}, {'coinIcon','coinText'}, {'bar','barChest'}): continue
            if A["x"] < B["x"] + B["w"] - 2 and B["x"] < A["x"] + A["w"] - 2 and A["y"] < B["y"] + B["h"] - 2 and B["y"] < A["y"] + A["h"] - 2: fails.append(f"{name}: {A['name']} encima de {B['name']}")
    if m["touch"] and "sliderKnob" in it:
        k = it["sliderKnob"]
        if min(k["w"], k["h"]) < 44: fails.append(f"{name}: perilla del slider {min(k['w'],k['h'])} px < 44")
    if land and "restart" in it and it["restart"]["h"] < 0.06 * H0: fails.append(f"{name}: botón reiniciar {it['restart']['h']} px < 6% del alto")
    if "player" in it:
        p = it["player"]
        for i in hud:
            if i["x"] < p["x"] + p["w"] and p["x"] < i["x"] + i["w"] and i["y"] < p["y"] + p["h"] and p["y"] < i["y"] + i["h"]: fails.append(f"{name}: {i['name']} tapa al personaje")
        if land and p["h"] < 0.06 * H0: fails.append(f"{name}: personaje {p['h']} px ({p['h']/H0:.0%} del alto)")
    if m["errs"]: fails.append(f"{name}: errores {m['errs'][:2]}")
# hoja
ims = [(n, Image.open(f"{OUT}/{n}.png")) for n in M]
TH = 360; tiles = []
for n, im in ims:
    sc = TH / im.height; t = im.resize((max(1, int(im.width * sc)), TH)); d = ImageDraw.Draw(t)
    for i in M[n]["items"]:
        col = (255, 60, 60) if i["name"] != "player" else (60, 200, 255)
        d.rectangle([i["x"]*sc, i["y"]*sc, (i["x"]+i["w"])*sc, (i["y"]+i["h"])*sc], outline=col, width=1)
    d.rectangle([0, 0, len(n)*7+6, 14], fill=(0, 0, 0)); d.text((3, 1), n, fill=(255, 255, 255)); tiles.append(t)
rows, cur, wmax = [], [], 2200
for t in tiles:
    if sum(x.width + 8 for x in cur) + t.width > wmax: rows.append(cur); cur = []
    cur.append(t)
rows.append(cur)
sheet = Image.new("RGB", (wmax, len(rows) * (TH + 8)), (40, 40, 48))
for r, row in enumerate(rows):
    x = 0
    for t in row: sheet.paste(t, (x, r * (TH + 8))); x += t.width + 8
sheet.save(f"{OUT}/hoja.png")
print("\n".join(fails) if fails else "sin fallos")
