#!/usr/bin/env bash
# Arma la versión de Poki en build/poki y el zip build/tanuki-climb-poki.zip.
# El nivel se toma de level/world1.json (copia del nivel publicado en el editor).
set -e
cd "$(dirname "$0")/.."
rm -rf build/poki build/poki_test && mkdir -p build/poki
cp node_modules/phaser/dist/phaser.min.js build/poki/phaser.min.js
node -e "const L=require('./level/world1.json');require('fs').writeFileSync('build/poki/level.js','window.TANUKI_LEVEL = '+JSON.stringify({grid:L.grid,areas:L.areas,secRanges:L.secRanges})+';\n')"
python3 - <<'PY'
m = open('src/map.js').read().replace("if (typeof module !== 'undefined') module.exports = { WORLD1, SECTIONS, CHALLENGES, CHASE, assembleLevel };", '')
g = open('src/game.js').read()
open('build/poki/game.js', 'w').write('{\n' + m + '\n' + g + '\n}\n')
open('build/poki/index.html', 'w').write('''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<title>Tanuki Climb</title>
<style>html,body{margin:0;padding:0;height:100%;background:#79c35a;overflow:hidden;touch-action:none;-webkit-user-select:none;user-select:none}#game{width:100vw;height:100vh;height:100dvh}</style>
<script src="https://game-cdn.poki.com/scripts/v2/poki-sdk.js"></script>
</head>
<body>
<div id="game"></div>
<script src="phaser.min.js"></script>
<script src="level.js"></script>
<script src="game.js"></script>
</body>
</html>
''')
PY
node -e "new Function(require('fs').readFileSync('build/poki/game.js','utf8'));console.log('sintaxis poki ok')"
cp -r build/poki build/poki_test && sed -i 's#^const GAME = new Phaser.Game({#const GAME = window.G = new Phaser.Game({#' build/poki_test/game.js
(cd build/poki && rm -f ../tanuki-climb-poki.zip && zip -q -r ../tanuki-climb-poki.zip .)
echo "zip: build/tanuki-climb-poki.zip"
