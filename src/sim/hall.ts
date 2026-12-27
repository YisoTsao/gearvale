import { LEVELS, type Item, type Kind } from './data'
/** 鎮公所的等級：小鎮的主線。每升一級開放新的建物、建物能升得更高、能用的土地也變大。純資料，調整步調只改這裡。
 *  升級條件：第 2～4 級看委託，第 5 級起看發展階段（world.ts 的 STAGES） */
export interface Tier { /** 這一級新開放的建物 */ opens: Kind[]; /** 建物最高幾級 */ cap: number; /** 新大陸每座城市最多開墾幾塊，0 是還沒過橋 */ lots: number; /** 升到這一級要付的材料 */ cost: Partial<Record<Item, number>>; /** 鎮公所的外觀，1..5 */ look: number; /** 倉庫最多放幾個；一定要比升下一級的費用多，不然會存不到 */ store: { ingot: number; tube: number } }
export const TIERS: Tier[] = [
  { opens: ['mine', 'smelt', 'gear', 'tube', 'house'], cap: 1, lots: 0, cost: {}, look: 1, store: { ingot: 40, tube: 36 } },
  { opens: ['rubber', 'tire', 'bike'], cap: 2, lots: 0, cost: { ingot: 12, tube: 8 }, look: 2, store: { ingot: 50, tube: 46 } },
  { opens: ['station', 'copper', 'wire', 'cabin'], cap: 3, lots: 0, cost: { ingot: 24, tube: 20 }, look: 2, store: { ingot: 60, tube: 56 } },
  { opens: ['depot', 'farm', 'inn', 'harbor', 'park', 'mill'], cap: 3, lots: 6, cost: { ingot: 36, tube: 30 }, look: 3, store: { ingot: 80, tube: 70 } },
  { opens: ['coach', 'market', 'power', 'ware'], cap: 4, lots: 10, cost: { ingot: 60, tube: 50, food: 12 }, look: 3, store: { ingot: 110, tube: 100 } },
  { opens: ['lab', 'rail', 'dome'], cap: 4, lots: 16, cost: { ingot: 90, tube: 80, post: 12 }, look: 4, store: { ingot: 150, tube: 130 } },
  { opens: ['air', 'tower'], cap: 4, lots: 26, cost: { ingot: 130, tube: 110, chip: 12 }, look: 4, store: { ingot: 200, tube: 180 } },
  { opens: [], cap: 5, lots: 44, cost: { ingot: 180, tube: 160, post: 24 }, look: 5, store: { ingot: 260, tube: 240 } },
  { opens: ['wonder'], cap: 5, lots: 999, cost: { ingot: 240, tube: 220, chip: 20 }, look: 5, store: { ingot: 300, tube: 280 } },
]
export const MAXT = TIERS.length
/** 礦山和過橋是第幾級開放 */
export const HILL = 3, WIDE = 4
/** 每升一級，鎮公所多住幾位送貨員 */
export const HELP = 2
export const tierOf = (n: number): Tier => TIERS[Math.max(1, Math.min(MAXT, n)) - 1]!
const NEED = new Map<Kind, number>(); TIERS.forEach((q, i) => { for (const k of q.opens) NEED.set(k, i + 1) })
/** 第幾級開放這種建物 */
export const needOf = (k: Kind) => NEED.get(k) ?? 1
/** 建物要升到 n 級，鎮公所至少要幾級 */
export const capTier = (n: number) => { const i = TIERS.findIndex((q) => q.cap >= n); return i < 0 ? MAXT : i + 1 }
/** 小鎮目前能用的範圍（含兩端）：第 1 級是廣場西半邊，第 2 級多了東邊的沃土，第 3 級整座平原 */
export const BOUNDS = [{ x0: 0, x1: 27, y0: 5, y1: 34 }, { x0: 0, x1: 39, y0: 5, y1: 34 }, { x0: 0, x1: 39, y0: 0, y1: 39 }] as const
export const boundsOf = (n: number) => BOUNDS[Math.max(1, Math.min(BOUNDS.length, n)) - 1]!
/** 小鎮裡的一格要第幾級才能用 */
export const areaTier = (x: number, y: number) => BOUNDS.findIndex((b) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1) + 1 || BOUNDS.length
/** 從 n-1 級升到 n 級要幾根鋼管 */
export const floorFee = (n: number) => LEVELS[n - 2] ?? LEVELS[LEVELS.length - 1]!
