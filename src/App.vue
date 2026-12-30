<template>
  <div class="app">
    <div class="page-tabs">
      <button class="ptab" :class="{ active: activePage === 'chart' }" @click="activePage = 'chart'">📈 看盤</button>
      <button class="ptab" :class="{ active: activePage === 'validation' }" @click="activePage = 'validation'">🎯 預測驗證</button>
      <button class="ptab" :class="{ active: activePage === 'institution' }" @click="activePage = 'institution'">🏦 三大法人</button>
      <nav class="site-nav" aria-label="台股工具">
        <span class="site-nav-label">台股工具：</span>
        <a v-for="l in SITE_LINKS" :key="l.href" class="site-link" :href="l.href">{{ l.label }}</a>
      </nav>
    </div>

    <header class="header" v-show="activePage === 'chart'">
      <div class="logo">台股<span>／</span>個股分析</div>
      <div class="search-bar">
        <input v-model="searchQuery" placeholder="股票代號或名稱..." maxlength="10" @keydown.enter="doSearch" />
        <button class="btn" @click="doSearch">查詢</button>
      </div>
      <div class="period-tabs">
        <button
          v-for="p in periods"
          :key="p.value"
          class="tab"
          :class="{ active: currentPeriod === p.value }"
          @click="changePeriod(p.value)"
        >{{ p.label }}</button>
      </div>
    </header>

    <div class="main" v-show="activePage === 'chart'">
      <aside class="sidebar">
        <div class="sidebar-header">
          <span>自選清單</span>
          <button class="btn ghost small" @click="addCurrent">＋ 加入</button>
        </div>
        <div class="stock-list">
          <div v-if="!watchlist.length" class="empty-hint">查詢後可加入自選</div>
          <div
            v-for="s in watchlist"
            :key="s.id"
            class="stock-item"
            :class="{ active: currentStock?.id === s.id }"
            @click="selectStock(s.id)"
          >
            <div>
              <div class="stock-item-id">{{ s.id }}</div>
              <div class="stock-item-name">{{ s.name }}</div>
            </div>
            <div style="display:flex;flex-direction:column;align-items:flex-end;gap:2px;">
              <div class="stock-item-price" :class="diffClass(s.diff)">{{ s.price?.toFixed(2) ?? '-' }}</div>
              <button class="remove-btn" @click.stop="removeStock(s.id)">✕</button>
            </div>
          </div>
        </div>
      </aside>

      <div class="content">
        <div class="info-bar">
          <template v-if="currentStock && displayRow">
            <div class="info-name">
              <span class="id">{{ currentStock.id }}</span>
              <span class="name">{{ currentStock.name }}</span>
              <span class="period-chip">{{ currentPeriodLabel }}</span>
            </div>
            <div class="info-price" :class="diffClass(displayRow.price_diff)">{{ displayRow.close_price?.toFixed(2) ?? '-' }}</div>
            <div class="info-diff" :class="diffClass(displayRow.price_diff)">
              {{ (displayRow.price_diff ?? 0) >= 0 ? '▲' : '▼' }}
              {{ Math.abs(displayRow.price_diff ?? 0).toFixed(2) }} ({{ pctStr }})
            </div>
            <div class="info-stats">
              <div class="stat" v-for="s in statItems" :key="s.label">
                <span class="stat-label">{{ s.label }}</span>
                <span class="stat-value" :class="s.cls">{{ s.value }}</span>
              </div>
            </div>
          </template>
          <div v-else class="placeholder-hint"><span>📈</span> 請輸入股票代號開始查詢</div>
        </div>

        <div class="ma-bar" v-if="currentStock">
          <span class="ma-label">{{ currentPeriodLabel }}均線</span>
          <div
            v-for="n in [5,10,20,60,120]"
            :key="n"
            class="ma-toggle"
            :class="{ off: !maVisible[n] }"
            @click="toggleMA(n)"
          >
            <div class="ma-dot" :style="{ background: MA_COLORS[n] }"></div>
            <span>MA{{ n }}</span>
            <b>{{ maValues[n] == null ? '-' : maValues[n].toFixed(2) }}</b>
          </div>
        </div>

        <!-- 從 tw-daytrade 隔日沖卡片連過來：顯示當時的訊號與隔天實際怎麼走 -->
        <div class="nd-bar" v-if="ndActive">
          <div class="nd-head">
            <span class="nd-tag">隔日沖訊號</span>
            <span>{{ nd.date }} 收盤後產生 · <b :class="nd.side === 'long' ? 'up' : 'down'">{{ nd.side === 'long' ? '做多' : '放空' }}</b></span>
            <span v-if="nd.lo != null && nd.hi != null" class="nd-dim">T+1 開盤進場區間 {{ fmt(nd.lo) }}–{{ fmt(nd.hi) }}</span>
            <span v-if="nd.stopPct != null" class="nd-dim">停損：從進場價虧 {{ nd.stopPct }}%</span>
            <a class="nd-link" :href="nextdayCardUrl(ndCode)">回隔日沖卡片 →</a>
            <button class="remove-btn nd-close" title="關閉隔日沖標示" @click="closeNextday">✕</button>
          </div>
          <div class="nd-result">
            <template v-if="!ndOutcome?.nextRow">T+1 還沒有資料（隔天收盤後才會更新）。</template>
            <template v-else-if="ndJudge">
              T+1（{{ ndOutcome.nextRow.trade_date }}）開盤 <b>{{ fmt(ndOutcome.open) }}</b>
              <template v-if="ndJudge.inRange === true"><span class="nd-ok">在進場區間內</span></template>
              <template v-else-if="ndJudge.inRange === false"><span class="nd-dim">不在進場區間（照規則不進場）</span></template>
              ；收盤 <b>{{ fmt(ndOutcome.close) }}</b>，開盤進場到收盤
              <b :class="ndJudge.o2cPct > 0 ? 'up' : ndJudge.o2cPct < 0 ? 'down' : 'flat'">{{ ndJudge.o2cPct > 0 ? '賺' : ndJudge.o2cPct < 0 ? '賠' : '打平' }} {{ Math.abs(ndJudge.o2cPct).toFixed(2) }}%</b>
              <template v-if="ndJudge.stopped">，但盤中碰到停損價 {{ fmt(ndJudge.stopPrice) }}</template>。
              <span class="nd-dim">（只用日線估算、未扣成本；正式結果看隔日沖的驗證報表）</span>
            </template>
            <template v-else>T+1 資料不完整。</template>
          </div>
        </div>

        <StockInsightPanel
          v-if="status === 'loaded'"
          :data="aggregatedData"
          :period="currentPeriod"
        />

        <div class="chart-area">
          <template v-if="status === 'idle'">
            <div class="empty-state"><div class="icon">🕯️</div><p>查詢股票後顯示 K 線與投資分析資訊</p></div>
          </template>
          <template v-else-if="status === 'loading'">
            <div class="empty-state"><div class="spinner"></div><p>載入中...</p></div>
          </template>
          <template v-else-if="status === 'error'">
            <div class="empty-state"><div class="icon">⚠️</div><p>{{ errorMsg }}</p></div>
          </template>
          <template v-else>
            <div ref="chartRef" class="chart-inner"></div>
            <div ref="volRef" class="vol-inner"></div>
          </template>
        </div>
      </div>
    </div>

    <div class="page-validation" v-show="activePage === 'validation'">
      <ValidationView v-if="activePage === 'validation'" />
    </div>
    <div class="page-validation" v-show="activePage === 'institution'">
      <InstitutionView v-if="activePage === 'institution'" />
    </div>

    <transition name="toast">
      <div v-if="toastMsg" class="toast">{{ toastMsg }}</div>
    </transition>
  </div>
