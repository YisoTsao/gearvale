// 完工預覽（?full）的瀏覽器檢查：打得開、不碰存檔、導覽列、六座城市、世界地圖、手機。用法：node tools/full.mjs，畫面放在 shots/f-*.png
import { start, dir } from './lib.mjs'
dir('shots'); const t = await start(4451), ok = (n, v, x = '') => { console.log(v ? '✓' : '✗', n, x); if (!v) process.exitCode = 1 }
const visit = async (o) => { const c = await t.browser.newContext({ locale: 'zh-TW', ...o }), p = await c.newPage(); p.on('pageerror', (e) => t.errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && t.errors.push(m.text())); await p.goto(t.url + '?full'); await p.waitForFunction(() => window.__pfm?.ui.getState().ready, null, { timeout: 60000 }); return p }
const cur = (p) => p.evaluate(() => [window.__pfm.game.world.cur, window.__pfm.game.sim.blds.size]), tap = (p, name) => p.getByRole('button', { name, exact: true }).click()
try {
  const p = await visit({ viewport: { width: 1366, height: 768 } }), shot = (n) => p.screenshot({ path: `shots/f-${n}.png` }); ok('直接看到蓋完的小鎮，沒有開場', !(await p.locator('.intro').count()) && (await cur(p))[1] > 2500, (await cur(p)).join(' '))
  ok('不寫存檔', (await p.evaluate(() => window.__pfm.game.save(true))) === false); for (const n of ['礦山', '新大陸', '展覽塔', '看全景', '小鎮']) await tap(p, n); await p.waitForTimeout(3000); await shot('town')
  await tap(p, '收起介面'); ok('介面收得起來', !(await p.locator('.hud').count())); await tap(p, '打開介面'); await p.locator('.map').click(); await p.waitForTimeout(1500); ok('世界地圖有六座城市', (await p.locator('.pin.own').count()) === 6); await shot('world'); await p.keyboard.press('Escape')
  for (const [n, id] of [['紅葉嶺', 'ridge'], ['金沙原', 'dune'], ['綠洲灣', 'delta'], ['白霜港', 'frost'], ['晴島', 'isle']]) { await tap(p, n); await p.waitForFunction((c) => window.__pfm.game.world.cur === c, id, { timeout: 20000 }); const [, k] = await cur(p); ok(`${n}蓋滿了`, k > 1500, k); await p.waitForTimeout(500); await shot(id) } console.log('  六座都蓋好後，模擬一步幾毫秒', await p.evaluate(() => window.__pfm.game.scene.perf.sim.toFixed(1))); await p.context().close()
  const m = await visit({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); await m.waitForTimeout(2000); ok('手機的導覽列沒有超出畫面', await m.evaluate(() => [...document.querySelectorAll('.tour button')].every((b) => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight }))); await m.screenshot({ path: 'shots/f-phone.png' })
} catch (e) { ok('中斷', false, String(e.stack).slice(0, 500)) }
ok('沒有程式錯誤', !t.errors.length, t.errors.slice(0, 3).join(' | ')); await t.stop()
