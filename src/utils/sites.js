// 站群網址集中放這裡：stock_view 與 tw-daytrade（首頁、隔日沖、驗證中心、飆股賭場）互相連結
export const TW_DAYTRADE_BASE_URL = 'https://tw-daytrade.netlify.app'

export const SITE_LINKS = [
  { label: '首頁', href: `${TW_DAYTRADE_BASE_URL}/` },
  { label: '隔日沖', href: `${TW_DAYTRADE_BASE_URL}/nextday.html` },
  { label: '驗證中心', href: `${TW_DAYTRADE_BASE_URL}/validation.html` },
  { label: '飆股賭場', href: `${TW_DAYTRADE_BASE_URL}/surge.html` },
]

// 這個站自己（導覽裡標成目前頁，不是連結）
export const CURRENT_SITE = { label: 'K 線圖表' }

// 隔日沖頁讀 #nd-card-代號 會捲到那張卡片；卡片不在當天清單時就只是打開清單
export function nextdayCardUrl(code, base = TW_DAYTRADE_BASE_URL) {
  const page = `${base}/nextday.html`
  const c = code == null ? '' : String(code).trim()
  return c ? `${page}#nd-card-${encodeURIComponent(c)}` : page
}