</template>

<script setup>
import { ref, computed, nextTick, onMounted } from 'vue'
import { fetchStockHistory } from './api/supabase.js'
import { aggregateData, calcLatestMA, formatVolume, diffClass } from './utils/chart.js'
import { useWatchlist } from './composables/useWatchlist.js'
import { useChart } from './composables/useChart.js'
import { judgeNextday, nextdayOutcome, parseNextdayParams } from './utils/nextday.js'
import { SITE_LINKS, nextdayCardUrl } from './utils/sites.js'
import ValidationView from './components/ValidationView.vue'
import InstitutionView from './components/InstitutionView.vue'
import StockInsightPanel from './components/StockInsightPanel.vue'

const activePage = ref('chart')
const searchQuery = ref('')
const currentStock = ref(null)
const currentPeriod = ref('D')
const rawData = ref([])
const status = ref('idle')
const errorMsg = ref('')
const toastMsg = ref('')
const chartRef = ref(null)
const volRef = ref(null)

const periods = [
  { label: '日線', value: 'D' },
  { label: '週線', value: 'W' },
  { label: '月線', value: 'M' },
]

const { watchlist, add, remove, refreshPrices } = useWatchlist()
const { maVisible, MA_COLORS, initCharts, setData, setNextday, toggleMA } = useChart()

