/** 大地圖測試用：在新大陸蓋出 n 棟會運作的城市。只用 Sim 的公開方法，測試、命令列和瀏覽器都能用 */
export function mega(s, n, spread = 1) {
  const W = 640, idx = (x, y) => (y + 252) * W + x + 56, xo = 72 + s.geo.x0 * 32, KIND = ['mine', 'smelt', 'house', 'gear', 'house', 'tube', 'house', 'rubber', 'tire', 'bike', 'house', 'smelt', 'house']
  s.order = 9; s.tier = 4; s.step(); s.geo.at = ((f) => (x, y) => ({ ...f.call(s.geo, x, y), water: -1 }))(s.geo.at); let made = 0, k = 0
  const cells = []; for (let cy = s.geo.y0; cy <= s.geo.y1; cy++) for (let cx = Math.max(0, s.geo.x0); cx <= s.geo.x1; cx++) cells.push([cx, cy]); cells.sort((a, b) => a[0] + Math.abs(a[1]) * 1.01 - b[0] - Math.abs(b[1]) * 1.01)
  const rich = () => { for (const i of ['ingot', 'tube']) s.stock[i] = 99 }
  for (const [cx, cy] of cells) {
    if (made >= n) break; if (k++ % spread) continue; s.open.add((cy + 8) * 20 + cx + 4); s.touch(); const X = xo - s.geo.x0 * 32 + cx * 32, Y = 4 + cy * 32
    s.geo.inside(X, Y); for (let y = Y; y < Y + 32; y++) for (let x = X; x < X + 32; x++) s.geo.soil[idx(x, y)] = (x - X) % 21 < 12 ? 1 : 2
    for (const r of [1, 8, 15, 22, 29]) s.addRoad(Array.from({ length: 32 }, (_, i) => idx(X + i, Y + r))); s.addRoad(Array.from({ length: 32 }, (_, i) => idx(X, Y + i)))
    for (const r of [2, 5, 9, 12, 16, 19, 23, 26]) for (let q = 0; q < 10 && made < n; q++) { const kd = KIND[(q + r * 3) % KIND.length]; rich(); if (!s.place(kd, X + 1 + q * 3, Y + r + (kd === 'house' && [5, 12, 19, 26].includes(r) ? 1 : 0)) ) made++ }
  }
  rich(); return made
}
