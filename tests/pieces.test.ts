import { expect, test } from 'vitest'
import { Sim, type Save } from '../src/sim/sim'
import { World } from '../src/sim/world'
import { Geo } from '../src/sim/geo'
import { join, split, type Head } from '../src/ui/pieces'
// @ts-ignore 測試工具沒有型別
import { mega } from '../tools/mega.mjs'
const city = (n: number) => { const s = Sim.fresh(); mega(s, n); for (let i = 0; i < 200; i++) s.step(); return s }
const flat = (o: Save) => ({ ...o, blds: [...o.blds].sort((a, b) => a.id - b.id) })
test('小城市不切塊', () => { expect(split(Sim.fresh().save())).toBeNull() })
test('切塊後接回來完全相同；少一塊或壞一塊就不採用', () => {
  const o = JSON.parse(JSON.stringify(city(600).save())) as Save, c = split(o)!, h = JSON.parse(c.head) as Head
  expect(JSON.parse(join(h, (n) => c.parts.get(n))!)).toEqual(flat(o))
  const one = h.parts[3]!; expect(join(h, (n) => (n === one ? undefined : c.parts.get(n)))).toBeNull(); expect(join(h, (n) => (n === one ? c.parts.get(n)! + ' ' : c.parts.get(n)))).toBeNull()
  expect(Sim.load(JSON.parse(join(h, (n) => c.parts.get(n))!)).blds.size).toBe(o.blds.length)
}, 60000)
test('只改一個區塊時，其他區塊的配置不用重寫', () => {
  const s = city(600), a = split(s.save())!, b0 = [...s.blds.values()].at(-1)!; s.remove(b0.id); const b = split(s.save())!, fresh = [...b.parts.keys()].filter((k) => !a.parts.has(k)); expect(fresh.length).toBeLessThan(b.parts.size / 2)
}, 60000)
test('多座城市一起切塊，接回來完全相同；名字去掉重複', () => {
  const w = new World(city(400)); w.home.order = 9; w.home.tier = 4; for (const id of ['ridge', 'isle'] as const) { const s = Sim.fresh(new Geo(11, false, 8, 'autumn')); s.order = 9; s.tier = 4; s.step(); w.cities.push({ id, sim: s }) } const o = JSON.parse(JSON.stringify(w.save())) as Save, c = split(o)!, h = JSON.parse(c.head) as Head
  const q = JSON.parse(join(h, (n) => c.parts.get(n))!) as Save; expect(q).toEqual({ ...flat(o), world: { ...o.world, cities: o.world!.cities.map((k) => ({ id: k.id, s: flat(k.s) })) } }); expect(World.load(q).cities.length).toBe(3); const miss = (h.world!.cities[0]!.s as unknown as Head).parts[0]; expect(join(h, (n) => (n === miss ? undefined : c.parts.get(n)))).toBeNull()
}, 60000)
