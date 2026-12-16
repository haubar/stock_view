/**
 * 隔日沖訊號疊圖（tw-daytrade 的隔日沖卡片連過來時帶的參數）。
 *
 * 網址格式（nd 與 side 有效才顯示，其他選填）：
 *   ?code=2451&nd=2026-12-16&side=long&lo=238.5&hi=247.5&stop=3
 *   nd    訊號日（T，收盤後產生清單的那天）
 *   side  long 做多／short 放空
 *   lo/hi T+1 開盤進場區間（價格）
 *   stop  停損百分比（從進場價起算，例如 3 表示虧 3%）
 */

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const num = (v) => {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? n : null
}

/** 從 location.search 讀出隔日沖參數；不完整回 null。 */
export function parseNextdayParams(search) {
  const p = new URLSearchParams(search ?? '')
  const date = p.get('nd')
  const side = p.get('side')
  if (!date || !DATE_RE.test(date) || (side !== 'long' && side !== 'short')) return null
  let lo = num(p.get('lo'))
  let hi = num(p.get('hi'))
  if (lo != null && hi != null && lo > hi) [lo, hi] = [hi, lo]
  const stopPct = num(p.get('stop'))
  return { date, side, lo, hi, stopPct: stopPct != null && stopPct < 50 ? stopPct : null }
}

const r2 = (v) => Math.round(v * 100) / 100

/**
 * 從日線找出訊號日（T）與之後第一個交易日（T+1）。rows 依日期升冪。
 * @returns {{ signalRow, nextRow, open?, close? } | null}
 */
export function nextdayOutcome(rows, nd) {
  if (!nd || !rows?.length) return null
  const signalRow = rows.find((r) => r.trade_date === nd) ?? null
  const nextRow = rows.find((r) => r.trade_date > nd) ?? null
  if (!nextRow) return { signalRow, nextRow: null }
  const open = Number(nextRow.open_price)
  const close = Number(nextRow.close_price)
  if (!(open > 0) || !(close > 0)) return { signalRow, nextRow }
  return { signalRow, nextRow, open, close }
}

/**
 * 依參數判斷 T+1 的結果。只有日線、沒有盤中資料，是保守近似（與 tw-daytrade 驗證報表相同假設）：
 * 進場用開盤價，停損看當天最低（做多）／最高（放空）有沒有碰到。
 * - inRange：開盤是否在進場區間（沒給區間回 null）
 * - stopPrice：用開盤價進場算出的停損價
 * - stopped：當天有沒有碰到停損
 * - o2cPct：開盤到收盤的報酬，做多收高為正、放空收低為正，未扣成本
 */
export function judgeNextday(params, outcome) {
  if (!params || !outcome?.open) return null
  const { side, lo, hi, stopPct } = params
  const { open, close, nextRow } = outcome
  const long = side === 'long'
  const inRange = lo != null && hi != null ? open >= lo && open <= hi : null
  const stopPrice = stopPct != null ? r2(open * (1 + (long ? -stopPct : stopPct) / 100)) : null
  const high = Number(nextRow.high_price)
  const low = Number(nextRow.low_price)
  let stopped = null
  if (stopPrice != null) stopped = long ? low > 0 && low <= stopPrice : high > 0 && high >= stopPrice
  const o2cPct = r2(((long ? close - open : open - close) / open) * 100)
  return { inRange, stopPrice, stopped, o2cPct }
}
