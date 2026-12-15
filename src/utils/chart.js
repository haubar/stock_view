/**
 * 日線資料聚合成週/月。
 * 週/月漲跌以「前一期收盤」為基準，避免跳空時把開盤價誤當漲跌基準。
 */
export function aggregateData(data, period) {
  if (period === 'D') return normalizeDailyDiff(data)

  const groups = {}
  data.forEach(row => {
    const d = new Date(`${row.trade_date}T00:00:00`)
    let key
    if (period === 'W') {
      const day = d.getDay() || 7
      const mon = new Date(d)
      mon.setDate(d.getDate() - day + 1)
      key = toLocalDateKey(mon)
    } else {
      key = row.trade_date.slice(0, 7) + '-01'
    }
    if (!groups[key]) groups[key] = []
    groups[key].push(row)
  })

  const result = Object.entries(groups)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, rows]) => ({
      trade_date: key,
      stock_id: rows[0].stock_id,
      stock_name: rows[0].stock_name,
      open_price: rows[0].open_price,
      high_price: Math.max(...rows.map(r => Number(r.high_price) || 0)),
      low_price: Math.min(...rows.map(r => Number(r.low_price)).filter(v => v > 0)),
      close_price: rows[rows.length - 1].close_price,
      volume: rows.reduce((s, r) => s + (Number(r.volume) || 0), 0),
      pe_ratio: rows[rows.length - 1].pe_ratio,
    }))

  return result.map((row, index) => {
    const prevClose = index > 0 ? Number(result[index - 1].close_price) || 0 : 0
    const close = Number(row.close_price) || 0
    return {
      ...row,
      price_diff: prevClose ? close - prevClose : 0,
    }
  })
}

function toLocalDateKey(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** 計算 N 期均線資料 */
export function calcMA(data, n) {
  const result = []
  for (let i = n - 1; i < data.length; i++) {
    const slice = data.slice(i - n + 1, i + 1)
    const avg = slice.reduce((s, r) => s + (Number(r.close_price) || 0), 0) / n
    result.push({ time: data[i].trade_date, value: Number(avg.toFixed(2)) })
  }
  return result
}

/** 取得最新 N 期均線數值 */
export function calcLatestMA(data, n) {
  if (!data?.length || data.length < n) return null
  const slice = data.slice(-n)
  const avg = slice.reduce((s, r) => s + (Number(r.close_price) || 0), 0) / n
  return Number(avg.toFixed(2))
}

export function calcAverageVolume(data, n = 20) {
  if (!data?.length) return null
  const slice = data.slice(-Math.min(n, data.length))
  const avg = slice.reduce((s, r) => s + (Number(r.volume) || 0), 0) / slice.length
  return avg || null
}

export function calcPeriodChange(data, periods) {
  if (!data?.length || data.length <= periods) return null
  const current = Number(data[data.length - 1].close_price) || 0
  const previous = Number(data[data.length - 1 - periods].close_price) || 0
  if (!previous) return null
  return ((current - previous) / previous) * 100
}

export function calcRangePosition(data, periods) {
  if (!data?.length) return null
  const slice = data.slice(-Math.min(periods, data.length))
  const highs = slice.map(r => Number(r.high_price) || 0).filter(Boolean)
  const lows = slice.map(r => Number(r.low_price) || 0).filter(Boolean)
  if (!highs.length || !lows.length) return null
  const high = Math.max(...highs)
  const low = Math.min(...lows)
  const close = Number(slice[slice.length - 1].close_price) || 0
  const position = high === low ? 50 : ((close - low) / (high - low)) * 100
  return { high, low, close, position }
}

/** 格式化成交量（張） */
export function formatVolume(v) {
  if (!v) return '-'
  const zhang = Math.round(v / 1000)
  return zhang >= 10000
    ? (zhang / 10000).toFixed(2) + ' 萬張'
    : zhang.toLocaleString() + ' 張'
}

/** 漲跌方向 class */
export function diffClass(diff) {
  if (diff > 0) return 'up'
  if (diff < 0) return 'down'
  return 'flat'
}

/**
 * 資料庫的 price_diff 沒有正負號（跌也存成正數，有時是 null）。
 * 方向用「今天收盤 vs 前一筆收盤」決定；幅度沿用 price_diff（除權息日以參考價為準），
 * price_diff 是 null 時直接用兩天收盤相減。
 */
export function signedDiff(row, prevRow) {
  const close = Number(row?.close_price)
  const prevClose = Number(prevRow?.close_price)
  const raw = row?.price_diff == null ? null : Math.abs(Number(row.price_diff))
  if (!Number.isFinite(close) || !Number.isFinite(prevClose) || !prevClose) return raw ?? 0
  const delta = close - prevClose
  if (delta === 0) return 0
  return Math.sign(delta) * (raw ?? Math.abs(delta))
}

/** 日線（依日期升冪）逐筆修正 price_diff 正負號 */
export function normalizeDailyDiff(data) {
  return data.map((row, i) => ({ ...row, price_diff: i > 0 ? signedDiff(row, data[i - 1]) : (row.price_diff ?? 0) }))
}
