/** 大地圖效能：128／256／512 地圖，100～10000 棟，在瀏覽器裡量每幀 CPU、繪圖次數、載入一整個畫面、模擬每步。
 *  這裡是軟體繪圖，FPS 不能代表真機。用法：node tools/bench-map.mjs [地圖區塊數:棟數 ...] */
import { readFileSync } from 'node:fs'
import { start } from './lib.mjs'
const MEGA = readFileSync('tools/mega.mjs', 'utf8').replace(/export function/, 'return function'), t = await start(4432), want = process.argv.slice(2).length ? process.argv.slice(2) : ['4:100', '4:500', '4:1000', '8:5000', '16:10000']
console.log('地圖 | 棟數 | 鏡頭 | 載入棟數 | 每幀 CPU ms（中位／最慢） | 送圖 ms | 繪圖次數 | 載入整個畫面 ms | 移動時最慢一幀 ms | 模擬每步 ms（平均／最慢） | JS 記憶體 MB')
for (const q of want) {
  const [size, n] = q.split(':').map(Number), p = await t.open(1366, 768)
  const blds = await p.evaluate(({ M, size, n }) => { const g = window.__pfm.game, c = g.scene, C = g.sim.constructor, G = g.sim.geo.constructor; c.app.ticker.stop(); window.__pfm.ui.setState({ intro: false, speed: 0, orderOpen: false }); const gl = c.app.renderer.gl; window.__n = 0; for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const o = gl[f].bind(gl); gl[f] = (...a) => { window.__n++; o(...a) } } const s = C.fresh(new G(7, true, size)); new Function(M)()(s, n, 1); g.swap(new g.world.constructor(s)); g.save = async () => true; return s.blds.size }, { M: MEGA, size, n })
  for (const [name, z] of [['近景', 1], ['中景', 0.45], ['遠景', 0.18]]) {
    const r = await p.evaluate((z) => { const g = window.__pfm.game, c = g.scene, R = c.app.renderer, now = () => performance.now(), med = (L) => [...L].sort((a, b) => a - b)[L.length >> 1], A = [], B = [], D = [], P = []; c.home?.(); c.center(20, 19, 1); c.frame(16); let x = now(); c.center(100, 20, z); for (let k = 0; k < 40; k++) c.frame(16); const load = now() - x; R.render(c.app.stage)
      for (let k = 0; k < 30; k++) { let q = now(); g.sim.step(); D.push(now() - q); q = now(); c.frame(16); A.push(now() - q); if (k < 8) { window.__n = 0; q = now(); R.render(c.app.stage); B.push(now() - q) } } const draws = window.__n; for (let k = 0; k < 200; k++) { const q = now(); g.sim.step(); D.push(now() - q) }
      for (let k = 0; k < 60; k++) { const q = now(); c.pan(-60, 0); c.frame(16); P.push(now() - q) } g.sim.ev = []; return { bv: c.far ? 0 : c.bv.size, a: med(A), a2: Math.max(...A), b: med(B), draws, load, p: Math.max(...P), d: D.reduce((a, b) => a + b, 0) / D.length, d2: Math.max(...D), mem: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6) } }, z)
    const f = (v) => v.toFixed(1); console.log([`${size * 32}²`, blds, name, r.bv, `${f(r.a)}／${f(r.a2)}`, f(r.b), r.draws, f(r.load), f(r.p), `${r.d.toFixed(2)}／${f(r.d2)}`, r.mem].join(' | '))
  }
  await p.close()
}
if (t.errors.length) console.log(t.errors.slice(0, 3)); await t.stop()
