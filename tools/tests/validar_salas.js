const { assembleLevel } = require('../../src/map.js');
const { grid, areas } = assembleLevel();
const solid = ch => '#Sb'.includes(ch);
areas.forEach((area, i) => {
  const ok = (r, c) => r >= area.r0 && r + 1 < area.r1 && c >= 0 && c + 1 < 18 && !solid(grid[r][c]) && !solid(grid[r][c + 1]) && !solid(grid[r + 1][c]) && !solid(grid[r + 1][c + 1]);
  const find = chs => { for (let r = area.r0; r < area.r1; r++) for (let c = 0; c < 18; c++) if (chs.includes(grid[r][c])) return [r, c]; };
  const s = find('PW'), g = find('*+');
  const starts = [[s[0] - 1, s[1]], [s[0] - 1, s[1] - 1]].filter(([r, c]) => ok(r, c));
  const seen = new Set(starts.map(x => x.join())), q = [...starts];
  while (q.length) { const [r, c] = q.shift(); for (const [dr, dc] of [[1,0],[-1,0],[0,1],[0,-1]]) { const nr = r + dr, nc = c + dc, k = nr + ',' + nc; if (!seen.has(k) && ok(nr, nc)) { seen.add(k); q.push([nr, nc]); } } }
  const reached = [[g[0] - 1, g[1]], [g[0] - 1, g[1] - 1], [g[0], g[1]], [g[0], g[1] - 1]].some(x => seen.has(x.join()));
  console.log(i + 1, area.name, reached ? 'OK' : 'BLOCKED', 'rows', area.r1 - area.r0);
});
