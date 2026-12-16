import { test } from 'node:test'
import assert from 'node:assert/strict'
import { judgeNextday, nextdayOutcome, parseNextdayParams } from '../src/utils/nextday.js'

test('parseNextdayParams：完整參數', () => {
  assert.deepEqual(parseNextdayParams('?code=2451&nd=2026-12-16&side=long&lo=238.5&hi=247.5&stop=3'), {
    date: '2026-12-16', side: 'long', lo: 238.5, hi: 247.5, stopPct: 3,
  })
})

test('parseNextdayParams：缺日期或方向就不顯示，區間顛倒會調整，怪值忽略', () => {
  assert.equal(parseNextdayParams('?code=2451'), null)
  assert.equal(parseNextdayParams('?nd=2026-12-16'), null)
  assert.equal(parseNextdayParams('?nd=12/16&side=long'), null)
  assert.equal(parseNextdayParams('?nd=2026-12-16&side=buy'), null)
  assert.deepEqual(parseNextdayParams('?nd=2026-12-16&side=short&lo=50&hi=40&stop=abc'), {
    date: '2026-12-16', side: 'short', lo: 40, hi: 50, stopPct: null,
  })
  assert.equal(parseNextdayParams('?nd=2026-12-16&side=long&stop=80').stopPct, null)
  assert.equal(parseNextdayParams(null), null)
})

const rows = [
  { trade_date: '2026-12-15', open_price: 100, high_price: 101, low_price: 99, close_price: 100 },
  { trade_date: '2026-12-16', open_price: 101, high_price: 110, low_price: 100, close_price: 110 },
  { trade_date: '2026-12-17', open_price: 112, high_price: 115, low_price: 108, close_price: 114 },
]

test('nextdayOutcome：找訊號日與之後第一個交易日', () => {
  const o = nextdayOutcome(rows, '2026-12-16')
  assert.equal(o.signalRow.trade_date, '2026-12-16')
  assert.equal(o.nextRow.trade_date, '2026-12-17')
  assert.equal(o.open, 112)
  assert.equal(o.close, 114)
  assert.equal(nextdayOutcome(rows, '2026-12-17').nextRow, null)
  assert.equal(nextdayOutcome([], '2026-12-16'), null)
  assert.equal(nextdayOutcome(rows, '2026-12-14').nextRow.trade_date, '2026-12-15')
})

test('judgeNextday：做多', () => {
  const j = judgeNextday({ side: 'long', lo: 108.9, hi: 113.3, stopPct: 3 }, nextdayOutcome(rows, '2026-12-16'))
  assert.equal(j.inRange, true)
  assert.equal(j.stopPrice, 108.64)
  assert.equal(j.stopped, true) // 最低 108 碰到 108.64
  assert.equal(j.o2cPct, 1.79)
})

test('judgeNextday：放空方向相反，沒給區間 inRange 為 null', () => {
  const j = judgeNextday({ side: 'short', lo: null, hi: null, stopPct: 3 }, nextdayOutcome(rows, '2026-12-16'))
  assert.equal(j.inRange, null)
  assert.equal(j.stopPrice, 115.36)
  assert.equal(j.stopped, false) // 最高 115 沒碰到 115.36
  assert.equal(j.o2cPct, -1.79)
  assert.equal(judgeNextday({ side: 'long' }, { nextRow: null }), null)
})
