# Kitchen Climb (antes Tanuki Climb) — notas para seguir el proyecto

Juego de plataformas vertical en formato portrait para **Poki**, hecho en **Phaser 3.80.1** (código a mano, sin Construct). Lo diseña Anibal; Claude programa. Prototipo empezado en diciembre de 2026.

**Concepto actual (10 dic 2026):** una **banana** sube por una **cocina gigante** peleando contra **ratones**. Cada sala es una pared de azulejos; la pared sólida son los gabinetes; entre salas hay una encimera. Una **tostadora voladora** con alitas te lleva de una sala a la siguiente (vas metido en la ranura). Al final del mundo hay un **frasco de galletas** (antes: tanuki en un bambú, UFO y cofre; el código todavía usa esos nombres internos: `ufo`, `dome`, `chest`, `kasa`, `stars`).

---

## Dónde vive cada cosa

- **Link de prueba (artifact de claude.ai):** https://claude.ai/artifact/JhWBKjp7gFYbpcvQgAoonn
  - slug: `8f5316ef-7545-41f7-82b9-8c40acdea037`
  - Se publica `build/index.html` con la herramienta de artifacts (`publish_files`, `as: index.html`, con `base_version` = versión viva; leerla con `get_artifact`).
  - Capacidades declaradas: `db` con regla `{path:"levels", read:"view", write:"admin"}` y `user`. No hace falta volver a declararlas.
- **Nivel publicado (lo que Anibal edita en el editor):** documento `levels/zonas` en la base de datos del artifact (`db_get` / `db_write` con el slug de arriba). Existe desde el 11 dic (versión 11: su edición de la sala 1 sin monedas + sala del jefe 2 nueva). Si no existiera, el juego usa el nivel de `src/map.js`. Para escribirlo desde un archivo: `db_write_files` con `ifVersion`. (`levels/world1` es el mundo viejo de 9 salas, queda de respaldo; localStorage pasó a `tanuki_level_v4`.)
  - **Esta es la fuente de verdad del nivel.** Anibal mueve cosas con el editor del juego y se guardan ahí.
  - `level/world1.json` en este repo es una copia. Antes de armar el zip de Poki, leer el documento de la nube y actualizar este archivo (y `src/map.js` si se quiere que el nivel por defecto coincida).
  - Si se cambia la estructura del mundo (agregar/quitar salas, mover inicios), hay que aplicar el cambio **sobre el nivel de la nube** (leer versión, modificar, `db_write` con `ifVersion`) sin pisar lo que él haya editado. Comparar sala por sala antes de escribir.
- **Repo:** este. `node_modules/` y `build/` no se suben.

## Estructura

```
src/head.html        cabecera del HTML del link de prueba (Phaser desde cdnjs)
src/map.js           salas de las 3 zonas (ASCII), salas de reto, persecución + assembleLevel()
src/game.js          todo el juego: escena Game, escena Editor, Sfx, Poki, nube
level/world1.json    copia del nivel publicado (se usa en el build de Poki)
tools/build.sh       arma build/index.html (para publicar) y build/test.html (para pruebas)
tools/build_poki.sh  arma build/poki/ y build/tanuki-climb-poki.zip
tools/tests/         pruebas con Playwright (headless, swiftshader) + validar_salas.js
tools/ui/            medir_ui.py + revisar_ui.py (UI en 11 pantallas, hoja + fallos), fotos_salas.py (foto de cada sala)
```

Preparar: `npm install` (instala phaser 3.80.1 en node_modules, lo usan las pruebas y el build de Poki), `pip install playwright` y `playwright install chromium`.

## Cómo trabajar

1. Editar `src/game.js` / `src/map.js`.
2. `bash tools/build.sh` (revisa sintaxis).
3. Probar solo lo que el cambio necesita (Anibal no quiere que se re-pruebe todo cada vez, pero sí que nada se rompa):
   - `node tools/tests/validar_salas.js` — cada sala, reto y la persecución se pueden completar y no hay monedas inalcanzables (BFS con el tamaño del personaje).
   - `python3 tools/tests/mundo_completo.py` — juego completo: 35 salas con la tostadora, las 4 puertas de reto, puerta final, persecución, gana; revisa eventos de Poki y editor en verde.
   - `python3 tools/ui/medir_ui.py /tmp/ui N && python3 tools/ui/revisar_ui.py /tmp/ui` — UI en todas las pantallas en la sala N (mirar `hoja.png`).
   - `python3 tools/tests/oneway.py` — plataformas atravesables (0 caídas a través, CPU normal y lenta).
   - `python3 tools/tests/llegada_sin_caer.py` — 15 llegadas seguidas sin atravesar el piso.
   - `python3 tools/tests/tutorial.py`, `dedo_ufo.py`, `slider_tactil.py`, `poki_eventos.py` (este usa `build/poki_test`, correr antes `build_poki.sh`).
