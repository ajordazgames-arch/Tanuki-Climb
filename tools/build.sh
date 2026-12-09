#!/usr/bin/env bash
# Arma build/index.html (lo que se publica en el link de prueba) y build/test.html (para las pruebas con Playwright).
set -e
cd "$(dirname "$0")/.."
mkdir -p build
python3 - <<'PY'
m = open('src/map.js').read().replace("if (typeof module !== 'undefined') module.exports = { WORLD1, SECTIONS, CHALLENGES, CHASE, assembleLevel };", '')
g = open('src/game.js').read()
head = open('src/head.html').read()
open('build/index.html', 'w').write(head + '\n{\n' + m + '\n' + g + '\n}\n</script>\n</body>\n</html>\n')
PY
node -e "const s=require('fs').readFileSync('build/index.html','utf8');new Function(s.split('<script>')[1].split('</script>')[0]);console.log('sintaxis ok')"
sed -e 's#https://cdnjs.cloudflare.com/ajax/libs/phaser/3.80.1/phaser.min.js#../node_modules/phaser/dist/phaser.js#' \
    -e 's#^let LEVEL = loadLevel();#let LEVEL = loadLevel(); window.__L = () => LEVEL;#' \
    -e 's#^const GAME = new Phaser.Game({#const GAME = window.G = new Phaser.Game({#' build/index.html > build/test.html
