import { Sim } from './sim'
import { idx } from './map'

export function valleyTrial() {
  const s = Sim.fresh()
  s.order = 3
  s.tier = 2
  s.hire(2)
  s.place('bike', 8, 14)
  s.addRoad(s.plan(idx(8,14), idx(18,22))!)
  s.carriers[0]!.bike = true
  s.made.bike = 1
  s.got = 1
  s.ev = []
  return s
}
