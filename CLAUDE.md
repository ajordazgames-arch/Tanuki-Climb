# Tanuki Climb — notas para seguir el proyecto

Juego de plataformas vertical en formato portrait para **Poki**, hecho en **Phaser 3.80.1** (código a mano, sin Construct). Lo diseña Anibal; Claude programa. Prototipo empezado en diciembre de 2026.

**Concepto actual (10 dic 2026):** una **banana** sube por una **cocina gigante** peleando contra **ratones**. Cada sala es una pared de azulejos; la pared sólida son los gabinetes; entre salas hay una encimera. Una **tostadora voladora** con alitas te lleva de una sala a la siguiente (vas metido en la ranura). Al final del mundo hay un **frasco de galletas** (antes: tanuki en un bambú, UFO y cofre; el código todavía usa esos nombres internos: `ufo`, `dome`, `chest`, `kasa`, `stars`).

---

## Dónde vive cada cosa

- **Link de prueba (artifact de claude.ai):** https://claude.ai/artifact/JhWBKjp7gFYbpcvQgAoonn
  - slug: `8f5316ef-7545-41f7-82b9-8c40acdea037`
  - Se publica `build/index.html` con la herramienta de artifacts (`publish_files`, `as: index.html`, con `base_version` = versión viva; leerla con `get_artifact`).
  - Capacidades declaradas: `db` con regla `{path:"levels", read:"view", write:"admin"}` y `user`. No hace falta volver a declararlas.
- **Nivel publicado (lo que Anibal edita en el editor):** documento `levels/world1` en la base de datos del artifact (`db_get` / `db_write` con el slug de arriba).
  - **Esta es la fuente de verdad del nivel.** Anibal mueve cosas con el editor del juego y se guardan ahí.
  - `level/world1.json` en este repo es una copia. Antes de armar el zip de Poki, leer el documento de la nube y actualizar este archivo (y `src/map.js` si se quiere que el nivel por defecto coincida).
  - Si se cambia la estructura del mundo (agregar/quitar salas, mover inicios), hay que aplicar el cambio **sobre el nivel de la nube** (leer versión, modificar, `db_write` con `ifVersion`) sin pisar lo que él haya editado. Comparar sala por sala antes de escribir.
- **Repo:** este. `node_modules/` y `build/` no se suben.

## Estructura

```
src/head.html        cabecera del HTML del link de prueba (Phaser desde cdnjs)
src/map.js           salas del mundo 1 (ASCII) + assembleLevel()
src/game.js          todo el juego: escena Game, escena Editor, Sfx, Poki, nube
level/world1.json    copia del nivel publicado (se usa en el build de Poki)
tools/build.sh       arma build/index.html (para publicar) y build/test.html (para pruebas)
tools/build_poki.sh  arma build/poki/ y build/tanuki-climb-poki.zip
tools/tests/         pruebas con Playwright (headless, swiftshader) + validar_salas.js
```

Preparar: `npm install` (instala phaser 3.80.1 en node_modules, lo usan las pruebas y el build de Poki), `pip install playwright` y `playwright install chromium`.

## Cómo trabajar

1. Editar `src/game.js` / `src/map.js`.
2. `bash tools/build.sh` (revisa sintaxis).
3. Probar solo lo que el cambio necesita (Anibal no quiere que se re-pruebe todo cada vez, pero sí que nada se rompa):
   - `node tools/tests/validar_salas.js` — cada sala se puede completar (BFS con el tamaño del tanuki).
   - `python3 tools/tests/mundo_completo.py` — recorre las 9 salas, gana, reinicia, editor en verde.
   - `python3 tools/tests/oneway.py` — plataformas atravesables (0 caídas a través, CPU normal y lenta).
   - `python3 tools/tests/llegada_sin_caer.py` — 15 llegadas seguidas sin atravesar el piso.
   - `python3 tools/tests/tutorial.py`, `dedo_ufo.py`, `slider_tactil.py`, `poki_eventos.py` (este usa `build/poki_test`, correr antes `build_poki.sh`).
4. Publicar `build/index.html` en el artifact. Mandar el zip de Poki **solo cuando él lo pida**.

## Build de Poki (`tools/build_poki.sh`)

- `index.html` + `phaser.min.js` local + `level.js` (`window.TANUKI_LEVEL`, el nivel horneado) + `game.js`. Solo el SDK de Poki se carga de su CDN.
- Si existe `window.TANUKI_LEVEL` el juego entra en modo Poki (`POKI_BUILD`): sin botón de editor, sin teclas de prueba 1–9/C, sin nube, el botón de reiniciar queda centrado.
- **Sin anuncios** (ni commercialBreak ni rewardedBreak), por decisión de Anibal.
- Eventos: `init` → `gameLoadingFinished` → `gameplayStart` en la **primera tecla o toque** (regla de Anibal: nunca al cargar) → `gameplayStop` al montarse en la tostadora y `gameplayStart` al aterrizar en la siguiente sala (durante el viaje las teclas no lo reactivan) → `gameplayStop` al completar el mundo.
- Progreso: `measure('level', n, 'start')` al entrar a la sala n y `'complete'` al subir al UFO; `measure('world', 1, 'start'|'complete')` para ver cuántos terminan el juego. Todas las llamadas van en orden detrás de `init` (objeto `Poki` en game.js).

