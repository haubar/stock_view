<template>
  <section class="insight-panel" v-if="data.length && lastRow">
    <div class="insight-header">
      <div>
        <strong>{{ periodLabel }}重點</strong>
        <span>以目前 {{ periodLabel }} K 資料計算</span>
      </div>
      <div class="trend-badge" :class="trendClass">{{ trendText }}</div>
    </div>

    <div class="insight-grid">
      <article class="insight-card">
        <div class="card-title">均線位置</div>
        <div class="ma-values">
          <div v-for="item in maItems" :key="item.n" class="ma-value-row">
            <span class="ma-name">MA{{ item.n }}</span>
            <span class="ma-number">{{ item.value == null ? '-' : item.value.toFixed(2) }}</span>
            <span v-if="item.distance != null" class="ma-distance" :class="diffClass(item.distance)">
              {{ formatPct(item.distance) }}
            </span>
          </div>
        </div>
      </article>

      <article class="insight-card">
        <div class="card-title">量價狀態</div>
        <div class="metric-row"><span>本期成交量</span><b>{{ formatVolume(lastRow.volume) }}</b></div>
        <div class="metric-row"><span>20期均量</span><b>{{ avgVolume ? formatVolume(avgVolume) : '-' }}</b></div>
        <div class="metric-row"><span>量比</span><b :class="volumeRatio >= 1.2 ? 'up' : volumeRatio <= 0.8 ? 'down' : ''">{{ volumeRatioText }}</b></div>
        <div class="metric-row"><span>振幅</span><b>{{ amplitudeText }}</b></div>
      </article>

      <article class="insight-card">
        <div class="card-title">區間表現</div>
        <div class="metric-row" v-for="item in returnItems" :key="item.label">
          <span>{{ item.label }}</span>
          <b :class="diffClass(item.value)">{{ item.value == null ? '-' : formatPct(item.value) }}</b>
        </div>
      </article>

      <article class="insight-card">
        <div class="card-title">高低位置</div>
        <template v-if="rangeInfo">
          <div class="metric-row"><span>{{ rangeLabel }}高點</span><b>{{ rangeInfo.high.toFixed(2) }}</b></div>
          <div class="metric-row"><span>{{ rangeLabel }}低點</span><b>{{ rangeInfo.low.toFixed(2) }}</b></div>
          <div class="range-track"><i :style="{ width: rangePercent + '%' }"></i></div>
          <div class="range-caption"><span>低</span><b>目前位於區間 {{ rangePercent.toFixed(0) }}%</b><span>高</span></div>
        </template>
        <div v-else class="no-data">資料不足</div>
      </article>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import {
  calcAverageVolume,
  calcLatestMA,
  calcPeriodChange,
  calcRangePosition,
  diffClass,
  formatVolume,
} from '../utils/chart.js'

const props = defineProps({
  data: { type: Array, default: () => [] },
  period: { type: String, default: 'D' },
})

const lastRow = computed(() => props.data[props.data.length - 1] ?? null)
const periodLabel = computed(() => ({ D: '日線', W: '週線', M: '月線' }[props.period] || '日線'))
const avgVolume = computed(() => calcAverageVolume(props.data, 20))
const volumeRatio = computed(() => {
  if (!avgVolume.value || !lastRow.value?.volume) return null
  return Number(lastRow.value.volume) / avgVolume.value
})
const volumeRatioText = computed(() => volumeRatio.value == null ? '-' : `${volumeRatio.value.toFixed(2)} 倍`)

const amplitudeText = computed(() => {
  const r = lastRow.value
  if (!r) return '-'
  const high = Number(r.high_price) || 0
  const low = Number(r.low_price) || 0
  const prevClose = (Number(r.close_price) || 0) - (Number(r.price_diff) || 0)
  if (!prevClose) return '-'
  return `${(((high - low) / prevClose) * 100).toFixed(2)}%`
})

const maItems = computed(() => [5, 10, 20, 60, 120].map(n => {
  const value = calcLatestMA(props.data, n)
  const close = Number(lastRow.value?.close_price) || 0
  const distance = value && close ? ((close - value) / value) * 100 : null
  return { n, value, distance }
}))