// 隔日沖訊號（網址帶 nd、side 等參數時）；只套用在網址指定的那檔股票
const nd = ref(null)
const ndCode = ref(null)
const ndActive = computed(() => !!nd.value && status.value === 'loaded' && currentStock.value?.id === ndCode.value)
const ndOutcome = computed(() => (ndActive.value ? nextdayOutcome(rawData.value, nd.value.date) : null))
const ndJudge = computed(() => (ndActive.value ? judgeNextday(nd.value, ndOutcome.value) : null))
const fmt = (v) => (v == null ? '-' : Number(v).toFixed(2))

function ndOverlay() {
  if (!ndActive.value) return null
  const lines = []
  if (nd.value.lo != null) lines.push({ price: nd.value.lo, title: '進場下緣', color: '#8b90a0', dashed: true })
  if (nd.value.hi != null) lines.push({ price: nd.value.hi, title: '進場上緣', color: '#8b90a0', dashed: true })
  if (ndJudge.value?.stopPrice != null) lines.push({ price: ndJudge.value.stopPrice, title: '停損', color: '#fb923c', dashed: false })
  return { signalDate: ndOutcome.value?.signalRow?.trade_date ?? null, nextDate: ndOutcome.value?.nextRow?.trade_date ?? null, lines }
}

function closeNextday() {
  nd.value = null
  setNextday(null)
}

const aggregatedData = computed(() => aggregateData(rawData.value, currentPeriod.value))
const displayRow = computed(() => aggregatedData.value[aggregatedData.value.length - 1] ?? null)
const lastDailyRow = computed(() => rawData.value[rawData.value.length - 1] ?? null)
const currentPeriodLabel = computed(() => periods.find(p => p.value === currentPeriod.value)?.label ?? '日線')

const maValues = computed(() => {
  const result = {}
  ;[5, 10, 20, 60, 120].forEach(n => { result[n] = calcLatestMA(aggregatedData.value, n) })
  return result
})

const pctStr = computed(() => {
  const row = displayRow.value
  if (!row) return '-'
  const close = Number(row.close_price) || 0
  const diff = Number(row.price_diff) || 0
  const previousClose = close - diff
  if (!previousClose) return '-'
  return `${Math.abs((diff / previousClose) * 100).toFixed(2)}%`
})

const statItems = computed(() => {
  const r = displayRow.value
  if (!r) return []
  const periodUnit = currentPeriod.value === 'D' ? '日' : currentPeriod.value === 'W' ? '週' : '月'
  return [
    { label: '開盤', value: r.open_price?.toFixed(2) ?? '-', cls: '' },
    { label: '最高', value: r.high_price?.toFixed(2) ?? '-', cls: 'up' },
    { label: '最低', value: r.low_price?.toFixed(2) ?? '-', cls: 'down' },
    { label: '成交量', value: formatVolume(r.volume), cls: '' },
    { label: '本益比', value: lastDailyRow.value?.pe_ratio ?? '-', cls: '' },
    { label: 'K線筆數', value: aggregatedData.value.length + ' ' + periodUnit, cls: '' },
  ]
})

