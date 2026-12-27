// 六座城市同時運作，每一步要多久。用法：bun tools/bench-trade.ts [每座幾棟]
import { Sim } from '../src/sim/sim'
import { World, type CityId } from '../src/sim/world'
// @ts-ignore 工具沒有型別
import { mega } from './mega.mjs'
for (const n of process.argv[2] ? [+process.argv[2]] : [100, 300, 1000]) {
  const city = () => { const s = Sim.fresh(); mega(s, n); s.order = 9; s.tier = 4; return s }, w = new World(city()); for (const id of ['ridge', 'dune', 'delta', 'frost', 'isle'] as CityId[]) w.cities.push({ id, sim: city() }); w.home.tier = 8; w.view('home'); for (let i = 0; i < 200; i++) w.step()
  const T: number[] = [], one: number[] = []; for (let i = 0; i < 1200; i++) { const a = performance.now(); w.step(); T.push(performance.now() - a) } const h = new World(city()); for (let i = 0; i < 1400; i++) { const a = performance.now(); h.step(); if (i > 200) one.push(performance.now() - a) }
  const q = (L: number[], p: number) => [...L].sort((a, b) => a - b)[Math.floor(L.length * p)]!.toFixed(2), avg = (L: number[]) => (L.reduce((a, b) => a + b, 0) / L.length).toFixed(2); console.log(`每座 ${w.home.blds.size} 棟 ×6｜平均 ${avg(T)} ms、95% ${q(T, 0.95)}、最慢 ${q(T, 0.9999)}｜只有一座：平均 ${avg(one)} ms、95% ${q(one, 0.95)}`)
}