const trendText = computed(() => {
  const close = Number(lastRow.value?.close_price) || 0
  const ma5 = calcLatestMA(props.data, 5)
  const ma10 = calcLatestMA(props.data, 10)
  const ma20 = calcLatestMA(props.data, 20)
  const ma60 = calcLatestMA(props.data, 60)
  if (!ma20) return '資料累積中'
  if (ma5 && ma10 && ma60 && close > ma5 && ma5 > ma10 && ma10 > ma20 && ma20 > ma60) return '多頭排列'
  if (ma5 && ma10 && ma60 && close < ma5 && ma5 < ma10 && ma10 < ma20 && ma20 < ma60) return '空頭排列'
  if (close > ma20 && (!ma60 || close > ma60)) return '偏多震盪'
  if (close < ma20 && (!ma60 || close < ma60)) return '偏空震盪'
  return '盤整'
})
const trendClass = computed(() => trendText.value.includes('多') ? 'up' : trendText.value.includes('空') ? 'down' : 'flat')

const returnItems = computed(() => {
  const labels = props.period === 'D'
    ? [['5日', 5], ['20日', 20], ['60日', 60]]
    : props.period === 'W'
      ? [['5週', 5], ['20週', 20], ['52週', 52]]
      : [['3月', 3], ['6月', 6], ['12月', 12]]
  return labels.map(([label, n]) => ({ label, value: calcPeriodChange(props.data, n) }))
})

const rangePeriods = computed(() => props.period === 'D' ? 252 : props.period === 'W' ? 52 : 12)
const rangeLabel = computed(() => props.period === 'D' ? '52週' : props.period === 'W' ? '52週' : '12月')
const rangeInfo = computed(() => calcRangePosition(props.data, rangePeriods.value))
const rangePercent = computed(() => Math.max(0, Math.min(100, rangeInfo.value?.position ?? 0)))

function formatPct(value) {
  if (value == null || Number.isNaN(value)) return '-'
  return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`
}
</script>

<style scoped>
.insight-panel { flex-shrink: 0; background: var(--bg2); border-bottom: 1px solid var(--border); padding: 10px 18px 12px; }
.insight-header { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 9px; }
.insight-header strong { font-size: 13px; color: var(--text); }
.insight-header span { margin-left: 8px; font-size: 10px; color: var(--text3); }
.trend-badge { font-size: 11px; border: 1px solid var(--border); border-radius: 999px; padding: 3px 9px; background: var(--bg3); }
.insight-grid { display: grid; grid-template-columns: repeat(4, minmax(150px, 1fr)); gap: 8px; }
.insight-card { min-width: 0; background: var(--bg); border: 1px solid var(--border); border-radius: 8px; padding: 9px 11px; }
.card-title { font-size: 10px; color: var(--text3); letter-spacing: 1px; margin-bottom: 6px; }
.ma-values { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 10px; }
.ma-value-row { display: grid; grid-template-columns: 42px 1fr auto; gap: 5px; align-items: center; font-family: 'JetBrains Mono', monospace; font-size: 10px; }
.ma-name { color: var(--text2); }
.ma-number { color: var(--text); text-align: right; }
.ma-distance { min-width: 48px; text-align: right; }
.metric-row { min-height: 21px; display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 11px; color: var(--text2); }
.metric-row b { font-family: 'JetBrains Mono', monospace; font-size: 11px; color: var(--text); font-weight: 500; }
.metric-row b.up, .up { color: var(--red); }
.metric-row b.down, .down { color: var(--green); }
.flat { color: var(--text2); }
.range-track { height: 5px; background: var(--bg3); border-radius: 99px; overflow: hidden; margin: 5px 0 4px; }
.range-track i { display: block; height: 100%; background: var(--accent); border-radius: 99px; }
.range-caption { display: flex; justify-content: space-between; gap: 6px; font-size: 9px; color: var(--text3); }
.range-caption b { color: var(--text2); font-weight: 400; }
.no-data { color: var(--text3); font-size: 11px; padding: 8px 0; }
@media (max-width: 1100px) { .insight-grid { grid-template-columns: repeat(2, minmax(150px, 1fr)); } }
@media (max-width: 720px) { .insight-panel { padding: 8px 10px; } .insight-grid { grid-template-columns: 1fr; } .insight-header span { display: none; } }
</style>