## Diseño (decisiones de Anibal — respetarlas)

- **Movimiento:** (11 dic) salto básico de ~180 px de alto con gravedad 2400 (`GRAV` 2000→2400, `JUMP_V` 930→919; antes ~220 px) y velocidad al 70 % (`RUN` 330→231). Salto fluido tipo Kirby, saltos en el aire **sin límite** (inflado/aleteo). El flote ayuda a navegar pero no es el gancho; al soltar el salto cae rápido. El terreno es lo que impide cruzar volando.
- **Ritmo:** moverse por plataformas, saltar, disparar, avanzar. Fantasía de poder, pequeñas victorias. Nada difícil.
- **Disparo automático** solo cuando el tanuki está quieto en el suelo y cerca de enemigos; el enemigo debe verse ~0,9 s en pantalla antes de recibir disparos (`SEE_DELAY`). Bolitas grandes de colores que rebotan y se esparcen y se desvanecen. Cada disparo sacude un poco la cámara.
- **Monedas** grandes (casi del tamaño del tanuki), muchas; las que salen de enemigos caen y rebotan.
- **5 corazones**; al morir revive rápido cerca.
- **Estructura (referencia Stickman Maze Run de Poki):** salas cortas, **un solo reto por sala**, una mecánica a la vez; la dificultad se mezcla desde la 3.ª–4.ª. El final de sala nunca detiene el juego (el tanuki sigue animado). Barra de puntos arriba hacia el cofre; al terminar cada sala, barra grande con porcentaje.
- **Mundo 1 (9 salas):** 1 disparo (un enemigo) · 2 salto (uno o dos saltos) · 3 enemigos (fila de mariquitas) · 4 pozo de salto múltiple · 5 plataformas atravesables · 6 repisas con un enemigo cada una · 7 plataformas que se rompen · 8 interruptor que abre la reja · 9 mini-jefe → cofre.
- Las plataformas móviles, pinchos, cajas, puertas de reto (premio enjaulado que se abre al vencer a todos) y la **persecución final** (monstruo que sube desde abajo, tipo jefe) quedaron para mundos siguientes (`SECTIONS`, `CHALLENGES`, `CHASE` en map.js, todavía no se arman).
- **UFO:** reemplazó a la estrella. Chibi. Te recoge solo si estás justo debajo y sin nada sólido en medio (la reja cerrada lo bloquea). Anibal duda de que salga en todas las salas (pierde impacto); está a prueba. Alternativa propuesta: salidas cortas entre salas y UFO cada 3–4.
- **Inicio** de cada sala lejos de la pared (columna 2 de la sala).
- **Tutorial sin textos** (regla general de sus juegos: nada de instrucciones escritas). Panel en el espacio vacío arriba o abajo de la sala, nunca dentro:
  - Computadora: teclas con disposición de teclado (↑ arriba, ← → abajo | W, A, D). Móvil: el slider y un dedo tocando.
  - Sala 1: todo en blanco mientras vive el enemigo; al vencerlo se pone amarilla **solo** la flecha hacia el UFO (→ y D). Un dedo apunta al UFO desde arriba con saltitos rítmicos.
  - Sala 2: tecla de salto amarilla; tras el primer salto, se presiona rápido (salto múltiple).
- **Controles móvil:** slider abajo a la izquierda (x 150, y 820) para izquierda/derecha; tocar en cualquier otra parte salta (mantener = mantener salto). La franja de arriba (y < 100) no cuenta.
- **Multijugador** solo en desktop, mismo teclado (P2 con WASD).
- **Arte:** hecho con código, colores planos estilo Poki. **Paleta "menta"** (elegida entre menta, azul y roja): gabinetes menta con puertas y pomos (textura `cabTile` repetida con un TileSprite — no dibujarla con Graphics por todo el nivel, bajaba los FPS y el disparo dejaba de funcionar en las pruebas), sala de azulejos menta claro de 60 px, encimera crema entre salas, repisas sueltas con tope de encimera.
- **Personajes y objetos:** banana amarilla en media luna con patitas (jugador 2: banana verde); al inflarse se pone redonda y se le abre la cáscara arriba. **Sin gorro por defecto** para que se vea el tallo; el gorro de chef (`hat_chef`, `hat_chef2`) queda para la tienda. Ratón gris (caminante), rata gorda de frente metida en un bowl de cereal con cuchara (mini-jefe; el bowl explica que flote), plataformas que se rompen = galletas, atravesables = tablas de madera, cofre = frasco de galletas.
- Pendientes del concepto: ratón colgado de un globo (volador) y **licuadora** como monstruo de la persecución final (no aparecen en el mundo 1). Nombre nuevo del juego: pendiente.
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
- Mundo 2+: plataformas móviles, pinchos, cajas, puertas de reto, persecución final.
- Tienda de sombreros.
