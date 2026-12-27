// 水景與花草的瀏覽器檢查：河、瀑布、潟湖、新大陸的水都會動，「減少動態」會停下來，蓋房子時花會讓位。用法：node tools/scenery.mjs
import { start, dir } from './lib.mjs'
dir('shots'); const t = await start(4447); let bad = 0; const ok = (n, v, x = '') => { console.log(v ? '✓' : '✗', n, x); if (!v) { bad++; process.exitCode = 1 } }
try {
  const p = await t.open(1200, 700)
  await p.evaluate(() => {
    const { game, ui } = window.__pfm, s = game.scene, R = s.app.renderer; ui.setState({ intro: false, speed: 0, orderOpen: false }); s.app.ticker.stop(); game.sim.order = 9; game.sim.tier = 9; const G = game.sim.geo
    for (let cy = G.y0; cy <= G.y1; cy++) for (let cx = G.x0; cx <= G.x1; cx++) game.sim.open.add((cy + 8) * 20 + cx + 4); game.sim.touch(); game.bump()
    const cv = document.createElement('canvas'); cv.width = 300; cv.height = 175; const c = cv.getContext('2d', { willReadFrequently: true })
    const grab = () => { R.render(s.app.stage); c.drawImage(s.app.canvas, 0, 0, 300, 175); return c.getImageData(0, 0, 300, 175).data }
    // 只看水：先把人物、樹這些會動的圖收起來，再比較前後兩張畫面有多少點變了
    window.__moved = async (x, y, z, ms) => { s.center(x, y, z); s.objs.visible = true; for (let k = 0; k < 6; k++) { s.frame(50); await new Promise((r) => setTimeout(r, 150)) } s.objs.visible = false; const a = grab(); for (let k = 0; k < ms / 50; k++) s.frame(50); s.objs.visible = false; const b = grab(); s.objs.visible = true; let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 18) n++; return n / (a.length / 4) }
  })
  const SPOT = { 河流: [48, 30, 1.4, 0.06], 瀑布: [-6, 51, 1.2, 0.02], 潟湖海浪: [48, 8, 1.2, 0.06], 新大陸的湖: [218, 3, 1.2, 0.06], 新大陸的河: [199, -2, 1.6, 0.05] }
  for (const [n, [x, y, z, min]] of Object.entries(SPOT)) { const m = await p.evaluate((a) => window.__moved(...a), [x, y, z, 600]); ok(`${n}會動`, m > min, `0.6 秒內 ${(m * 100).toFixed(1)}% 的畫面變了`); await p.screenshot({ path: `shots/s-${n}.png` }) }
  await p.evaluate(() => { window.__pfm.ui.setState({ lowMotion: true }); window.__pfm.game.scene.lowMotion = true }); for (const n of ['河流', '瀑布', '新大陸的湖']) { const [x, y, z] = SPOT[n], m = await p.evaluate((a) => window.__moved(...a), [x, y, z, 600]); ok(`減少動態時${n}停住`, m < 0.002, `${(m * 100).toFixed(2)}%`) }
  const r = await p.evaluate(() => { const { game } = window.__pfm, g = game.sim, s = game.scene; s.lowMotion = false; s.center(20, 20, 0.6); s.frame(50); const at = (i) => [i % 640 - 56, ((i / 640) | 0) - 252], fl = s.trees.filter((q) => { const [x, y] = at(q.i); return q.s.visible && x > 1 && y > 1 && x < 37 && y < 37 }); for (const q of fl) { const [x, y] = at(q.i); g.stock.ingot = g.stock.tube = 99; if (g.canPlace('house', x, y)) continue; const n0 = q.s.visible; g.place('house', x, y); game.bump(); for (let k = 0; k < 5; k++) s.frame(50); return { x, y, n0, n1: q.s.visible, total: s.trees.length } } return { total: s.trees.length, tried: fl.length } })
  ok('房子蓋上去，底下的花草收起來', r.n0 === true && r.n1 === false, JSON.stringify(r))
  ok('沒有程式或著色器錯誤', !t.errors.length, t.errors.slice(0, 3).join(' | '))
} finally { await t.stop() }
console.log(bad ? `✗ ${bad} 項沒過` : '✓ 全部通過')
