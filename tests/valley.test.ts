import { test } from 'vitest'
import assert from 'node:assert/strict'
import { Sim, type Save } from '../src/sim/sim'
import { idx } from '../src/sim/map'
import legacy from './fixtures/valley-v9.json'

test('V9 migration keeps stock and requires authorization', () => {
  const s = Sim.load(legacy as Save)
  assert.equal(s.valley.auto,false)
  assert.equal(s.stock.tube,6)
  assert.equal(s.save().ver,10)
})
for (const cargo of ['market','repair'] as const) test('valley round trip '+cargo, () => {
  let s = Sim.fresh()
  s.order=3
  s.tier=2
  assert.equal(s.place('bike',8,14),null)
  s.carriers[0]!.bike=true
  const path=s.plan(idx(8,14),idx(18,22))!
  assert.equal(s.townRoad(path.slice(0,2)),false)
  assert.equal(s.townRoad(path),true)
  assert.equal(s.valley.depart(s,'bank'),false)
  s.addRoad(path)
  s.valley.rack=3
  assert.equal(s.valley.depart(s,'hill'),false)
  assert.ok(s.valley.depart(s,'bank'))
  assert.equal(s.valley.depart(s,'bank'),false)
  const advance=(n:number)=>{for(let i=0;i<n;i++) s.step()}
  advance(40)
  assert.equal(s.delRoad([path[2]!]),1)
  const left=s.valley.left
  advance(80)
  assert.equal(s.valley.left,left)
  for(let i=0;i<10;i++) s=Sim.load(JSON.parse(JSON.stringify(s.save())))
  assert.equal(s.stock.tube+s.valley.tubes,6)
  s.addRoad(path)
  advance(600)
  assert.ok(s.valley.take(cargo))
  assert.equal(s.valley.take(cargo),false)
  advance(650)
  assert.ok(s.valley[cargo])
  assert.equal(s.valley.ticket,null)
  assert.equal(s.stock.tube+s.valley.exported,6)
  s.valley.auto=true
  advance(1250)
  assert.equal(s.valley.runs,1)
  assert.equal(s.valley.food,cargo==='market'?2:0)
  assert.equal(Sim.load(s.save()).valley.ticket?.cargo,cargo)
  s.valley.auto=false
  advance(1250)
  s.valley.rack=2
  assert.ok(s.valley.depart(s,"hill"))
  advance(410)
  assert.equal(s.valley.take(cargo),false)
  assert.ok(s.valley.take(cargo==="market"?"repair":"market"))
  advance(410)
  assert.ok(s.valley.market && s.valley.repair)
  assert.equal(s.valley.exported,4)
})
