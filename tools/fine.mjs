// 民宅和工坊新圖的瀏覽器檢查：大圖用到才載入、離開就放掉、載入失敗仍能玩、夜間燈光、齒輪會轉、示範小鎮不碰存檔、效能。用法：node tools/fine.mjs
import { start, dir } from './lib.mjs'
dir('shots'); const t = await start(4449), ok = (n, v, x = '') => { console.log(v ? '✓' : '✗', n, x); if (!v) process.exitCode = 1 }
const visit = async (q, w, h, o = {}) => { const c = await t.browser.newContext({ locale: 'zh-TW', viewport: { width: w, height: h }, ...o }), p = await c.newPage(), got = []; p.on('request', (r) => got.push(r.url())); p.on('pageerror', (e) => t.errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && t.errors.push(m.text())); await p.goto(t.url + q); await p.waitForFunction(() => window.__pfm?.ui.getState().ready, null, { timeout: 30000 }); return [p, got] }
const big = (L) => L.filter((u) => /\/x_[a-z0-9]+\.webp/.test(u)), wait = (p, f, a) => p.waitForFunction(f, a ?? null, { timeout: 20000 })
// 畫面上每一張民宅或工坊的圖都換成大圖了
const crisp = () => { const s = window.__pfm.game.scene, f = s.fine; for (const [c] of s.figures()) for (const q of c.children) { const n = f.name.get(q.texture); if (n && f.live.has(f.of.get(n)) && q.texture !== s.spr[n].t) return false } return f.packs().length > 0 && !f.busy }
try {
  const [a, g0] = await visit('', 900, 600); await a.waitForTimeout(1500); ok('鏡頭拉遠時只用小圖', !big(g0).length); await a.evaluate(() => window.__pfm.game.scene.center(26, 19, 1)); await wait(a, crisp); await a.waitForTimeout(1200); const n0 = await a.evaluate(() => window.__pfm.game.scene.fine.packs())
  ok('拉近才載入，而且只載畫面上用到的大圖', big(g0).length > 0 && big(g0).length <= 4, n0.join(' ')); ok('平常看不到示範按鈕', !(await a.locator('.fines').count()))
  // 移到沒有房子的地方，過一陣子就放掉；回來會再載入
  const gone = await a.evaluate(() => { const s = window.__pfm.game.scene, f = s.fine; s.app.ticker.stop(); s.center(38, 38, 2); f.wait = 0; f.tick(16, () => false); const keep = f.packs().length; f.wait = 0; f.tick(50000, () => false); return [keep, f.packs().length, f.bytes()] }); ok('離開畫面先留著，太久沒用就放掉', gone[0] > 0 && gone[1] === 0 && gone[2] === 0, gone.join('／'))
  await a.evaluate(() => { const s = window.__pfm.game.scene; s.center(26, 19, 1); s.app.ticker.start() }); await wait(a, crisp); ok('回到畫面會再載入', true)
  await a.evaluate(() => { const s = window.__pfm.game.scene; s.cam.z = 0.5; s.pan(0, 0) }); ok('存檔照常', await a.evaluate(() => window.__pfm.game.save(true)) !== false); await a.context().close()
  // 大圖載不到：用小圖繼續玩
  const c = await t.browser.newContext({ locale: 'zh-TW', viewport: { width: 900, height: 600 } }), b = await c.newPage(), bad = []; b.on('pageerror', (e) => bad.push(e.message)); await b.route(/\/x_[a-z0-9]+\.webp/, (r) => r.abort()); await b.goto(t.url); await wait(b, () => window.__pfm?.ui.getState().ready); await b.waitForTimeout(1500)
  ok('大圖載不到仍能玩', !bad.length && (await b.evaluate(() => window.__pfm.game.scene.fine.packs().length === 0 && window.__pfm.game.sim.blds.size > 0)), bad.join()); await c.close()
  const [p] = await visit('?fine=demo', 1366, 768); await p.evaluate(() => window.__pfm.game.scene.center(9, 7, 0.95)); await wait(p, crisp); await p.waitForTimeout(6000)
  await p.evaluate(() => {
    const { game: g, ui } = window.__pfm, s = g.scene, R = s.app.renderer, gl = R.gl; s.app.ticker.stop(); ui.setState({ speed: 0 }); window.__n = 0; for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const o = gl[f].bind(gl); gl[f] = (...a) => { window.__n++; o(...a) } }
    const px = new Uint8Array(4), m = (L) => L.sort((a, b) => a - b)[L.length >> 1]; window.__run = async (night) => { for (let k = 0; k < 6; k++) { s.dayT = night ? 200000 : 20000; s.frame(40); R.render(s.app.stage); await new Promise((r) => setTimeout(r, 40)) } const A = [], B = []; let n = 0; for (let k = 0; k < 12; k++) { let t = performance.now(); window.__n = 0; s.frame(16); A.push(performance.now() - t); R.render(s.app.stage); n = window.__n; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); B.push(performance.now() - t) } return [m(A), m(B), n] }
  })
  console.log('時間 | 每幀 CPU ms | 畫完一張 ms（軟體算圖） | 繪圖次數'); for (const night of [false, true]) { const r = await p.evaluate((b) => window.__run(b), night); console.log([night ? '夜晚' : '白天', r[0].toFixed(2), r[1].toFixed(0), r[2]].join(' | ')); await p.screenshot({ path: `shots/f-${night ? 'night' : 'day'}.png` }) }
  const lit = await p.evaluate(() => { const s = window.__pfm.game.scene; return [s.night, s.fine.drawn, s.fine.bytes()] }); ok('夜裡有畫燈光', lit[0] > 0.9 && lit[1] > 20, `大圖佔記憶體 ${(lit[2] / 1e6).toFixed(1)} MB`)
  const turn = await p.evaluate(() => { const { game: g } = window.__pfm, s = g.scene, b = [...g.sim.blds.values()].find((q) => q.kind === 'gear'), find = () => { for (const [id, c] of s.shapes()) if (id === b.id) return c.children.filter((q) => q.gear).map((q) => q.texture.uid).join() }, look = () => { const L = new Set(); for (let k = 0; k < 12; k++) { s.frame(35); L.add(find()) } return L.size }; b.work.forEach((w) => (w.on = false)); const off = look(); b.work[0].on = true; const on = look(); return [off, on] }); ok('開工時齒輪會轉，停工就停', turn[0] === 1 && turn[1] === 6, turn.join('／'))
  ok('示範小鎮不寫存檔', (await p.evaluate(() => window.__pfm.game.save(true))) === false); await p.context().close()
  // 手機：逛完整個示範小鎮，大圖不超過上限
  const [m] = await visit('?fine=demo', 390, 844, { hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); let top = 0; for (const [x, y] of [[3, 3], [10, 8], [17, 5], [24, 5], [31, 4], [26, 9], [4, 12], [15, 8]]) { await m.evaluate(([x, y]) => window.__pfm.game.scene.center(x, y, 0.8), [x, y]); for (let k = 0; k < 4; k++) { await m.waitForTimeout(350); top = Math.max(top, await m.evaluate(() => window.__pfm.game.scene.fine.bytes())) } }
  await m.screenshot({ path: 'shots/f-phone.png' }); ok('手機的大圖不超過 56 MB', top > 0 && top <= 56e6, `最多 ${(top / 1e6).toFixed(1)} MB`); ok('手機畫面不會左右捲動', !(await m.evaluate(() => document.documentElement.scrollWidth > innerWidth)))
} catch (e) { ok('中斷', false, String(e.stack).slice(0, 700)) }
ok('沒有程式錯誤', !t.errors.length, t.errors.slice(0, 4).join(' | ')); await t.stop()
