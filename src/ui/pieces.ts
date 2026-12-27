// 大城市的存檔切成小塊：每個區塊的「配置」和「庫存」各一塊，用內容算出名字。內容沒變名字就一樣，不用重寫。
import { ckAt } from '../sim/map'
import type { Save } from '../sim/sim'
type B = Save['blds'][number]
/** 建築超過這個數量才切塊；小城市一份寫完比較單純 */
export const SPLIT = 320
const h2 = (s: string) => { let a = 2166136261, b = 5381; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = (Math.imul(b, 33) + c) | 0 } return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}${s.length.toString(36)}` }
const thin = (g: Record<string, number> | undefined) => { const o: Record<string, number> = {}; for (const k in g) if (g[k]) o[k] = g[k]!; return o }
/** 一座城市切塊後剩下的部分，加上每一塊的名字 */
type Cut = Omit<Save, 'blds'> & { parts: string[]; items: string[] }
/** 表頭：起始小鎮放最外層，其他城市在 world 裡，各自切塊 */
export type Head = Cut
export function split(o: Save): { head: string; parts: Map<string, string> } | null {
  const far = o.world?.cities ?? []; if (o.blds.length + far.reduce((a, c) => a + c.s.blds.length, 0) <= SPLIT) return null; const parts = new Map<string, string>()
  const cut = (o: Save): Cut => {
    const M = new Map<number, B[]>(), names: string[] = [], put = (v: unknown) => { const s = JSON.stringify(v), n = h2(s); parts.set(n, s); names.push(n) }; for (const b of o.blds) { const k = ckAt(b.x, b.y), L = M.get(k); if (L) L.push(b); else M.set(k, [b]) }
    for (const L of M.values()) { put(L.map(({ inv: _i, up: _u, ...b }) => b)); put(L.map((b) => [thin(b.inv), thin(b.up)])) } const { blds: _b, ...rest } = o; return { ...rest, parts: names, items: Object.keys(o.blds[0]!.inv) }
  }
  const head = cut(o); if (o.world) head.world = { ...o.world, cities: far.map((c) => ({ id: c.id, s: cut(c.s) as unknown as Save })) }; return { head: JSON.stringify(head), parts }
}
/** 缺任何一塊就回傳 null：這一槽當作壞掉，改用另一槽 */
export function join(head: Head, get: (n: string) => string | undefined): string | null {
  const glue = (head: Cut): Save | null => {
    const blds: B[] = [], full = (g: Record<string, number>) => Object.fromEntries(head.items.map((i) => [i, g[i] ?? 0])) as B['inv']
    for (let i = 0; i < head.parts.length; i += 2) { const a = get(head.parts[i]!), b = get(head.parts[i + 1]!); if (a === undefined || b === undefined || h2(a) !== head.parts[i] || h2(b) !== head.parts[i + 1]) return null; const S = JSON.parse(b) as [Record<string, number>, Record<string, number>][]; (JSON.parse(a) as B[]).forEach((q, j) => blds.push({ ...q, inv: full(S[j]![0]), up: full(S[j]![1]) })) }
    const { parts: _p, items: _i, ...rest } = head; return { ...rest, blds: blds.sort((a, b) => a.id - b.id) }
  }
  const o = glue(head); if (!o) return null; if (o.world) { const L = []; for (const c of o.world.cities) { const s = glue(c.s as unknown as Cut); if (!s) return null; L.push({ id: c.id, s }) } o.world = { ...o.world, cities: L } } return JSON.stringify(o)
}
