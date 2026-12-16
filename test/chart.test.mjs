import { test } from 'node:test'
import assert from 'node:assert/strict'
import { aggregateData, calcLatestMA, formatVolume, signedDiff } from '../src/utils/chart.js'

test('signedDiff：資料庫的 price_diff 沒有正負號，方向看前一日收盤', () => {
  assert.equal(signedDiff({ close_price: 95, price_diff: 5 }, { close_price: 100 }), -5)
  assert.equal(signedDiff({ close_price: 105, price_diff: 5 }, { close_price: 100 }), 5)
  assert.equal(signedDiff({ close_price: 105, price_diff: null }, { close_price: 100 }), 5)
  assert.equal(signedDiff({ close_price: 100, price_diff: 3 }, { close_price: 100 }), 0)
})

test('aggregateData：週線以前一週收盤算漲跌', () => {
  const daily = [
    { trade_date: '2026-12-07', open_price: 10, high_price: 11, low_price: 9, close_price: 10, volume: 1000 },
    { trade_date: '2026-12-11', open_price: 10, high_price: 12, low_price: 10, close_price: 11, volume: 2000 },
    { trade_date: '2026-12-14', open_price: 11, high_price: 13, low_price: 11, close_price: 12, volume: 3000 },
  ]
  const w = aggregateData(daily, 'W')
  assert.deepEqual(w.map((r) => r.trade_date), ['2026-12-07', '2026-12-14'])
  assert.equal(w[0].high_price, 12)
  assert.equal(w[0].volume, 3000)
  assert.equal(w[1].price_diff, 1)
})

test('calcLatestMA 與 formatVolume', () => {
  const d = [1, 2, 3, 4, 5].map((c) => ({ close_price: c }))
  assert.equal(calcLatestMA(d, 5), 3)
  assert.equal(calcLatestMA(d, 6), null)
  assert.equal(formatVolume(1234000), '1,234 張')
  assert.equal(formatVolume(123450000), '12.35 萬張')
  assert.equal(formatVolume(0), '-')
})
