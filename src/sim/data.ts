/** 物品與工坊資料。速度單位：每層樓每分鐘 */
export const ITEMS = ['ore', 'ingot', 'tube', 'gear', 'rubber', 'tire', 'bike', 'copper', 'wire', 'cabin', 'food', 'post', 'chip', 'goods'] as const
export type Item = (typeof ITEMS)[number]
export type Craft = 'mine' | 'rubber' | 'smelt' | 'tube' | 'gear' | 'tire' | 'bike' | 'copper' | 'wire' | 'cabin' | 'farm' | 'inn' | 'lab' | 'garden' | 'shop'
/** 分區地標：每個分區一座 */
export type Mark = 'park' | 'market' | 'power' | 'mill' | 'ware' | 'tower' | 'dome'
/** 城際港站 */
export type Port = 'coach' | 'harbor' | 'rail' | 'air'
export type Kind = Craft | Mark | Port | 'house' | 'hall' | 'station' | 'depot' | 'wonder'
/** 建築的用途，決定它算哪一種分區：住宅、商業、工業、農業、物流、觀光、科技 */
export type Use = 'res' | 'com' | 'ind' | 'agr' | 'log' | 'tou' | 'tec'
/** need：幾棟才成為分區。mark：這種分區的地標。color：範圍的顏色 */
export const USES: Record<Use, { need: number; mark: Mark; color: number }> = {
  res: { need: 8, mark: 'park', color: 0x4f7fa8 }, com: { need: 6, mark: 'market', color: 0xdb4f3f }, ind: { need: 8, mark: 'power', color: 0xb9603f }, agr: { need: 5, mark: 'mill', color: 0x5e9e45 },
  log: { need: 3, mark: 'ware', color: 0xc98424 }, tou: { need: 4, mark: 'tower', color: 0xd77a93 }, tec: { need: 4, mark: 'dome', color: 0x2f7168 },
}
export const USE_IDS = Object.keys(USES) as Use[]
export interface Def { size: number; in: [Item, number][]; out: Item | null; rate: number; soil?: 1 | 2 | 3; use?: Use; /** 造價；沒寫就是免費 */ cost?: { ingot?: number; tube?: number }; /** 只有一張圖，不能加高、不和別棟融合 */ solo?: boolean; /** 只有一張圖的建物最高幾級；沒寫就不能升級 */ max?: number; /** 圖有多高（樓層高度的單位之外，直接用格） */ top?: number; /** 只有一張圖的建物每升一級高多少 */ rise?: number }
export const DEFS: Record<Kind, Def> = {
  mine: { size: 3, in: [], out: 'ore', rate: 20, soil: 1, use: 'ind' },
  rubber: { size: 3, in: [], out: 'rubber', rate: 20, soil: 2, use: 'agr' },
  smelt: { size: 3, in: [['ore', 1]], out: 'ingot', rate: 30, use: 'ind' },
  tube: { size: 2, in: [['ingot', 1]], out: 'tube', rate: 30, use: 'ind' },
  gear: { size: 2, in: [['ingot', 2]], out: 'gear', rate: 15, use: 'ind' },
  tire: { size: 2, in: [['rubber', 1]], out: 'tire', rate: 20, use: 'com' },
  bike: { size: 3, in: [['tube', 2], ['gear', 1], ['tire', 2]], out: 'bike', rate: 5, use: 'com' },
  copper: { size: 3, in: [], out: 'copper', rate: 20, soil: 3, use: 'ind' },
  wire: { size: 2, in: [['copper', 2]], out: 'wire', rate: 12, use: 'ind' },
  cabin: { size: 3, in: [['wire', 2], ['tube', 2], ['gear', 1]], out: 'cabin', rate: 4, use: 'ind' },
  farm: { size: 3, in: [], out: 'food', rate: 16, soil: 2, use: 'agr', solo: true, max: 3, rise: 0.55, top: 1.9 },
  inn: { size: 2, in: [['food', 2]], out: 'post', rate: 8, use: 'tou', solo: true, max: 3, rise: 0.72, top: 2.5 },
  lab: { size: 2, in: [['wire', 1], ['gear', 1]], out: 'chip', rate: 6, use: 'tec', solo: true, max: 3, rise: 0.8, top: 2.1 },
  garden: { size: 3, in: [], out: 'food', rate: 12, soil: 2, use: 'agr', solo: true, max: 3, rise: 0.5, top: 1.5, cost: { ingot: 10, tube: 6 } },
  shop: { size: 2, in: [['ingot', 1], ['rubber', 1]], out: 'goods', rate: 8, use: 'com', solo: true, max: 3, rise: 0.7, top: 2, cost: { ingot: 10, tube: 10 } },
  park: { size: 2, in: [], out: null, rate: 0, use: 'res', solo: true, top: 1.4, cost: { ingot: 16, tube: 8 } },
  market: { size: 3, in: [], out: null, rate: 0, use: 'com', solo: true, top: 2.4, cost: { ingot: 24, tube: 16 } },
  power: { size: 3, in: [], out: null, rate: 0, use: 'ind', solo: true, top: 2.9, cost: { ingot: 24, tube: 24 } },
  mill: { size: 2, in: [], out: null, rate: 0, use: 'agr', solo: true, top: 2, cost: { ingot: 16, tube: 12 } },
  ware: { size: 3, in: [], out: null, rate: 0, use: 'log', solo: true, top: 2.2, cost: { ingot: 24, tube: 20 } },
  tower: { size: 2, in: [], out: null, rate: 0, use: 'tou', solo: true, top: 4, cost: { ingot: 20, tube: 20 } },
  dome: { size: 3, in: [], out: null, rate: 0, use: 'tec', solo: true, top: 2.4, cost: { ingot: 30, tube: 24 } },
  coach: { size: 3, in: [], out: null, rate: 0, use: 'log', solo: true, max: 3, rise: 0.7, top: 2, cost: { ingot: 14, tube: 12 } },
  harbor: { size: 3, in: [], out: null, rate: 0, use: 'log', solo: true, max: 3, rise: 0.7, top: 2.3, cost: { ingot: 20, tube: 16 } },
  rail: { size: 3, in: [], out: null, rate: 0, use: 'log', solo: true, max: 3, rise: 0.75, top: 3.1, cost: { ingot: 30, tube: 30 } },
  air: { size: 4, in: [], out: null, rate: 0, use: 'log', solo: true, max: 3, rise: 0.6, top: 2.8, cost: { ingot: 40, tube: 40 } },
  wonder: { size: 4, in: [], out: null, rate: 0, solo: true, top: 4.8, cost: { ingot: 40, tube: 40 } },
  station: { size: 3, in: [], out: null, rate: 0, use: 'log' },
  depot: { size: 3, in: [], out: null, rate: 0, use: 'log', solo: true, max: 3, rise: 0.85, top: 2.7, cost: { tube: 10 } },
  house: { size: 2, in: [], out: null, rate: 0, use: 'res' },
  hall: { size: 4, in: [], out: null, rate: 0 },
}
export const TPS = 20
/** 建物最高幾級；鎮公所的等級會再限制（hall.ts） */
export const MAXF = 5
/** 升到第 2、3、4、5 級各要幾根鋼管 */
export const LEVELS = [6, 6, 12, 18]
export const FLOOR_TUBES = LEVELS[0]!
export const HOUSE_INGOTS = 10
export const LOAD = 4
/** 纜車站造價（鋼管）、每側最多幾座、每站每種貨最多堆幾個、每節車廂載幾個、車速（格／秒）、每條線送的車廂與上限 */
export const STATION_TUBES = 10
export const MAXS = 3
/** 貨運站造價（鋼管）、第 1 級有幾輛貨車（每升一級多一輛）、一車載幾個 */
export const DEPOT_TUBES = 10
export const VANS = 2
export const VAN_LOAD = 12
export const DOCK = 24
export const CAB = 4
export const CABLE = 3
export const FREE_CABS = 2
export const MAX_CABS = 10
export const POWER = 1.2
export const LOAD_SEC = 1.6
export const WALK = 1.9
export const RIDE = 3.8
/** 這種建物最高能升到幾級。升級只會加高自己，不會變成別種建物 */
export const maxOf = (k: Kind): number => { const d = DEFS[k]; return d.solo ? d.max ?? 1 : k === 'house' || d.out ? MAXF : 1 }
/** 港站每升一級，一趟多載幾成 */
export const PORT_UP = 0.5
export const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1]

export const MARKS = USE_IDS.map((u) => USES[u].mark)
export const PORTS: readonly Port[] = ['coach', 'harbor', 'rail', 'air']
export const isMark = (k: Kind): k is Mark => (MARKS as Kind[]).includes(k)
export const isPort = (k: Kind): k is Port => (PORTS as readonly Kind[]).includes(k)
/** 只能蓋在河東岸的建物 */
export const LATE: readonly Kind[] = ['farm', 'inn', 'lab', 'depot', 'coach', 'harbor', 'rail', 'air', 'wonder']