4. Publicar `build/index.html` en el artifact. Mandar el zip de Poki **solo cuando él lo pida**.

## Build de Poki (`tools/build_poki.sh`)

- `index.html` + `phaser.min.js` local + `level.js` (`window.TANUKI_LEVEL`, el nivel horneado) + `game.js`. Solo el SDK de Poki se carga de su CDN.
- Si existe `window.TANUKI_LEVEL` el juego entra en modo Poki (`POKI_BUILD`): sin botón de editor, sin teclas de prueba 1–9/C, sin nube, el botón de reiniciar queda centrado.
- **Sin anuncios** (ni commercialBreak ni rewardedBreak), por decisión de Anibal.
- Eventos: `init` → `gameLoadingFinished` → `gameplayStart` en la **primera tecla o toque** (regla de Anibal: nunca al cargar) → `gameplayStop` al montarse en la tostadora y `gameplayStart` al aterrizar en la siguiente sala (durante el viaje las teclas no lo reactivan) → `gameplayStop` al completar el mundo.
- Progreso: `measure('level', n, 'start')` al entrar a la sala n (n seguido entre zonas, 1–36; las salas de reto no cuentan y volver de una no repite el evento) y `'complete'` al subir a la tostadora (la sala 35 al cruzar la puerta final, la 36 = persecución al ganar). `measure('world', z, 'start'|'complete')` por zona (1–3). Todas las llamadas van en orden detrás de `init` (objeto `Poki` en game.js).

## Diseño (decisiones de Anibal — respetarlas)

- **Movimiento:** (11 dic) salto básico de ~180 px de alto con gravedad 2400 (`GRAV` 2000→2400, `JUMP_V` 930→919; antes ~220 px) y velocidad al 70 % (`RUN` 330→231). Salto fluido tipo Kirby, saltos en el aire **sin límite** (inflado/aleteo). El flote ayuda a navegar pero no es el gancho; al soltar el salto cae rápido. El terreno es lo que impide cruzar volando.
- **Ritmo:** moverse por plataformas, saltar, disparar, avanzar. Fantasía de poder, pequeñas victorias. Nada difícil.
- **Disparo automático** solo cuando el tanuki está quieto en el suelo y cerca de enemigos; el enemigo debe verse ~0,9 s en pantalla antes de recibir disparos (`SEE_DELAY`). Bolitas grandes de colores que rebotan y se esparcen y se desvanecen. Cada disparo sacude un poco la cámara.
- **Monedas** grandes (casi del tamaño del tanuki), muchas; las que salen de enemigos caen y rebotan.
- **5 corazones**; al morir revive rápido cerca.
- **Estructura (referencia Stickman Maze Run de Poki):** salas cortas, **un solo reto por sala**, una mecánica a la vez; la dificultad se mezcla desde la 3.ª–4.ª. El final de sala nunca detiene el juego (el tanuki sigue animado). Barra de puntos arriba hacia el cofre; al terminar cada sala, barra grande con porcentaje.
- **3 zonas, cada una con su jefe (11 dic, tras el Player Fit Test: el juego entero duraba 2 min y el test pide 3):** regla de Anibal estilo Kirby: cada 3 salas entra **un** elemento nuevo (se presenta seguro, se desarrolla, luego un giro) y después se mezcla; las zonas se alargan poco a poco; momentos que cambian la dinámica (puertas de reto).
  - **Zona 1 (9 salas, tutorial):** 1 disparo · 2 salto · 3 enemigos · 4 pozo · 5 atravesables · 6 repisas (2, antes 3: duraba el triple y se iba el 22 %) · 7 rompibles · 8 interruptor · 9 jefe rata del cereal. Sala 1: el enemigo empieza dentro del alcance y se le dispara a los 0,3 s (`FIRST_SEE`); la tostadora sale pegada a la pared derecha.
  - **Zona 2, la alacena (12):** bandejas móviles (`M`) · ratón con globo (`f`) · gelatina (`J`, rebota muy alto) · 2 de mezcla · jefe **rata en patineta** (pedido de Anibal: distinto al de la zona 1, en el piso y no volando): frena ~1,8 s (ventana para pegarle), avisa titilando, patina de pared a pared 2 pasadas y derrapa; desde la mitad de la vida va más rápido, da 3 pasadas y hace un ollie cuando pasa bajo alguien parado en las tablas de los lados (las de arriba son seguras). 60 de vida (al nivel del piso recibe disparos seguido). Sala con tablas a dos alturas.
  - **Zona 3, la estufa (14 + persecución):** ratón saltarín (`h`) · cajas a disparos (`X`, sueltan monedas) · tenedores (`^`/`v`) · mezclas · gran subida · puerta final (`F`) → **licuadora** que sube desde abajo (jefe de la zona 3, nivel 36).
  - **Puertas de reto (`D`→sala, `E` salida):** z2 s5 arena (ratones y globos, premio enjaulado), z2 s10 sala de monedas con gelatinas, z3 s3 arena de saltarines, z3 s11 cajas llenas de monedas.
  - Barra de arriba por zona (puntos de las salas de la zona y el frasco); al cerrar la zona la barra grande llega a 100 % y el frasco se abre y suelta monedas, sin detener el juego. El final (frasco grande) es al ganar la persecución.
