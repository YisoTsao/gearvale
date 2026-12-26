/** 融合配方與形狀。純資料，新增排列或造型時只改這個檔案 */
import type { Kind } from './data'
/** 以「一棟民宅」為一格的排列。pair 雙拼、row 三連、corner L 型、square 2x2，其餘用模組化街屋呈現 */
export type Shape = 'pair' | 'row' | 'long' | 'corner' | 'square' | 'tee' | 'elbow' | 'you' | 'slab' | 'nine' | 'court' | 'mixed'
export type Look = 'pair' | 'row' | 'corner' | 'square' | 'block'
/** 標準方向的樣板；mirror 表示翻面也算同一種。轉 0、90、180、270 度會自動比對 */
export const PATTERNS: { shape: Shape; cells: [number, number][]; mirror: boolean }[] = [
  { shape: 'pair', cells: [[0, 0], [1, 0]], mirror: false },
  { shape: 'row', cells: [[0, 0], [1, 0], [2, 0]], mirror: false },
  { shape: 'corner', cells: [[0, 0], [1, 0], [0, 1]], mirror: false },
  { shape: 'square', cells: [[0, 0], [1, 0], [0, 1], [1, 1]], mirror: false },
  { shape: 'tee', cells: [[0, 0], [1, 0], [2, 0], [1, 1]], mirror: false },
  { shape: 'elbow', cells: [[0, 0], [1, 0], [2, 0], [0, 1]], mirror: true },
  { shape: 'elbow', cells: [[0, 0], [1, 0], [2, 0], [0, 1], [0, 2]], mirror: false },
  { shape: 'you', cells: [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1]], mirror: false },
  { shape: 'slab', cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], mirror: false },
  { shape: 'nine', cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]], mirror: false },
]
/** 同類建築的自動融合。只改外觀和共用出入口，不花資源、不改人口。level：各棟樓層要一樣高才用這個造型 */
export interface Recipe { id: string; kind: Kind; shape: Shape | '*'; look: Look; priority: number; level: boolean }
export const RECIPES: Recipe[] = [
  { id: 'house.pair', kind: 'house', shape: 'pair', look: 'pair', priority: 10, level: true },
  { id: 'house.row', kind: 'house', shape: 'row', look: 'row', priority: 10, level: true },
  { id: 'house.corner', kind: 'house', shape: 'corner', look: 'corner', priority: 10, level: true },
  { id: 'house.square', kind: 'house', shape: 'square', look: 'square', priority: 10, level: true },
  { id: 'house.block', kind: 'house', shape: '*', look: 'block', priority: 0, level: false },
]
/** 一棟大房子最多由幾棟融合；再多就分成下一棟，保持街區的樣子。0 是不限制 */
export const MAX_LOTS = 12
/** 會自動融合的建築種類 */
export const MERGES = new Set<Kind>(RECIPES.map((r) => r.kind))
