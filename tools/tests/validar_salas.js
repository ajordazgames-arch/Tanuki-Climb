// Cada sala se puede completar con el tamaño real del personaje (BFS de 2x2 casillas; vuelo sin límite como en el juego).
// Salas: de P/W a la tostadora (*, +) o a la puerta final (F). Persecución: de Q a *. Retos: de E al premio (R) o a todas las monedas.
// Avisa también si alguna moneda queda donde no se puede llegar.
const { assembleLevel } = require('../../src/map.js');
const { grid, areas } = assembleLevel();
const solid = ch => '#SbJ'.includes(ch);
let fails = 0;
areas.forEach((area, i) => {
  const ok = (r, c) => r >= area.r0 && r + 1 < area.r1 && c >= 0 && c + 1 < 18 && !solid(grid[r][c]) && !solid(grid[r][c + 1]) && !solid(grid[r + 1][c]) && !solid(grid[r + 1][c + 1]);
  const find = chs => { for (let r = area.r0; r < area.r1; r++) for (let c = 0; c < 18; c++) if (chs.includes(grid[r][c])) return [r, c]; };
  const all = ch => { const o = []; for (let r = area.r0; r < area.r1; r++) for (let c = 0; c < 18; c++) if (grid[r][c] === ch) o.push([r, c]); return o; };
  const startCh = area.kind === 'chase' ? 'Q' : area.kind === 'challenge' ? 'E' : 'PW';
  const goalCh = area.kind === 'challenge' ? 'R' : '*+F';
  const s = find(startCh), g = find(goalCh);
  const starts = s ? [[s[0] - 1, s[1]], [s[0] - 1, s[1] - 1], [s[0] - 1, s[1] + 1]].filter(([r, c]) => ok(r, c)) : [];
  const seen = new Set(starts.map(x => x.join())), q = [...starts];
  while (q.length) { const [r, c] = q.shift(); for (const [dr, dc] of [[1,0],[-1,0],[0,1],[0,-1]]) { const nr = r + dr, nc = c + dc, k = nr + ',' + nc; if (!seen.has(k) && ok(nr, nc)) { seen.add(k); q.push([nr, nc]); } } }
  const near = ([r, c]) => [[r - 1, c], [r - 1, c - 1], [r, c], [r, c - 1]].some(x => seen.has(x.join()));
  const reached = g ? near(g) : area.kind === 'challenge';
  const lostCoins = all('o').filter(x => !near(x));
  const label = area.kind === 'room' ? `z${area.zone + 1} ${i + 1}` : area.kind;
  const okAll = s && reached && !lostCoins.length;
  if (!okAll) fails++;
  console.log(label.padEnd(10), (area.name || '').padEnd(24), !s ? 'SIN INICIO' : reached ? 'OK' : 'BLOCKED', 'filas', area.r1 - area.r0, lostCoins.length ? 'monedas sin llegar: ' + lostCoins.length : '');
});
console.log(fails ? fails + ' con problemas' : 'todas bien');
process.exit(fails ? 1 : 0);
