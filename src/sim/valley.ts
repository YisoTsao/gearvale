import type { Sim, Carrier } from './sim'
import { TPS } from './data'

export type Cargo = 'market' | 'repair'
export type Road = 'bank' | 'hill'
export type Leg = 'ready' | 'out' | 'choose' | 'back' | 'service'
export class Valley {
  leg: Leg = 'ready'
  rack: 2 | 3 = 2
  route: Road = 'bank'
  cargo: Cargo | null = null
  market = false
  repair = false
  auto = false
  left = 0
  runs = 0
  tubes = 0
  exported = 0
  food = 0
  ticket: { shop: number; road: Road; tick: number; cargo: Cargo } | null = null
  shop = 0
  private driver?: Carrier
  save() {
    const { driver, ...state } = this
    return structuredClone(state)
  }
  station(s: Sim) {
    return [...s.blds.values()].find(b => b.floors.includes('bike') && s.joined(b, s.hall))
  }
  depart(s: Sim, road: Road) {
    if (this.leg !== 'ready' || this.market && this.repair || !s.geo.home || s.order < 3 ||
        this.rack === 3 && road === 'hill' || s.stock.tube < 2 || !s.carriers.some(c => c.bike && !c.post)) return false
    const b = this.station(s)
    if (!b) return false
    this.shop = b.id
    this.route = road
    s.stock.tube -= 2
    this.tubes = 2
    this.leg = 'out'
    this.left = TPS * (road === 'bank' ? 30 : 20)
    return true
  }
  take(cargo: Cargo) {
    if (this.leg !== 'choose' || this[cargo]) return false
    this.cargo = cargo
    this.left = TPS * (this.route === 'bank' ? 30 : 20)
    this.leg = 'back'
    return true
  }
  step(s: Sim) {
    if (this.leg === 'ready') {
      this.driver = undefined
      if (!this.auto || !this.cargo || s.tick % TPS) return
      if (this.market && s.stock.food + s.hall.inc.food + this.rack > s.store('food')) return
      const b = this.station(s)
      if (!b) return
      this.shop = b.id
      this.leg = 'service'
      this.left = TPS * ((this.route === 'bank' ? 60 : 40) - (this.repair ? 10 : 0))
    }
    const b = s.blds.get(this.shop)
    if (!b || !b.floors.includes('bike') || !s.joined(b, s.hall)) {
      this.driver = undefined
      this.shop = this.station(s)?.id ?? 0
      return
    }
    if (!this.driver || !s.carriers.includes(this.driver) || this.driver.post || !this.driver.bike || this.driver.st !== 'idle')
      this.driver = s.carriers.find(c => c.bike && !c.post && c.st === 'idle')
    if (!this.driver || this.leg === 'choose' || --this.left > 0) return
    if (this.leg === 'out') {
      this.exported += this.tubes
      s.used('tube', this.tubes)
      this.tubes = 0
      this.leg = 'choose'
      return
    }
    if (this.leg === 'back' && this.cargo) this[this.cargo] = true
    if (this.leg === 'service' && this.cargo) {
      this.runs++
      if (this.market) {
        const qty = this.rack
        if (s.stock.food + s.hall.inc.food + qty > s.store('food')) {
          this.runs--
          this.driver = undefined
          this.leg = 'ready'
          this.left = 0
          return
        }
        s.stock.food += qty
        this.food += qty
        s.ev.push({t:'got',item:'food',n:qty})
      }
      this.ticket ??= { shop: b.id, road: this.route, tick: s.tick, cargo: this.market ? 'market' : 'repair' }
    }
    this.driver = undefined
    this.leg = 'ready'
  }
  holds(c: Carrier) { return this.driver === c }
  get progress() {
    if (this.leg === 'ready') return 0
    if (this.leg === 'choose') return 1
    const seconds = this.route === 'bank' ? 30 : 20
    const duration = this.leg === 'service' ? 2*seconds - (this.repair ? 10 : 0) : seconds
    return Math.max(0, 1-this.left/(TPS*duration))
  }
  get waiting() { return !this.driver && this.leg !== 'ready' && this.leg !== 'choose' }
}