- **UFO:** reemplazó a la estrella. Chibi. Te recoge solo si estás justo debajo y sin nada sólido en medio (la reja cerrada lo bloquea). Anibal duda de que salga en todas las salas (pierde impacto); está a prueba. Alternativa propuesta: salidas cortas entre salas y UFO cada 3–4.
- **Inicio** de cada sala lejos de la pared (columna 2 de la sala).
- **Tutorial sin textos** (regla general de sus juegos: nada de instrucciones escritas). Panel en el espacio vacío arriba o abajo de la sala, nunca dentro:
  - Computadora: teclas con disposición de teclado (↑ arriba, ← → abajo | W, A, D). Móvil: el slider y un dedo tocando.
  - Sala 1: todo en blanco mientras vive el enemigo; al vencerlo se pone amarilla **solo** la flecha hacia el UFO (→ y D). Un dedo apunta al UFO desde arriba con saltitos rítmicos.
  - Sala 2: tecla de salto amarilla; tras el primer salto, se presiona rápido (salto múltiple).
- **Controles móvil:** slider abajo a la izquierda (x 150, y 820) para izquierda/derecha; tocar en cualquier otra parte salta (mantener = mantener salto). La franja de arriba (y < 100) no cuenta. La perilla mide al menos 44 px reales (en teléfonos chicos crece).
- **Vista (11 dic):** en vertical, la columna de 540×960 como siempre. En horizontal (desktop de Poki, tablet, teléfono acostado) el juego llena la pantalla: se ven 720 de alto de diseño y a los lados siguen los gabinetes (`VIEW`, `viewFor`, `applyView`, `layoutUI`). HUD en las esquinas: corazones arriba a la izquierda; monedas y botones arriba a la derecha (botones ×1,25); la barra de progreso en esa misma fila, centrada en el hueco entre corazones y monedas (nunca toca la sala). Slider con perilla de al menos 44 px reales.
- **Cámara:** las salas que caben se centran en la franja libre (debajo del HUD y, en táctil, encima del slider si este tapa la columna: `roomBand`); antes, en el celular vertical, en las salas de ~22 filas la banana aparecía detrás del slider. `revisar_ui.py` revisa que nada del HUD toque una sala que cabe entera. El editor siempre en vertical. Antes, en desktop el juego era una franja de ~300 px.
- **Terreno por partes:** se dibuja en bloques de 32 filas solo cerca de la cámara (`updateTerrain`/`drawChunk`); el nivel completo (≈1350 filas) no cabe entero en la GPU.
- **Multijugador** solo en desktop, mismo teclado (P2 con WASD).
- **Paletas por zona (11 dic, pedido de Anibal):** zona 1 menta, zona 2 azul, zona 3 roja (`PALS`; las salas de reto toman la de la zona de su puerta; el color cambia en la encimera entre la última sala de una zona y la primera de la siguiente). Valores de azul y roja sacados de su imagen de las tres paletas. Las encimeras entre salas van a profundidad 1, encima de los gabinetes (antes quedaban tapadas).
- **Arte:** hecho con código, colores planos estilo Poki. **Paleta "menta"** (la base; azul y roja son variantes): gabinetes menta con puertas y pomos (textura `cabTile` repetida con un TileSprite — no dibujarla con Graphics por todo el nivel, bajaba los FPS y el disparo dejaba de funcionar en las pruebas), sala de azulejos menta claro de 60 px, encimera crema entre salas, repisas sueltas con tope de encimera.
- **Personajes y objetos:** banana amarilla en media luna con patitas (jugador 2: banana verde); al inflarse se pone redonda y se le abre la cáscara arriba. **Sin gorro por defecto** para que se vea el tallo; el gorro de chef (`hat_chef`, `hat_chef2`) queda para la tienda. Ratón gris (caminante), rata gorda de frente metida en un bowl de cereal con cuchara (mini-jefe; el bowl explica que flote), plataformas que se rompen = galletas, atravesables = tablas de madera, cofre = frasco de galletas.
- Arte provisional hecho con código (a definir con Anibal): ratón con globo, ratón saltarín (café), gelatina rosada, bandejas azules, rata en patineta (gorra roja al revés, tabla naranja), licuadora (vaso con jugo rosado y aspas), tenedores (siguen siendo los pinchos rojos), cajas.
- Este juego **no** lleva el "detalle raro" de sus otros juegos. Música: pendiente.

