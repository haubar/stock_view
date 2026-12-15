import { signedDiff } from '../utils/chart.js'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY

const headers = {
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
}

/**
 * 查詢單一股票的所有歷史資料
 * 自動判斷輸入是股號（純數字）還是股名（文字）
 */
export async function fetchStockHistory(keyword) {
  const kw = keyword.trim()
  const isId = /^\d+$/.test(kw)

  // 股號：精確匹配。股名：先找名稱完全相同的；沒有才模糊搜尋，並取名稱最短（最接近）的一檔，
  // 避免輸入「南亞」卻拿到「南亞科」。
  const lookup = async (filter, limit) => {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/stock_daily?${filter}&order=trade_date.desc&limit=${limit}&select=stock_id,stock_name`,
      { headers },
    )
    if (!res.ok) throw new Error(`Supabase error: ${res.status}`)
    return res.json()
  }

  let found
  if (isId) {
    found = await lookup(`stock_id=eq.${encodeURIComponent(kw)}`, 1)
  } else {
    found = await lookup(`stock_name=eq.${encodeURIComponent(kw)}`, 1)
    if (!found.length) {
      const candidates = await lookup(`stock_name=ilike.*${encodeURIComponent(kw)}*`, 200)
      const byId = new Map(candidates.map(r => [r.stock_id, r]))
      found = [...byId.values()].sort((a, b) =>
        a.stock_name.length - b.stock_name.length ||
        Number(!a.stock_name.startsWith(kw)) - Number(!b.stock_name.startsWith(kw)) ||
        a.stock_id.localeCompare(b.stock_id))
    }
  }

  if (!found || !found.length) return []

  // 用找到的 stock_id 撈完整歷史
  const stockId = found[0].stock_id
  const url =
    `${SUPABASE_URL}/rest/v1/stock_daily` +
    `?stock_id=eq.${encodeURIComponent(stockId)}` +
    `&order=trade_date.asc` +
    `&select=trade_date,stock_id,stock_name,open_price,high_price,low_price,close_price,volume,price_diff,pe_ratio`

  const res = await fetch(url, { headers })
  if (!res.ok) throw new Error(`Supabase error: ${res.status}`)
  return res.json()
}


/**
 * 查詢最新一天所有股票（用於自選清單更新報價）
 */
export async function fetchLatestPrices(stockIds) {
  if (!stockIds.length) return []
  const inList = stockIds.map(id => `"${id}"`).join(',')
  const url =
    `${SUPABASE_URL}/rest/v1/stock_daily` +
    `?stock_id=in.(${inList})` +
    `&order=trade_date.desc` +
    `&select=trade_date,stock_id,stock_name,close_price,price_diff`

  const res = await fetch(url, { headers })
  if (!res.ok) throw new Error(`Supabase error: ${res.status}`)
  const all = await res.json()

  // 每支股票取最新兩筆，用前一天收盤修正 price_diff 的正負號（資料庫存的是絕對值）
  const map = {}
  all.forEach(r => {
    const m = map[r.stock_id] || (map[r.stock_id] = [])
    if (m.length < 2) m.push(r)
  })
  return Object.values(map).map(([latest, prev]) => ({
    ...latest,
    price_diff: prev ? signedDiff(latest, prev) : latest.price_diff,
  }))
}


/**
 * 撈指定日期的所有預測驗證結果
 */
export async function fetchValidationByDate(date) {
  const url =
    `${SUPABASE_URL}/rest/v1/stock_validation` +
    `?trade_date=eq.${date}` +
    `&order=stock_id.asc` +
    `&select=*`
  const res = await fetch(url, { headers })
  if (!res.ok) throw new Error(`Supabase error: ${res.status}`)
  return res.json()
}

/**
 * 撈所有日期的勝率統計（用於趨勢折線圖）
 */
export async function fetchValidationStats() {
  const url =
    `${SUPABASE_URL}/rest/v1/stock_validation` +
    `?order=trade_date.desc` +
    `&select=trade_date,short_result,mid_result,long_result,kd_result,macd_result`
  const res = await fetch(url, { headers })
  if (!res.ok) throw new Error(`Supabase error: ${res.status}`)
  return res.json()
}