<script setup>
// 台股工具共用導覽：樣式照 tw-daytrade 的 src/components/SiteNav.vue（圓角膠囊、目前頁填色加粗、
// 最後一項前面一條細分隔線）。這裡的「目前頁」是 K 線圖表自己，另外四項連回 tw-daytrade。
import { CURRENT_SITE, SITE_LINKS } from '../utils/sites.js'
</script>

<template>
  <nav class="site-nav" aria-label="台股工具">
    <ul class="site-nav-list">
      <li v-for="l in SITE_LINKS" :key="l.href">
        <a class="site-nav-item" :href="l.href">{{ l.label }}</a>
      </li>
      <li class="is-ext">
        <span class="site-nav-item is-current" aria-current="page">{{ CURRENT_SITE.label }}</span>
      </li>
    </ul>
  </nav>
</template>

<style scoped>
.site-nav { overflow-x: auto; scrollbar-width: none; -webkit-overflow-scrolling: touch; color: var(--text); }
.site-nav::-webkit-scrollbar { display: none; }
.site-nav-list {
  display: inline-flex; align-items: center; gap: 2px; margin: 0; padding: 3px; list-style: none;
  border-radius: 999px; white-space: nowrap;
  background: color-mix(in srgb, currentColor 6%, transparent);
  border: 1px solid color-mix(in srgb, currentColor 14%, transparent);
  font-size: 0.875rem; line-height: 1.4; font-family: 'Noto Sans TC', sans-serif;
}
.site-nav-list li { display: flex; }
.site-nav-list li.is-ext { margin-left: 4px; padding-left: 6px; border-left: 1px solid color-mix(in srgb, currentColor 18%, transparent); }
.site-nav-item {
  display: inline-flex; align-items: center; padding: 5px 13px; border-radius: 999px;
  color: inherit; text-decoration: none; opacity: 0.72;
  transition: background-color 0.15s, opacity 0.15s;
}
a.site-nav-item:hover { opacity: 1; background: color-mix(in srgb, currentColor 10%, transparent); }
a.site-nav-item:focus-visible { opacity: 1; outline: 2px solid currentColor; outline-offset: 1px; }
.site-nav-item.is-current {
  opacity: 1; font-weight: 700;
  background: color-mix(in srgb, currentColor 16%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, currentColor 22%, transparent);
}
@media (max-width: 420px) {
  .site-nav-list { font-size: 0.84rem; }
  .site-nav-item { padding: 5px 9px; }
  .site-nav-list li.is-ext { margin-left: 2px; padding-left: 3px; }
}
</style>
