/** 派人搭纜車過河的操作檢查與畫面，用真的滑鼠點。先 build，再 node tools/ferry.mjs */
import { start, dir } from './lib.mjs'
const t = await start(4423); dir('shots'); let fail = 0
const ok = (c, m) => { console.log(c ? '✓' : '✗', m); if (!c) fail++ }
try {
  const p = await t.open(1366, 768); p.setDefaultTimeout(8000); await p.locator('.intro .go').click()
  await p.evaluate(() => { const { game, ui } = window.__pfm, s = game.sim, R = (L) => s.addRoad(L.map(([x, y]) => (y + 252) * 640 + x + 56)); s.stock.tube = s.stock.ingot = 900; s.order = 6; s.tier = 3; s.place('station', 2, 20); R(Array.from({ length: 5 }, (_, i) => [4 + i, 19])); s.place('station', -23, 12); ui.setState({ speed: 1, orderOpen: false }); game.bump() })
  const click = async (x, y, z) => { const q = await p.evaluate(([x, y, z]) => { const s = window.__pfm.game.scene; s.stay(); s.center(x, y, 1); return s.toScreen(x, y, z) }, [x, y, z]); await p.mouse.click(q.x, q.y); await p.waitForTimeout(200) }, crew = () => p.evaluate(() => { const s = window.__pfm.game.sim; return { n: s.crew(s.lines[0]).length, there: s.crew(s.lines[0]).filter((c) => c.st !== 'ride' && c.b % 640 < 51).length, ride: s.lines[0].cabs.filter((c) => c.who).length } })
  await click(3.5, 21.5, 0.6); ok(/派到礦山的人/.test(await p.locator('.insp').innerText()), '點纜車站看得到派人的按鈕'); await p.screenshot({ path: 'shots/f-1-panel.png' })
  await p.getByRole('button', { name: '派一個人過去' }).click(); await p.waitForTimeout(200); ok(/山上的纜車站要先接/.test(await p.locator('.toasts').innerText()), '山上沒路時說明原因')
  await p.evaluate(() => { const { game } = window.__pfm; game.sim.addRoad(Array.from({ length: 6 }, (_, i) => (12 + 252) * 640 + 56 - 20 + i)); game.bump() }); for (let i = 0; i < 2; i++) await p.getByRole('button', { name: '派一個人過去' }).click(); ok((await crew()).n === 2, '派出兩位')
  let seen = false; for (let i = 0; i < 120 && !seen; i++) { await p.evaluate(() => { for (let k = 0; k < 6; k++) window.__pfm.game.sim.step() }); seen = await p.evaluate(() => { const s = window.__pfm.game.sim; return s.lines[0].cabs.some((c) => c.who && c.p > 0.12 && c.p < 0.3) }) } ok(seen, '人坐在車廂裡'); await p.evaluate(() => { const { game, ui } = window.__pfm; ui.setState({ speed: 0 }); game.select(0); game.scene.center(-4, 17, 1.3) }); await p.waitForTimeout(400); await p.screenshot({ path: 'shots/f-2-ride.png' })
  await p.evaluate(() => window.__pfm.game.fast(60)); ok((await crew()).there === 2, '兩位都到山上'); await click(-21.5, 13.5, 0.6); await p.waitForTimeout(300); await p.screenshot({ path: 'shots/f-3-hill.png' }); console.log('  ', (await p.locator('.insp .crew').innerText()).replace(/\n+/g, '／'))
  await p.getByRole('button', { name: '叫一個人回來' }).click(); await p.evaluate(() => window.__pfm.game.fast(60)); ok((await crew()).n === 1, '叫回一位')
} catch (e) { fail++; console.log('✗ 中斷', e.message.split('\n').slice(0, 4).join(' ')) }
ok(!t.errors.length, `沒有程式錯誤 ${t.errors.slice(0, 3)}`); await t.stop(); process.exit(fail ? 1 : 0)