async function doSearch() {
  const kw = searchQuery.value.trim()
  if (!kw) return
  status.value = 'loading'
  try {
    const data = await fetchStockHistory(kw)
    if (!data || !data.length) {
      status.value = 'error'
      errorMsg.value = `查無「${kw}」的資料`
      return
    }
    rawData.value = data
    currentStock.value = { id: data[0].stock_id, name: data[0].stock_name }
    status.value = 'loaded'
    await nextTick()
    renderChart()
  } catch (e) {
    status.value = 'error'
    errorMsg.value = '連線失敗，請確認 Supabase 設定'
    console.error(e)
  }
}

async function selectStock(id) {
  searchQuery.value = id
  await doSearch()
}

async function changePeriod(p) {
  currentPeriod.value = p
  if (status.value === 'loaded') {
    await nextTick()
    renderChart()
  }
}

function renderChart() {
  if (!chartRef.value || !volRef.value) return
  initCharts(chartRef.value, volRef.value)
  setData(aggregatedData.value)
  setNextday(ndOverlay(), { daily: currentPeriod.value === 'D' })
}

function addCurrent() {
  if (!currentStock.value) { toast('請先查詢股票'); return }
  const ok = add(currentStock.value, lastDailyRow.value)
  toast(ok ? `✅ ${currentStock.value.id} 已加入自選` : '已在自選清單中')
}

function removeStock(id) {
  remove(id)
  toast('已移除')
}

let toastTimer = null
function toast(msg) {
  toastMsg.value = msg
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toastMsg.value = '' }, 2500)
}

function applyQueryParamStock() {
  const params = new URLSearchParams(window.location.search)
  const codeParam = params.get('code') || params.get('stock')
  if (codeParam) {
    nd.value = parseNextdayParams(window.location.search)
    ndCode.value = codeParam.trim()
    searchQuery.value = codeParam
    doSearch()
  }
}

onMounted(() => {
  refreshPrices()
  applyQueryParamStock()
})
</script>

