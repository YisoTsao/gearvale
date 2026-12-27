/** 施工演出：逐格拍下蓋房子、加高、融合的過程，並確認不擋操作、快速建造、減少動態。node tools/build-show.mjs */
import { start, dir } from './lib.mjs'
dir('shots'); const t = await start(4436), p = await t.open(1100, 700), ok = (n, v) => { console.log(v ? '✓' : '✗', n); if (!v) process.exitCode = 1 }
await p.evaluate(() => { const { game, ui } = window.__pfm; ui.setState({ intro: false, orderOpen: false, speed: 0 }); game.sim.order = 4; game.sim.tier = 3; game.sim.stock.ingot = game.sim.stock.tube = 99; const s = game.scene; s.app.ticker.stop(); s.center(8, 17, 1.15); s.draw(600); s.draw(600) })
const film = async (name, fn) => { await p.evaluate(fn); let ms = 0; for (const at of [50, 350, 700, 1100, 1450, 1720, 2100]) { await p.evaluate((d) => { const s = window.__pfm.game.scene; for (let k = 0; k < d; k += 25) s.draw(25); s.app.render() }, at - ms); ms = at; await p.screenshot({ path: `shots/b-${name}-${at}.png`, clip: { x: 250, y: 130, width: 600, height: 430 } }) } }
const busy = () => p.evaluate(() => window.__pfm.game.scene.busy())
await film('new', () => { const s = window.__pfm.game.sim; s.place('gear', 3, 14); s.place('mine', 7, 12) }); ok('蓋好後動畫結束', (await busy()) === 0)
await film('house', () => { const s = window.__pfm.game.sim; s.place('house', 10, 13); s.place('house', 12, 13); s.place('house', 10, 15) })
await film('floor', () => { const s = window.__pfm.game.sim; s.addFloor(s.occ[(14 + 252) * 640 + 56 + 3], 'gear') })
await film('join', () => { const s = window.__pfm.game.sim; s.place('house', 12, 15) })
await p.screenshot({ path: 'shots/b-end.png' })
ok('規則立刻生效，動畫中也能繼續操作', await p.evaluate(() => { const { game } = window.__pfm, s = game.sim, n = s.blds.size; s.place('house', 4, 18); game.scene.draw(16); const a = game.scene.busy(); s.place('house', 6, 18); game.scene.draw(16); s.undo(); game.scene.draw(16); return s.blds.size === n + 1 && a > 0 }))
ok('快速建造直接完成', await p.evaluate(() => { const { game } = window.__pfm; game.setPref({ quick: true }); for (let k = 0; k < 130; k++) game.scene.draw(25); game.sim.place('tube', 1, 10); game.scene.draw(16); return game.scene.busy() === 0 }))
ok('減少動態只淡入', await p.evaluate(() => { const { game } = window.__pfm; game.setPref({ quick: false, low: true }); game.sim.place('tire', 1, 6); game.scene.draw(16); const id = game.sim.occ[(6 + 252) * 640 + 57], v = game.scene.bv.get(id), a = v.c.alpha; for (let k = 0; k < 20; k++) game.scene.draw(25); return !v.show && a < 1 && v.c.alpha === 1 && v.c.scale.x === 1 }))
ok('沒有程式錯誤 ' + t.errors.slice(0, 2).join(), !t.errors.length); await t.stop()
