import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TW_DAYTRADE_BASE_URL, SITE_LINKS, nextdayCardUrl } from '../src/utils/sites.js'

test('TW_DAYTRADE_BASE_URL 不帶結尾斜線', () => {
  assert.equal(TW_DAYTRADE_BASE_URL, 'https://tw-daytrade.netlify.app')
})

test('SITE_LINKS：首頁、隔日沖、驗證中心、飆股賭場', () => {
  assert.deepEqual(SITE_LINKS.map((l) => l.href), [
    'https://tw-daytrade.netlify.app/',
    'https://tw-daytrade.netlify.app/nextday.html',
    'https://tw-daytrade.netlify.app/validation.html',
    'https://tw-daytrade.netlify.app/surge.html',
  ])
})

test('nextdayCardUrl：帶卡片錨點', () => {
  assert.equal(nextdayCardUrl('2330'), 'https://tw-daytrade.netlify.app/nextday.html#nd-card-2330')
  assert.equal(nextdayCardUrl(' 00878 '), 'https://tw-daytrade.netlify.app/nextday.html#nd-card-00878')
  assert.equal(nextdayCardUrl(2451), 'https://tw-daytrade.netlify.app/nextday.html#nd-card-2451')
})

test('nextdayCardUrl：沒代號就只開清單，可換 base', () => {
  assert.equal(nextdayCardUrl(null), 'https://tw-daytrade.netlify.app/nextday.html')
  assert.equal(nextdayCardUrl(''), 'https://tw-daytrade.netlify.app/nextday.html')
  assert.equal(nextdayCardUrl('2330', 'http://localhost:8888'), 'http://localhost:8888/nextday.html#nd-card-2330')
})

test('CURRENT_SITE：導覽裡標成目前頁的 K 線圖表', async () => {
  const { CURRENT_SITE } = await import('../src/utils/sites.js')
  assert.equal(CURRENT_SITE.label, 'K 線圖表')
})