<style>
@import url('https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@300;400;500;700&family=JetBrains+Mono:wght@400;600&display=swap');
:root {
  --bg: #0d0f14; --bg2: #13161e; --bg3: #1a1e2a;
  --border: #252836; --accent: #f0b429;
  --green: #26a69a; --red: #ef5350;
  --text: #e8eaf0; --text2: #8b90a0; --text3: #555a6e;
}
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
html, body, #app { height: 100%; }
.app { display: flex; flex-direction: column; height: 100vh; background: var(--bg); color: var(--text); font-family: 'Noto Sans TC', sans-serif; }
.header { background: var(--bg2); border-bottom: 1px solid var(--border); padding: 12px 20px; display: flex; align-items: center; gap: 16px; flex-wrap: wrap; flex-shrink: 0; }
.logo { font-family: 'JetBrains Mono', monospace; font-size: 18px; font-weight: 600; color: var(--accent); letter-spacing: 2px; white-space: nowrap; }
.logo span { color: var(--text2); font-weight: 400; }
.search-bar { display: flex; align-items: center; gap: 8px; background: var(--bg3); border: 1px solid var(--border); border-radius: 8px; padding: 6px 12px; flex: 1; max-width: 320px; }
.search-bar input { background: none; border: none; outline: none; color: var(--text); font-family: 'JetBrains Mono', monospace; font-size: 14px; width: 100%; }
.search-bar input::placeholder { color: var(--text3); }
.btn { background: var(--accent); color: #0d0f14; border: none; border-radius: 6px; padding: 7px 16px; font-family: 'Noto Sans TC', sans-serif; font-size: 13px; font-weight: 700; cursor: pointer; transition: opacity .15s; white-space: nowrap; }
.btn:hover { opacity: .85; }
.btn.ghost { background: var(--bg3); color: var(--text2); border: 1px solid var(--border); font-weight: 500; }
.btn.ghost:hover { border-color: var(--accent); color: var(--accent); }
.btn.small { padding: 3px 8px; font-size: 11px; }
.period-tabs { display: flex; gap: 4px; margin-left: auto; }
.tab { background: none; border: 1px solid var(--border); color: var(--text2); border-radius: 6px; padding: 5px 14px; font-size: 13px; cursor: pointer; font-family: 'Noto Sans TC', sans-serif; transition: all .15s; }
.tab.active { background: var(--accent); color: #0d0f14; border-color: var(--accent); font-weight: 700; }
.tab:hover:not(.active) { border-color: var(--accent); color: var(--accent); }
.main { display: flex; flex: 1; overflow: hidden; min-height: 0; }
.sidebar { width: 210px; background: var(--bg2); border-right: 1px solid var(--border); display: flex; flex-direction: column; flex-shrink: 0; overflow: hidden; }
.sidebar-header { padding: 10px 12px; border-bottom: 1px solid var(--border); display: flex; align-items: center; justify-content: space-between; flex-shrink: 0; }
.sidebar-header span { font-size: 11px; color: var(--text2); letter-spacing: 1px; text-transform: uppercase; }
.stock-list { flex: 1; overflow-y: auto; padding: 4px 0; }
.stock-list::-webkit-scrollbar { width: 3px; }
.stock-list::-webkit-scrollbar-thumb { background: var(--border); border-radius: 2px; }
.empty-hint { padding: 16px 12px; color: var(--text3); font-size: 12px; }
.stock-item { padding: 9px 12px; cursor: pointer; border-left: 3px solid transparent; display: flex; align-items: center; justify-content: space-between; transition: all .1s; }
.stock-item:hover { background: var(--bg3); border-left-color: var(--text3); }
.stock-item.active { background: var(--bg3); border-left-color: var(--accent); }
.stock-item-id { font-family: 'JetBrains Mono', monospace; font-size: 13px; font-weight: 600; color: var(--accent); }
.stock-item-name { font-size: 11px; color: var(--text2); margin-top: 2px; }
.stock-item-price { font-family: 'JetBrains Mono', monospace; font-size: 12px; }
.remove-btn { background: none; border: none; color: var(--text3); cursor: pointer; font-size: 10px; padding: 0 2px; }
.remove-btn:hover { color: var(--red); }
.content { flex: 1; display: flex; flex-direction: column; overflow: hidden; min-width: 0; }
.info-bar { background: var(--bg2); border-bottom: 1px solid var(--border); padding: 10px 18px; display: flex; align-items: center; gap: 20px; flex-wrap: wrap; flex-shrink: 0; min-height: 56px; }
.placeholder-hint { display: flex; align-items: center; gap: 8px; color: var(--text3); font-size: 13px; }
.info-name { display: flex; align-items: baseline; gap: 8px; }
.info-name .id { font-family: 'JetBrains Mono', monospace; font-size: 20px; font-weight: 600; color: var(--accent); }
.info-name .name { font-size: 14px; color: var(--text2); }
.period-chip { border: 1px solid var(--border); color: var(--text3); border-radius: 999px; padding: 1px 7px; font-size: 9px; }
.info-price { font-family: 'JetBrains Mono', monospace; font-size: 26px; font-weight: 600; }
.info-diff { font-family: 'JetBrains Mono', monospace; font-size: 13px; }
.info-stats { display: flex; gap: 18px; margin-left: auto; flex-wrap: wrap; }
.stat { display: flex; flex-direction: column; align-items: flex-end; }
.stat-label { font-size: 10px; color: var(--text3); letter-spacing: 1px; text-transform: uppercase; }
.stat-value { font-family: 'JetBrains Mono', monospace; font-size: 13px; margin-top: 2px; }
.up { color: var(--red); } .down { color: var(--green); } .flat { color: var(--text2); }
.ma-bar { background: var(--bg2); border-bottom: 1px solid var(--border); padding: 6px 18px; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; flex-shrink: 0; }
.ma-label { font-size: 11px; color: var(--text3); letter-spacing: 1px; }
.ma-toggle { display: flex; align-items: center; gap: 5px; cursor: pointer; padding: 3px 9px; border-radius: 5px; border: 1px solid var(--border); transition: all .12s; user-select: none; }
.ma-toggle:hover { background: var(--bg3); }
.ma-toggle.off { opacity: .3; }
.ma-dot { width: 9px; height: 9px; border-radius: 50%; flex-shrink: 0; }
.ma-toggle span { font-family: 'JetBrains Mono', monospace; font-size: 12px; color: var(--text); }
.ma-toggle b { font-family: 'JetBrains Mono', monospace; font-size: 10px; color: var(--text2); font-weight: 400; margin-left: 2px; }
.chart-area { flex: 1; display: flex; flex-direction: column; overflow: hidden; min-height: 240px; }
.chart-inner { flex: 1; min-height: 0; }
.vol-inner { height: 90px; border-top: 1px solid var(--border); flex-shrink: 0; }
.empty-state { display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; gap: 12px; color: var(--text3); }
.empty-state .icon { font-size: 44px; opacity: .4; }
.empty-state p { font-size: 14px; }
.spinner { width: 30px; height: 30px; border: 3px solid var(--border); border-top-color: var(--accent); border-radius: 50%; animation: spin .8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.toast { position: fixed; bottom: 24px; right: 24px; background: var(--bg3); border: 1px solid var(--border); color: var(--text); padding: 10px 18px; border-radius: 8px; font-size: 13px; z-index: 999; pointer-events: none; }
.toast-enter-active, .toast-leave-active { transition: all .25s; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(10px); }
.page-tabs { display: flex; flex-wrap: wrap; align-items: stretch; background: var(--bg); border-bottom: 1px solid var(--border); flex-shrink: 0; }
.site-nav { margin-left: auto; display: flex; align-items: center; gap: 2px; padding: 0 12px; border-left: 1px solid var(--border); }
.site-nav-label { color: var(--text3); font-size: 12px; margin-right: 4px; }
.site-link { color: var(--text2); text-decoration: none; font-size: 13px; padding: 4px 8px; border-radius: 4px; font-family: 'Noto Sans TC', sans-serif; transition: all .15s; }
.site-link::after { content: ' ↗'; font-size: 10px; opacity: .6; }
.site-link:hover { color: var(--accent); background: var(--bg2); text-decoration: underline; }
.ptab { background: none; border: none; border-bottom: 3px solid transparent; color: var(--text2); padding: 10px 24px; font-size: 14px; cursor: pointer; font-family: 'Noto Sans TC', sans-serif; transition: all .15s; }
.ptab:hover { color: var(--text); }
.ptab.active { color: var(--accent); border-bottom-color: var(--accent); font-weight: 700; }
.nd-bar { background: var(--bg2); border-bottom: 1px solid var(--border); padding: 8px 18px; font-size: 13px; flex-shrink: 0; }
.nd-head { display: flex; align-items: center; gap: 6px 14px; flex-wrap: wrap; }
.nd-tag { background: var(--accent); color: #0d0f14; border-radius: 4px; padding: 1px 7px; font-size: 11px; font-weight: 700; }
.nd-dim { color: var(--text2); }
.nd-ok { color: var(--accent); margin-left: 4px; }
.nd-link { margin-left: auto; color: var(--accent); text-decoration: none; font-size: 12px; white-space: nowrap; }
.nd-link:hover { text-decoration: underline; }
.nd-close { font-size: 12px; }
.nd-result { margin-top: 4px; line-height: 1.6; }
.nd-result b { font-family: 'JetBrains Mono', monospace; }
.page-validation { flex: 1; overflow: hidden; display: flex; flex-direction: column; min-height: 0; }
@media (max-width: 900px) {
  .info-stats { display: none; }
}
@media (max-width: 640px) {
  .sidebar { display: none; }
  .period-tabs { margin-left: 0; }
  .header { padding: 9px 10px; }
  .info-bar { padding: 8px 10px; gap: 10px; }
  .ma-bar { padding: 6px 10px; gap: 5px; }
  .ma-toggle { padding: 3px 6px; }
  .ma-toggle b { display: none; }
  .nd-bar { padding: 8px 10px; font-size: 12px; }
  .ptab { padding: 9px 12px; font-size: 12px; }
  .site-nav { flex-basis: 100%; margin-left: 0; border-left: none; border-top: 1px solid var(--border); padding: 3px 8px; }
  .site-nav-label { font-size: 11px; }
  .site-link { font-size: 12px; padding: 3px 7px; }
}
</style>