## Arquitectura de game.js (resumen)

- Mapa en grilla de `T = 30` px, 18 columnas (paredes en 0 y 17). Áreas `{kind:'room', r0, r1, next}`; `this.rooms` es la cadena de salas en orden.
- Leyenda del mapa: `#` roca, `=` atravesable, `b` rompible, `S` interruptor, `H` reja del interruptor, `G` reja del jefe, `^`/`v` pinchos, `o` moneda, `w` caminante, `f` volador, `K` jefe, `MMMM` plataforma móvil, `D`/`E`/`R` puerta de reto/salida/premio, `P` inicio, `*` UFO, `+` UFO oculto (aparece al vencer a los enemigos de la sala), `W` punto de llegada, `F` puerta final, `X` caja, `Q`/`C` persecución.
- Física Arcade con `fixedStep:false` y `fps.min 30`. Atravesables con cuerpos de 48 px que solo chocan por arriba + red de seguridad por barrido.
- Jugador: sprite físico invisible (cuerpo 34×44, offset 13,14) + imagen visual con squash/stretch + pistola + sombrero.
- Editor (escena `ed`): paleta de piezas, deshacer, filas ±3, exportar/importar, validación (punto verde/rojo). Guarda en localStorage `tanuki_level_v3` y en la nube.
- Textura y dibujo del terreno: `drawTerrain()` con la paleta `PAL`.

## Trampas ya resueltas (no repetirlas)

- Los puntos de inicio/llegada van **1 px sobre el piso** (`(r+1)*T - 29`). Con −24 el tanuki quedaba 4 px dentro del piso y a veces lo atravesaba y caía a la sala de abajo.
- `this.chain` ya es el contador de combo de monedas: la lista de salas se llama `this.rooms`.
- No usar `off`/`active` como propiedades propias de objetos de Phaser (pisan métodos): se usan `hoff`, `active2`.
- Easing en Phaser 3: `Phaser.Math.Easing.Quadratic`, no `Quad`.
- Cuerpos de monedas y balas rectangulares (los circulares se hundían en el piso).
- Los enemigos de otras salas no se mueven hasta que llegas.

## Cómo trabaja Anibal (para este proyecto)

- Responder en español, corto y directo. Sin adelantarse: hacer lo que pide y esperar.
- Antes de entregar un cambio, comprobar que no rompe otra cosa; pero sin re-probar todo el juego cada vez.
- Actualizar el link de prueba en cada cambio; zips solo cuando los pida.
- Opinión propia con criterio de diseño, pensando en el juego completo, no solo en el último mensaje.
- Para arte: definir el estilo juntos antes de producir.

## Pendiente / ideas abiertas

- Decidir si el UFO sale en todas las salas o cada 3–4.
- Arte de monedas, pinchos, cajas, rejas e interruptor con el tema cocina.
- Ratón con globo, licuadora, nombre nuevo. (Miniatura de Poki: solo la banana centrada y grande, sin enemigos — regla de Anibal.)
- Música y sonidos.
- Medir el nuevo Player Fit Test por zona (eventos `world/1..3`).
- Tienda de sombreros.
