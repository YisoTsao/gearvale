import { DEFS, USES, type Kind, type Use } from './data'

/** 分區：同一種用途、離得近、街道相通的建築自然形成的街區。只收編號，原本的建築都還在。名稱和政策由玩家決定，所以要存檔 */
export type PolicyId = 'none' | 'rush' | 'first' | 'green' | 'bike' | 'bulk'
export interface Policy { id: PolicyId; /** 哪些分區能選，空的是全部 */ uses: Use[]; /** 生產、住戶步速、供料順位的倍率 */ prod?: number; pace?: number; first?: number; /** 區內一趟多載幾個（正常是 2） */ load?: number; /** 貨車多載幾個 */ van?: number; /** 裝飾加倍 */ lush?: boolean }
export const POLICIES: Policy[] = [
  { id: 'none', uses: [] },
  { id: 'rush', uses: ['com', 'ind', 'agr', 'tou', 'tec'], prod: 1.15, load: 0 },
  { id: 'first', uses: ['com', 'ind', 'agr', 'tou', 'tec'], first: 1.8 },
  { id: 'bike', uses: ['res'], pace: 1.1 },
  { id: 'bulk', uses: ['log'], van: 6 },
  { id: 'green', uses: [], prod: 0.95, pace: 1.05, lush: true },
]
export const policyOf = (id: PolicyId) => POLICIES.find((p) => p.id === id) ?? POLICIES[0]!
export const policiesOf = (u: Use) => POLICIES.filter((p) => !p.uses.length || p.uses.includes(u))
/** 名稱庫各有幾個（文字在 i18n 的 z.<用途>.<編號>） */
export const NAMES = 6
/** 同區合併配送：一趟多載幾個。有分區就有的生產加成、地標再加的倍率 */
export const SHARE = 2, ZONE_PROD = 1.1, MARK_PROD = 1.15, ZONE_PACE = 1.05, MARK_PACE = 1.1, MARK_VAN = 1.2
/** 城市專精：最大的那一種分區再乘上這個倍率 */
export const FOCUS = 1.1
/** 隔幾格以內算同一區 */
export const REACH = 4
export interface Zone { id: number; use: Use; /** 空字串是用名稱庫的名字 */ name: string; policy: PolicyId; ids: number[]; /** 地標的編號，0 是還沒有 */ mark: number }
export type SavedZone = Pick<Zone, 'id' | 'use' | 'name' | 'policy' | 'ids'>
interface Lotish { id: number; kind: Kind; x: number; y: number; n: number }
export const gapOf = (a: Omit<Lotish, 'id' | 'kind'>, b: Omit<Lotish, 'id' | 'kind'>) => Math.max(a.x - b.x - b.n, b.x - a.x - a.n, a.y - b.y - b.n, b.y - a.y - a.n, 0)

/** 找出所有分區。net：建築接到哪一片街道（-1 是沒接）。old：上一次的結果，用來保留編號、名稱和政策，也讓邊緣的分區不會一直出現又消失 */
export function findZones(L: Iterable<Lotish>, net: (b: Lotish) => number, old: readonly SavedZone[], next: () => number): Zone[] {
  const S = 8, grid = new Map<number, Lotish[]>(), key = (x: number, y: number) => (y + 64) * 4096 + x + 64, at = (b: Lotish) => [Math.floor(b.x / S), Math.floor(b.y / S)] as const, N = new Map<number, number>(), was = new Map<number, SavedZone>(); for (const z of old) for (const i of z.ids) was.set(i, z)
  const all: Lotish[] = []; for (const b of L) { if (!DEFS[b.kind].use) continue; all.push(b); N.set(b.id, net(b)); const [x, y] = at(b), k = key(x, y), q = grid.get(k); if (q) q.push(b); else grid.set(k, [b]) }
  const close = function* (b: Lotish, r: number) { const [x, y] = at(b); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const q of grid.get(key(x + i, y + j)) ?? []) if (q !== b && gapOf(b, q) <= r) yield q }
  const seen = new Set<number>(), found: { use: Use; M: Lotish[]; old: SavedZone | null; n: number }[] = []
  for (const b of all) {
    if (seen.has(b.id)) continue; const use = DEFS[b.kind].use!, M = [b]; seen.add(b.id)
    for (let h = 0; h < M.length; h++) for (const q of close(M[h]!, REACH)) if (!seen.has(q.id) && DEFS[q.kind].use === use && ((N.get(q.id)! >= 0 && N.get(q.id) === N.get(M[h]!.id)) || gapOf(M[h]!, q) === 0)) { seen.add(q.id); M.push(q) }
    if (M.length < Math.ceil(USES[use].need * 0.75)) continue
    const vote = new Map<SavedZone, number>(); for (const q of M) { const z = was.get(q.id); if (z?.use === use) vote.set(z, (vote.get(z) ?? 0) + 1) } const best = [...vote].sort((p, q) => q[1] - p[1] || p[0].id - q[0].id)[0]
    const mix = new Set<number>(); for (const q of M) for (const o of close(q, 1)) if (DEFS[o.kind].use !== use) mix.add(o.id); const share = M.length / (M.length + mix.size)
    if (best ? share < 0.5 : M.length < USES[use].need || share < 0.6) continue; found.push({ use, M, old: best?.[0] ?? null, n: best?.[1] ?? 0 })
  }
  // 一個舊分區裂成幾塊時，最大的那塊留著原本的編號
  const used = new Set<number>(); return found.sort((a, b) => b.n - a.n || a.M[0]!.id - b.M[0]!.id).map(({ use, M, old: o }) => { const keep = o && !used.has(o.id) ? o : null; if (keep) used.add(keep.id); return { id: keep?.id ?? next(), use, name: keep?.name ?? '', policy: keep?.policy ?? 'none', ids: M.map((b) => b.id).sort((a, b) => a - b), mark: M.find((b) => b.kind === USES[use].mark)?.id ?? 0 } })
}
