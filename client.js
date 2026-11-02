window.__ModuleLoader__.load({
  id: '@hihanley/dsh-token-stats',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const API = '/token-stats/api'

    /* ------------------------------------------------------------ locale */

    const DICT = {
      en: {
        title: 'Token Stats',
        subtitle: 'Usage, speed and first-token latency across all sessions',
        refresh: 'Refresh',
        refreshing: 'Refreshing…',
        updated: 'Updated {time}',
        summaryHint: 'Current period summary',
        since: 'since {date}',
        loading: 'Collecting usage from session logs…',
        retry: 'Retry',
        errorTitle: 'Statistics unavailable',
        stale: 'Showing the last snapshot: {message}',
        tabs: { day: 'Day', week: 'Week', month: 'Month', year: 'Year' },
        windowHint: { day: 'last {n} days', week: 'last {n} weeks', month: 'last {n} months', year: 'last {n} years' },
        periodName: { day: 'Today', week: 'This week', month: 'This month', year: 'This year' },
        usageTitle: 'Token Usage',
        cacheHit: 'Cache hit',
        uncachedInput: 'Uncached input',
        cacheRead: 'Cache read',
        cacheWrite: 'Cache write',
        output: 'Output',
        tps: 'Output speed',
        tpsUnit: 'tok/s',
        ttft: 'First-token avg',
        decodeTokens: 'Decoded tokens',
        decodeTime: 'Decode time',
        timedSteps: 'Timed steps',
        modelTime: 'Model time',
        trendTitle: 'Trend',
        peak: 'Peak {value}',
        legendCache: 'Cache read',
        legendUncached: 'Uncached',
        legendOutput: 'Output',
        breakdownTitle: 'Breakdown',
        colPeriod: 'Period',
        colTotal: 'Total',
        colCacheHit: 'Cache hit',
        colUncached: 'Uncached',
        colCacheRead: 'Cache read',
        colOutput: 'Output',
        colTps: 'TPS',
        colTtft: 'TTFT',
        allTime: 'All time',
        allTimeLine: 'All time {total} tok · cache hit {hit} · {sessions}',
        sessions: '{n} sessions',
        skipped: '{n} skipped',
        generated: 'Snapshot {time}',
        empty: 'No token usage recorded yet. Start a conversation and come back.',
        note: 'Figures are folded from local session logs with the same accounting as the session usage card.',
        providerLabel: 'Provider',
        allProviders: 'All',
        byProviderTitle: 'By provider',
        colProvider: 'Provider',
        colModel: 'Model',
        colShare: 'Share',
        unknownProvider: 'Unknown',
        providerEmpty: 'No usage in this period.',
        tok: 'tok',
      },
      zh: {
        title: 'Token 统计',
        subtitle: '跨全部会话的用量、速度与首 Token 延迟',
        refresh: '刷新',
        refreshing: '刷新中…',
        updated: '更新于 {time}',
        summaryHint: '当前周期汇总',
        since: '{date} 起',
        loading: '正在从会话日志统计…',
        retry: '重试',
        errorTitle: '统计不可用',
        stale: '当前展示上次快照：{message}',
        tabs: { day: '日', week: '周', month: '月', year: '年' },
        windowHint: { day: '近 {n} 天', week: '近 {n} 周', month: '近 {n} 个月', year: '近 {n} 年' },
        periodName: { day: '今日', week: '本周', month: '本月', year: '今年' },
        usageTitle: 'Token 用量',
        cacheHit: '缓存命中',
        uncachedInput: '未缓存输入',
        cacheRead: '缓存读取',
        cacheWrite: '缓存写入',
        output: '输出',
        tps: '输出速度',
        tpsUnit: 'tok/s',
        ttft: '首 Token 平均',
        decodeTokens: '解码 tokens',
        decodeTime: '解码耗时',
        timedSteps: '计时步数',
        modelTime: '模型耗时',
        trendTitle: '趋势',
        peak: '峰值 {value}',
        legendCache: '缓存读取',
        legendUncached: '未缓存',
        legendOutput: '输出',
        breakdownTitle: '明细',
        colPeriod: '周期',
        colTotal: '总 Token',
        colCacheHit: '缓存命中',
        colUncached: '未缓存输入',
        colCacheRead: '缓存读取',
        colOutput: '输出',
        colTps: 'TPS',
        colTtft: 'TTFT',
        allTime: '全部时间',
        allTimeLine: '全部时间 {total} tok · 缓存命中 {hit} · {sessions}',
        sessions: '{n} 个会话',
        skipped: '{n} 个跳过',
        generated: '快照 {time}',
        empty: '还没有记录到 Token 用量。先开始一段对话吧。',
        note: '数据由本地会话日志汇总，口径与会话内「Token 用量」卡片一致。',
        providerLabel: 'Provider',
        allProviders: '全部',
        byProviderTitle: '按 Provider',
        colProvider: 'Provider',
        colModel: '模型',
        colShare: '占比',
        unknownProvider: '未知',
        providerEmpty: '本期暂无用量。',
        tok: 'tok',
      },
    }

    function dictFor(localeId) {
      return localeId === 'zh' || (typeof localeId === 'string' && localeId.indexOf('zh') === 0) ? DICT.zh : DICT.en
    }

    function fill(template, params) {
      if (params === undefined) return template
      return String(template).replace(/\{(\w+)\}/g, (whole, key) => (Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : whole))
    }

    /* --------------------------------------------------------- formatting */

    const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

    function groupNumber(value) {
      const rounded = Math.round(Number.isFinite(value) ? value : 0)
      const digits = String(Math.abs(rounded))
      const groups = []
      for (let end = digits.length; end > 0; end -= 3) groups.unshift(digits.slice(Math.max(0, end - 3), end))
      return `${rounded < 0 ? '-' : ''}${groups.join(',')}`
    }

    function compactTokens(value) {
      const number = Number.isFinite(value) ? Math.max(0, value) : 0
      const scaled = (candidate) => (candidate >= 100 ? String(Math.round(candidate)) : String(Math.round(candidate * 10) / 10))
      if (number < 1e3) return String(Math.round(number))
      if (number < 1e6) return `${scaled(number / 1e3)}K`
      return `${scaled(number / 1e6)}M`
    }

    function tokenTitle(value, d) {
      return `${groupNumber(value)} ${d.tok}`
    }

    function formatTps(value) {
      if (value === null || value === undefined || !Number.isFinite(value) || value <= 0) return '—'
      return value >= 10 ? String(Math.round(value)) : String(Math.round(value * 10) / 10)
    }

    function formatDuration(ms) {
      if (ms === null || ms === undefined || !Number.isFinite(ms) || ms < 0) return '—'
      if (ms < 1_000) return `${Math.round(ms)} ms`
      if (ms < 60_000) return `${(Math.round(ms / 100) / 10).toFixed(1)} s`
      const total = Math.round(ms / 1_000)
      return `${Math.floor(total / 60)}m ${total % 60}s`
    }

    function formatPercent(value) {
      if (value === null || value === undefined || !Number.isFinite(value)) return '—'
      const rounded = Math.round(value)
      return rounded < 100 ? `${rounded}%` : `${value}%`
    }

    function formatShare(value) {
      if (value === null || value === undefined || !Number.isFinite(value)) return '—'
      return `${Math.round(value * 10) / 10}%`
    }

    /* ------------------------------------------------------ provider view */

    // Mirrors the Host fold so a filtered card and its bucket agree.
    function cacheHitPercent(cacheRead, prompt) {
      if (prompt <= 0) return null
      if (cacheRead >= prompt) return 100
      const percent = (cacheRead / prompt) * 100
      if (percent >= 99.95) return 99.9
      return Math.round(percent * 10) / 10
    }

    function emptyMetrics() {
      return {
        tokens: { uncachedInput: 0, cacheRead: 0, cacheWrite: 0, output: 0, prompt: 0, total: 0 },
        timing: { llmMs: 0, ttftMs: 0, ttftSteps: 0, decodeMs: 0, decodeTokens: 0 },
        turns: 0,
        steps: 0,
      }
    }

    function finishMetrics(metrics) {
      const tokens = metrics.tokens
      const prompt = tokens.uncachedInput + tokens.cacheRead + tokens.cacheWrite
      tokens.prompt = prompt
      tokens.total = prompt + tokens.output
      metrics.cacheHitPercent = cacheHitPercent(tokens.cacheRead, prompt)
      metrics.tps = metrics.timing.decodeMs > 0 ? metrics.timing.decodeTokens / (metrics.timing.decodeMs / 1_000) : null
      metrics.averageTtftMs = metrics.timing.ttftSteps > 0 ? metrics.timing.ttftMs / metrics.timing.ttftSteps : null
      return metrics
    }

    /** Sum route figures into one cell-shaped metrics object. */
    function sumMetrics(routes) {
      const metrics = emptyMetrics()
      for (const route of routes) {
        const tokens = route.tokens
        metrics.tokens.uncachedInput += tokens.uncachedInput
        metrics.tokens.cacheRead += tokens.cacheRead
        metrics.tokens.cacheWrite += tokens.cacheWrite
        metrics.tokens.output += tokens.output
        const timing = route.timing
        metrics.timing.llmMs += timing.llmMs
        metrics.timing.ttftMs += timing.ttftMs
        metrics.timing.ttftSteps += timing.ttftSteps
        metrics.timing.decodeMs += timing.decodeMs
        metrics.timing.decodeTokens += timing.decodeTokens
        metrics.turns += route.turns
        metrics.steps += route.steps
      }
      return finishMetrics(metrics)
    }

    /** One bucket's figures for the selected provider, or the whole bucket for `all`. */
    function metricsFor(bucket, providerId) {
      if (bucket === null || bucket === undefined) return emptyMetrics()
      if (providerId === 'all' || !Array.isArray(bucket.routes)) return bucket
      return sumMetrics(bucket.routes.filter(route => route.provider === providerId))
    }

    function pad2(value) {
      return String(value).padStart(2, '0')
    }

    function clockOf(ms) {
      const date = new Date(ms)
      return `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`
    }

    function dayLabel(date) {
      return `${date.getMonth() + 1}/${date.getDate()}`
    }

    function monthLabel(date, localeId) {
      return localeId === 'zh' ? `${date.getMonth() + 1}月` : MONTHS_SHORT[date.getMonth()]
    }

    function periodLabel(bucket, unit, localeId) {
      const date = new Date(bucket.start)
      if (unit === 'year') return String(date.getFullYear())
      if (unit === 'month') {
        return localeId === 'zh' ? `${date.getFullYear()}年${date.getMonth() + 1}月` : `${MONTHS_SHORT[date.getMonth()]} ${date.getFullYear()}`
      }
      if (unit === 'week') return localeId === 'zh' ? `${dayLabel(date)} 起` : `wk ${dayLabel(date)}`
      return dayLabel(date)
    }

    function windowRange(period) {
      const buckets = period.buckets
      if (buckets.length === 0) return ''
      const first = new Date(buckets[0].start)
      const last = new Date(buckets[buckets.length - 1].start)
      if (period.unit === 'year') return `${first.getFullYear()}–${last.getFullYear()}`
      if (period.unit === 'month') return `${first.getFullYear()}/${first.getMonth() + 1}–${last.getFullYear()}/${last.getMonth() + 1}`
      return `${dayLabel(first)}–${dayLabel(last)}`
    }

    function periodStartText(bucket) {
      const date = new Date(bucket.start)
      return `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}`
    }

    function axisLabel(bucket, unit, localeId) {
      const date = new Date(bucket.start)
      if (unit === 'year') return String(date.getFullYear())
      if (unit === 'month') return monthLabel(date, localeId)
      return dayLabel(date)
    }

    /* ------------------------------------------------------------- icons */

    function svgProps(size, extra) {
      return {
        width: size,
        height: size,
        viewBox: '0 0 16 16',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.5,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
        focusable: false,
        ...extra,
      }
    }

    function chartMark(size, active) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 16 16',
        fill: 'currentColor',
        'aria-hidden': true,
        focusable: false,
        style: { display: 'block', opacity: active ? 1 : 0.72 },
      },
      h('rect', { x: 1.8, y: 9, width: 2.8, height: 4, rx: 0.9 }),
      h('rect', { x: 6.6, y: 6.2, width: 2.8, height: 6.8, rx: 0.9, opacity: 0.75 }),
      h('rect', { x: 11.4, y: 3.2, width: 2.8, height: 9.8, rx: 0.9 }))
    }

    function SidebarIcon(props) {
      const size = props && Number.isFinite(props.size) ? props.size : 18
      return chartMark(size, Boolean(props && props.active))
    }

    function databaseIcon(size) {
      return h('svg', svgProps(size),
        h('ellipse', { cx: 8, cy: 3.6, rx: 5.1, ry: 1.9 }),
        h('path', { d: 'M2.9 3.6v8.8c0 1.05 2.28 1.9 5.1 1.9s5.1-.85 5.1-1.9V3.6' }),
        h('path', { d: 'M2.9 8c0 1.05 2.28 1.9 5.1 1.9s5.1-.85 5.1-1.9' }))
    }

    function gaugeIcon(size) {
      return h('svg', svgProps(size),
        h('path', { d: 'M2.4 11.4a6.4 6.4 0 1 1 11.2 0' }),
        h('path', { d: 'M8 9.2 10.4 6.6' }))
    }

    function boltIcon(size) {
      return h('svg', svgProps(size),
        h('path', { d: 'M8.8 1.8 3.9 9h3.5l-.9 5.2L11.9 7H8.2Z' }))
    }

    function refreshIcon(size) {
      return h('svg', svgProps(size),
        h('path', { d: 'M2.9 8a5.2 5.2 0 0 1 9-3.6L13.5 6' }),
        h('path', { d: 'M13.6 2.9v3.4h-3.4' }),
        h('path', { d: 'M13.1 8a5.2 5.2 0 0 1-9 3.6L2.5 10' }),
        h('path', { d: 'M2.4 13.1v-3.4H5.8' }))
    }

    function warnIcon(size) {
      return h('svg', svgProps(size),
        h('path', { d: 'M8 2.8 14 13H2Z' }),
        h('path', { d: 'M8 6.6v3' }),
        h('circle', { cx: 8, cy: 11.2, r: 0.8, fill: 'currentColor', stroke: 'none' }))
    }

    /* ---------------------------------------------------------- components */

    const UNITS = ['day', 'week', 'month', 'year']

    function useLocalStorageUnit() {
      const [unit, setUnit] = React.useState(() => {
        try {
          const stored = window.localStorage.getItem('dsh.token-stats.unit')
          return UNITS.includes(stored) ? stored : 'day'
        } catch {
          return 'day'
        }
      })
      const select = React.useCallback((next) => {
        setUnit(next)
        try {
          window.localStorage.setItem('dsh.token-stats.unit', next)
        } catch {}
      }, [])
      return [unit, select]
    }

    function useLocalStorageProvider() {
      const [provider, setProvider] = React.useState(() => {
        try {
          const stored = window.localStorage.getItem('dsh.token-stats.provider')
          return typeof stored === 'string' && stored.length > 0 ? stored : 'all'
        } catch {
          return 'all'
        }
      })
      const select = React.useCallback((next) => {
        setProvider(next)
        try {
          window.localStorage.setItem('dsh.token-stats.provider', next)
        } catch {}
      }, [])
      return [provider, select]
    }

    function StatRow(label, value, extra) {
      return h('div', { className: 'ts-row', key: label },
        h('dt', null, label),
        h('dd', null, value, extra ? extra : null))
    }

    function UsageCard({ cell, d }) {
      const tokens = cell.tokens
      const rows = []
      const tokenUnit = () => h('span', { className: 'ts-row-unit' }, d.tok)
      const tokenValue = (value) => h('span', { className: 'ts-token', title: tokenTitle(value, d) }, compactTokens(value))
      rows.push(StatRow(d.cacheHit, formatPercent(cell.cacheHitPercent)))
      rows.push(StatRow(d.uncachedInput, tokenValue(tokens.uncachedInput), tokenUnit()))
      rows.push(StatRow(d.cacheRead, tokenValue(tokens.cacheRead), tokenUnit()))
      if (tokens.cacheWrite > 0) rows.push(StatRow(d.cacheWrite, tokenValue(tokens.cacheWrite), tokenUnit()))
      rows.push(StatRow(d.output, tokenValue(tokens.output), tokenUnit()))
      return h('section', { className: 'ts-card ts-usage-card', 'aria-label': d.usageTitle },
        h('div', { className: 'ts-usage-head' },
          h('div', { className: 'ts-usage-title' },
            h('span', { className: 'ts-usage-icon', 'aria-hidden': true }, databaseIcon(15)),
            h('h2', null, d.usageTitle)),
          h('div', { className: 'ts-usage-total', title: tokenTitle(tokens.total, d) },
            compactTokens(tokens.total),
            h('span', { className: 'ts-unit' }, d.tok))),
        h('div', { className: 'ts-rule', 'aria-hidden': true }),
        h('dl', { className: 'ts-dl' }, rows))
    }

    function SpeedCard({ cell, d }) {
      return h('section', { className: 'ts-card ts-metric-card', 'aria-label': d.tps },
        h('div', { className: 'ts-metric-head' },
          h('span', { className: 'ts-metric-icon', 'aria-hidden': true }, boltIcon(14)),
          h('h3', null, d.tps)),
        h('div', { className: 'ts-metric' },
          h('span', { className: 'ts-metric-value' }, formatTps(cell.tps)),
          h('span', { className: 'ts-metric-unit' }, d.tpsUnit)),
        h('dl', { className: 'ts-dl ts-dl-compact' },
          StatRow(d.decodeTokens, compactTokens(cell.timing.decodeTokens)),
          StatRow(d.decodeTime, formatDuration(cell.timing.decodeMs))))
    }

    function TtftCard({ cell, d }) {
      return h('section', { className: 'ts-card ts-metric-card', 'aria-label': d.ttft },
        h('div', { className: 'ts-metric-head' },
          h('span', { className: 'ts-metric-icon', 'aria-hidden': true }, gaugeIcon(14)),
          h('h3', null, d.ttft)),
        h('div', { className: 'ts-metric' },
          h('span', { className: 'ts-metric-value' }, formatDuration(cell.averageTtftMs))),
        h('dl', { className: 'ts-dl ts-dl-compact' },
          StatRow(d.timedSteps, String(cell.timing.ttftSteps)),
          StatRow(d.modelTime, formatDuration(cell.timing.llmMs))))
    }

    function TrendCard({ period, d, localeId, providerId }) {
      const buckets = period.buckets
      const cells = buckets.map(bucket => metricsFor(bucket, providerId))
      const peak = cells.reduce((max, cell) => Math.max(max, cell.tokens.total), 1)
      const bars = buckets.map((bucket, index) => {
        const cell = cells[index]
        const cache = (cell.tokens.cacheRead / peak) * 100
        const uncached = (cell.tokens.uncachedInput / peak) * 100
        const output = (cell.tokens.output / peak) * 100
        const label = axisLabel(bucket, period.unit, localeId)
        const title = [
          periodLabel(bucket, period.unit, localeId),
          `${groupNumber(cell.tokens.total)} ${d.tok}`,
          `${d.cacheHit} ${formatPercent(cell.cacheHitPercent)}`,
          `TPS ${formatTps(cell.tps)}`,
          `TTFT ${formatDuration(cell.averageTtftMs)}`,
        ].join(' · ')
        return h('div', { className: 'ts-bar-col', key: bucket.start, title },
          h('div', { className: 'ts-bar' },
            h('div', { className: 'ts-seg ts-seg-output', style: { height: `${output}%` } }),
            h('div', { className: 'ts-seg ts-seg-uncached', style: { height: `${uncached}%` } }),
            h('div', { className: 'ts-seg ts-seg-cache', style: { height: `${cache}%` } })),
          h('div', { className: 'ts-bar-label' }, label))
      })
      return h('section', { className: 'ts-card ts-trend-card', 'aria-label': d.trendTitle },
        h('div', { className: 'ts-card-head' },
          h('div', { className: 'ts-card-head-main' },
            h('h3', null, d.trendTitle),
            h('span', { className: 'ts-card-scope' }, `${fill(d.windowHint[period.unit], { n: period.window })} · ${windowRange(period)}`)),
          h('div', { className: 'ts-legend' },
            h('span', { className: 'ts-legend-item' }, h('i', { className: 'ts-swatch ts-swatch-cache' }), d.legendCache),
            h('span', { className: 'ts-legend-item' }, h('i', { className: 'ts-swatch ts-swatch-uncached' }), d.legendUncached),
            h('span', { className: 'ts-legend-item' }, h('i', { className: 'ts-swatch ts-swatch-output' }), d.legendOutput),
            h('span', { className: 'ts-legend-peak' }, fill(d.peak, { value: compactTokens(peak) })))),
        h('div', { className: 'ts-chart' }, bars))
    }

    function BreakdownCard({ period, d, localeId, providerId }) {
      const rows = period.buckets.slice().reverse().map(bucket => ({ bucket, cell: metricsFor(bucket, providerId) }))
      const head = h('thead', null,
        h('tr', null,
          h('th', null, d.colPeriod),
          h('th', { className: 'ts-num' }, d.colTotal),
          h('th', { className: 'ts-num' }, d.colCacheHit),
          h('th', { className: 'ts-num' }, d.colUncached),
          h('th', { className: 'ts-num' }, d.colCacheRead),
          h('th', { className: 'ts-num' }, d.colOutput),
          h('th', { className: 'ts-num' }, d.colTps),
          h('th', { className: 'ts-num' }, d.colTtft)))
      const body = h('tbody', null, rows.map(({ bucket, cell }, index) => {
        const current = index === 0
        return h('tr', { key: bucket.start, className: current ? 'ts-current' : undefined },
          h('td', null, index === 0 ? `${d.periodName[period.unit]} · ${periodLabel(bucket, period.unit, localeId)}` : periodLabel(bucket, period.unit, localeId)),
          h('td', { className: 'ts-num ts-strong', title: tokenTitle(cell.tokens.total, d) }, compactTokens(cell.tokens.total)),
          h('td', { className: 'ts-num' }, formatPercent(cell.cacheHitPercent)),
          h('td', { className: 'ts-num', title: tokenTitle(cell.tokens.uncachedInput, d) }, compactTokens(cell.tokens.uncachedInput)),
          h('td', { className: 'ts-num', title: tokenTitle(cell.tokens.cacheRead, d) }, compactTokens(cell.tokens.cacheRead)),
          h('td', { className: 'ts-num', title: tokenTitle(cell.tokens.output, d) }, compactTokens(cell.tokens.output)),
          h('td', { className: 'ts-num' }, formatTps(cell.tps)),
          h('td', { className: 'ts-num' }, formatDuration(cell.averageTtftMs)))
      }))
      return h('section', { className: 'ts-card ts-table-card', 'aria-label': d.breakdownTitle },
        h('div', { className: 'ts-card-head' },
          h('div', { className: 'ts-card-head-main' },
            h('h3', null, d.breakdownTitle),
            h('span', { className: 'ts-card-scope' }, `${fill(d.windowHint[period.unit], { n: period.window })} · ${windowRange(period)}`))),
        h('div', { className: 'ts-table-wrap' }, h('table', null, head, body)))
    }

    function ProviderChips({ providers, selected, onSelect, d }) {
      if (!Array.isArray(providers) || providers.length === 0) return null
      const chips = [{ id: 'all', name: d.allProviders, total: null }].concat(
        providers.map(provider => ({ id: provider.id, name: provider.name || provider.id, total: provider.total })))
      return h('div', { className: 'ts-filter' },
        h('span', { className: 'ts-filter-label' }, d.providerLabel),
        h('div', { className: 'ts-chips', role: 'tablist', 'aria-label': d.providerLabel },
          chips.map(chip => h('button', {
            key: chip.id,
            type: 'button',
            role: 'tab',
            'aria-selected': chip.id === selected,
            title: chip.total === null ? undefined : `${groupNumber(chip.total)} ${d.tok}`,
            className: `ts-chip${chip.id === selected ? ' ts-chip-active' : ''}`,
            onClick: () => onSelect(chip.id),
          }, chip.name))))
    }

    function RouteCells({ metrics, total, d }) {
      const share = total > 0 ? (metrics.tokens.total / total) * 100 : null
      return [
        h('td', { key: 'total', className: 'ts-num ts-strong', title: tokenTitle(metrics.tokens.total, d) }, compactTokens(metrics.tokens.total)),
        h('td', { key: 'share', className: 'ts-num' }, formatShare(share)),
        h('td', { key: 'hit', className: 'ts-num' }, formatPercent(metrics.cacheHitPercent)),
        h('td', { key: 'uncached', className: 'ts-num', title: tokenTitle(metrics.tokens.uncachedInput, d) }, compactTokens(metrics.tokens.uncachedInput)),
        h('td', { key: 'cacheRead', className: 'ts-num', title: tokenTitle(metrics.tokens.cacheRead, d) }, compactTokens(metrics.tokens.cacheRead)),
        h('td', { key: 'output', className: 'ts-num', title: tokenTitle(metrics.tokens.output, d) }, compactTokens(metrics.tokens.output)),
        h('td', { key: 'tps', className: 'ts-num' }, formatTps(metrics.tps)),
        h('td', { key: 'ttft', className: 'ts-num' }, formatDuration(metrics.averageTtftMs)),
      ]
    }

    function ProviderCard({ bucket, providers, selected, d, period, localeId }) {
      const routes = bucket && Array.isArray(bucket.routes) ? bucket.routes : []
      const shown = selected === 'all' ? routes : routes.filter(route => route.provider === selected)
      const names = new Map()
      for (const provider of providers || []) names.set(provider.id, provider.name || provider.id)
      const groups = new Map()
      for (const route of shown) {
        let group = groups.get(route.provider)
        if (group === undefined) {
          group = {
            id: route.provider,
            name: names.get(route.provider) || (route.provider === 'unknown' ? d.unknownProvider : route.provider),
            routes: [],
          }
          groups.set(route.provider, group)
        }
        group.routes.push(route)
      }
      const total = shown.reduce((sum, route) => sum + route.tokens.total, 0)
      const ordered = [...groups.values()]
        .map(group => ({ ...group, metrics: sumMetrics(group.routes) }))
        .sort((left, right) => right.metrics.tokens.total - left.metrics.tokens.total)

      const head = h('thead', null,
        h('tr', null,
          h('th', null, d.colProvider),
          h('th', null, d.colModel),
          h('th', { className: 'ts-num' }, d.colTotal),
          h('th', { className: 'ts-num' }, d.colShare),
          h('th', { className: 'ts-num' }, d.colCacheHit),
          h('th', { className: 'ts-num' }, d.colUncached),
          h('th', { className: 'ts-num' }, d.colCacheRead),
          h('th', { className: 'ts-num' }, d.colOutput),
          h('th', { className: 'ts-num' }, d.colTps),
          h('th', { className: 'ts-num' }, d.colTtft)))
      const rows = []
      for (const group of ordered) {
        rows.push(h('tr', { key: `provider:${group.id}`, className: 'ts-route-provider' },
          h('td', null, group.name),
          h('td', null, '—'),
          h(RouteCells, { metrics: group.metrics, total, d })))
        for (const route of group.routes.slice().sort((left, right) => right.tokens.total - left.tokens.total)) {
          rows.push(h('tr', { key: `route:${group.id}:${route.model}`, className: 'ts-route-model' },
            h('td', null, ''),
            h('td', null, route.model || '—'),
            h(RouteCells, { metrics: route, total, d })))
        }
      }

      return h('section', { className: 'ts-card ts-table-card', 'aria-label': d.byProviderTitle },
        h('div', { className: 'ts-card-head' },
          h('div', { className: 'ts-card-head-main' },
            h('h3', null, d.byProviderTitle),
            h('span', { className: 'ts-card-scope' }, `${d.periodName[period.unit]} · ${periodStartText(bucket)}`))),
        shown.length === 0
          ? h('div', { className: 'ts-empty' }, d.providerEmpty)
          : h('div', { className: 'ts-table-wrap' }, h('table', null, head, h('tbody', null, rows))))
    }

    function Page({ d, localeId, data, status, error, refreshing, reload, unit, selectUnit, provider, selectProvider }) {
      const period = data && data.periods ? data.periods[unit] : null
      const providers = data && Array.isArray(data.providers) ? data.providers : []
      const activeProvider = provider === 'all' || providers.some(candidate => candidate.id === provider) ? provider : 'all'
      const currentBucket = period && period.buckets.length > 0 ? period.buckets[period.buckets.length - 1] : null
      const current = metricsFor(currentBucket, activeProvider)
      const header = h('div', { className: 'ts-topbar' },
        h('div', { className: 'ts-brand' },
          h('span', { className: 'ts-brand-mark', 'aria-hidden': true }, chartMark(18, true)),
          h('div', { className: 'ts-brand-text' },
            h('h1', null, d.title),
            h('p', null, d.subtitle))),
        h('div', { className: 'ts-topbar-right' },
          data ? h('span', { className: 'ts-updated' }, fill(d.updated, { time: clockOf(data.generatedAt) })) : null,
          h('button', {
            type: 'button',
            className: 'ts-btn',
            onClick: reload,
            disabled: refreshing,
            title: refreshing ? d.refreshing : d.refresh,
          }, h('span', { className: refreshing ? 'ts-spin' : undefined, 'aria-hidden': true }, refreshIcon(14)), h('span', null, refreshing ? d.refreshing : d.refresh))))

      const tabs = h('div', { className: 'ts-tabs-row' },
        h('div', { className: 'ts-tabs', role: 'tablist', 'aria-label': d.title },
          UNITS.map(candidate => h('button', {
            key: candidate,
            type: 'button',
            role: 'tab',
            'aria-selected': candidate === unit,
            className: `ts-tab${candidate === unit ? ' ts-tab-active' : ''}`,
            onClick: () => selectUnit(candidate),
          }, d.tabs[candidate]))))

      const filters = h(ProviderChips, { providers, selected: activeProvider, onSelect: selectProvider, d })
      const toolbar = h('div', { className: 'ts-toolbar' }, tabs, filters)

      let content
      if (status === 'loading') {
        content = h('div', { className: 'ts-placeholder' },
          h('span', { className: 'ts-loader', 'aria-hidden': true }),
          h('span', null, d.loading))
      } else if (status === 'error' || data === null) {
        content = h('section', { className: 'ts-card ts-error-card' },
          h('div', { className: 'ts-error-head' }, warnIcon(15), h('h3', null, d.errorTitle)),
          h('p', { className: 'ts-error-body' }, error || '—'),
          h('button', { type: 'button', className: 'ts-btn', onClick: reload }, d.retry))
      } else {
        const empty = data.totals.tokens.total === 0
        content = [
          error ? h('div', { className: 'ts-banner', key: 'banner' }, warnIcon(14), h('span', null, fill(d.stale, { message: error }))) : null,
          empty ? h('div', { className: 'ts-empty', key: 'empty' }, d.empty) : null,
          h('section', { className: 'ts-summary', key: 'cards' },
            h('div', { className: 'ts-summary-head' },
              h('h3', null, d.periodName[unit]),
              h('span', { className: 'ts-summary-scope' }, fill(d.since, { date: periodStartText(currentBucket) })),
              h('span', { className: 'ts-summary-hint' }, d.summaryHint)),
            h('div', { className: 'ts-cards' },
              h(UsageCard, { cell: current, d }),
              h(SpeedCard, { cell: current, d }),
              h(TtftCard, { cell: current, d }))),
          h(TrendCard, { period, d, localeId, providerId: activeProvider, key: 'trend' }),
          h(BreakdownCard, { period, d, localeId, providerId: activeProvider, key: 'breakdown' }),
          h(ProviderCard, { bucket: currentBucket, providers, selected: activeProvider, d, period, localeId, key: 'providers' }),
          h('div', { className: 'ts-foot', key: 'foot' },
            h('span', null, fill(d.allTimeLine, {
              total: compactTokens(data.totals.tokens.total),
              hit: formatPercent(data.totals.cacheHitPercent),
              sessions: fill(d.sessions, { n: data.sessions.read }),
            })),
            data.sessions.failed > 0 ? h('span', { className: 'ts-foot-warn' }, fill(d.skipped, { n: data.sessions.failed })) : null,
            h('span', null, fill(d.generated, { time: clockOf(data.generatedAt) })),
            h('span', { className: 'ts-foot-note' }, d.note))
        ]
      }

      return h('div', { className: 'ts-root' },
        h('style', null, STYLES),
        h('div', { className: 'ts-page' }, header, toolbar, content))
    }

    const plugin = {
      inject: ['slots', 'locale'],
      apply(ctx) {
        const locale = ctx.locale

        function useLocale() {
          const [, force] = React.useReducer((value) => value + 1, 0)
          React.useEffect(() => {
            if (typeof locale.subscribe !== 'function') return () => {}
            return locale.subscribe(() => force())
          }, [])
          const snapshot = typeof locale.getSnapshot === 'function' ? locale.getSnapshot() : { active: 'en' }
          const active = snapshot && typeof snapshot.active === 'string' ? snapshot.active : 'en'
          return { d: dictFor(active), localeId: active.indexOf('zh') === 0 ? 'zh' : 'en' }
        }

        function useStats() {
          const [state, setState] = React.useState({ status: 'loading', data: null, error: '', refreshing: false })
          const alive = React.useRef(true)
          const load = React.useCallback(async (force) => {
            setState((previous) => ({ ...previous, refreshing: true }))
            try {
              const response = await fetch(`${API}/stats${force ? '?refresh=1' : ''}`, { headers: { accept: 'application/json' } })
              if (!response.ok) throw new Error(`HTTP ${response.status}`)
              const data = await response.json()
              if (!data || data.ok !== true) throw new Error(data && data.error ? data.error : 'bad response')
              if (!alive.current) return
              setState({ status: 'ready', data, error: data.stale && data.warning ? data.warning : '', refreshing: false })
            } catch (caught) {
              if (!alive.current) return
              const message = caught instanceof Error ? caught.message : String(caught)
              setState((previous) => ({ status: previous.data ? 'ready' : 'error', data: previous.data, error: message, refreshing: false }))
            }
          }, [])
          React.useEffect(() => {
            alive.current = true
            load(false)
            const timer = setInterval(() => load(false), 30_000)
            return () => {
              alive.current = false
              clearInterval(timer)
            }
          }, [load])
          const reload = React.useCallback(() => load(true), [load])
          return { ...state, reload }
        }

        function Panel() {
          const { d, localeId } = useLocale()
          const stats = useStats()
          const [unit, selectUnit] = useLocalStorageUnit()
          const [provider, selectProvider] = useLocalStorageProvider()
          return h(Page, { d, localeId, data: stats.data, status: stats.status, error: stats.error, refreshing: stats.refreshing, reload: stats.reload, unit, selectUnit, provider, selectProvider })
        }

        const labelThunk = () => dictFor(locale.getSnapshot().active).title

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: 'token-stats',
          order: 30,
          label: labelThunk,
        }, SidebarIcon))

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: 'token-stats',
        }, Panel))
      },
    }

    /* -------------------------------------------------------------- styles */

    const STYLES = `
.ts-root { --ts-line: var(--dsw-alias-border-l2); --ts-line-strong: var(--dsw-alias-border-l2); height: 100%; overflow-y: auto; overflow-x: hidden; background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary); font-size: 13px; line-height: 1.5; -webkit-font-smoothing: antialiased; }
.ts-root, .ts-root *, .ts-root *::before, .ts-root *::after { box-sizing: border-box; }
.ts-page { box-sizing: content-box; max-width: 960px; margin: 0 auto; padding: 0 clamp(24px, 4vw, 48px) 48px; display: flex; flex-direction: column; gap: 32px; }
.ts-topbar { position: sticky; top: 0; z-index: 30; display: flex; align-items: center; justify-content: space-between; gap: 18px; padding: calc(28px + var(--dsh-frame-top-clearance, 0px)) 0 12px; background: var(--dsw-alias-bg-base); border-bottom: 1px solid var(--ts-line); }
.ts-brand { display: flex; align-items: flex-start; gap: 10px; min-width: 0; }
.ts-brand-mark { display: inline-flex; align-items: center; justify-content: center; width: 30px; height: 30px; border-radius: 9px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-brand-primary); flex: none; margin-top: 1px; }
.ts-brand-text { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.ts-brand-text h1 { margin: 0; font-size: 15px; font-weight: 600; letter-spacing: -.01em; }
.ts-brand-text p { margin: 0; font-size: 12px; color: var(--dsw-alias-label-secondary); }
.ts-topbar-right { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; justify-content: flex-end; }
.ts-updated { font-size: 11.5px; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.ts-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 32px; padding: 0 12px; border-radius: 8px; border: 1px solid var(--ts-line); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); font-family: inherit; font-size: 13px; font-weight: 500; white-space: nowrap; cursor: pointer; }
.ts-btn:hover:not(:disabled) { border-color: var(--dsw-alias-label-secondary); background: var(--dsw-alias-bg-layer-2); }
.ts-btn:disabled { opacity: .6; cursor: default; }
.ts-btn:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.ts-spin { display: inline-flex; animation: ts-spin .9s linear infinite; }
@keyframes ts-spin { to { transform: rotate(360deg); } }
.ts-toolbar { display: flex; flex-direction: column; gap: 12px; }
.ts-tabs-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.ts-tabs { display: inline-flex; align-items: center; gap: 2px; padding: 3px; border-radius: 10px; background: var(--dsw-alias-bg-layer-2); }
.ts-tab { border: 0; background: transparent; color: var(--dsw-alias-label-secondary); font-family: inherit; font-size: 12.5px; height: 26px; padding: 0 14px; border-radius: 8px; cursor: pointer; }
.ts-tab:hover { color: var(--dsw-alias-label-primary); }
.ts-tab-active { background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); font-weight: 600; box-shadow: 0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 14%, transparent); }
.ts-tab:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.ts-filter { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.ts-filter-label { font-size: 11.5px; color: var(--dsw-alias-label-secondary); }
.ts-chips { display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.ts-chip { display: inline-flex; align-items: center; height: 26px; padding: 0 12px; border-radius: 999px; border: 1px solid var(--ts-line); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-secondary); font-family: inherit; font-size: 12px; white-space: nowrap; cursor: pointer; }
.ts-chip:hover { color: var(--dsw-alias-label-primary); border-color: var(--dsw-alias-label-secondary); }
.ts-chip-active { color: var(--dsw-alias-brand-primary); border-color: var(--dsw-alias-brand-primary); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent); font-weight: 600; }
.ts-chip:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.ts-summary { display: flex; flex-direction: column; gap: 12px; }
.ts-summary-head { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; }
.ts-summary-head h3 { margin: 0; font-size: 14px; font-weight: 600; letter-spacing: -.005em; }
.ts-summary-scope { font-size: 11.5px; color: var(--dsw-alias-label-secondary); }
.ts-summary-hint { margin-left: auto; font-size: 11.5px; color: var(--dsw-alias-label-secondary); }
.ts-cards { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr) minmax(0, 1fr); gap: 14px; align-items: stretch; }
.ts-card { background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--ts-line); border-radius: 14px; min-width: 0; }
.ts-usage-card { padding: 18px 20px 14px; display: flex; flex-direction: column; }
.ts-usage-head { display: flex; align-items: baseline; justify-content: space-between; gap: 14px; }
.ts-usage-title { display: flex; align-items: center; gap: 7px; min-width: 0; }
.ts-usage-icon { display: inline-flex; color: var(--dsw-alias-label-secondary); }
.ts-usage-title h2 { margin: 0; font-size: 14px; font-weight: 600; letter-spacing: -.005em; }
.ts-usage-total { font-size: 17px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
.ts-unit { font-size: 11.5px; font-weight: 400; color: var(--dsw-alias-label-secondary); margin-left: 3px; }
.ts-rule { height: 1px; margin: 12px 0 10px; background: var(--ts-line); }
.ts-dl { margin: 0; display: flex; flex-direction: column; gap: 7px; }
.ts-dl > .ts-row { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
.ts-dl dt { color: var(--dsw-alias-label-secondary); font-size: 12.5px; }
.ts-dl dd { margin: 0; font-size: 13px; font-variant-numeric: tabular-nums; }
.ts-row-unit { margin-left: 3px; font-size: 11px; color: var(--dsw-alias-label-secondary); }
.ts-metric-card { padding: 18px 20px 16px; display: flex; flex-direction: column; gap: 10px; }
.ts-metric-head { display: flex; align-items: center; gap: 6px; color: var(--dsw-alias-label-secondary); }
.ts-metric-head h3 { margin: 0; font-size: 12.5px; font-weight: 600; color: var(--dsw-alias-label-primary); }
.ts-metric-icon { display: inline-flex; color: var(--dsw-alias-label-secondary); }
.ts-metric { display: flex; align-items: baseline; gap: 6px; padding-bottom: 4px; }
.ts-metric-value { font-size: 26px; font-weight: 600; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
.ts-metric-unit { font-size: 12px; color: var(--dsw-alias-label-secondary); }
.ts-dl-compact { margin-top: auto; padding-top: 10px; border-top: 1px solid var(--ts-line); }
.ts-dl-compact dt { font-size: 12px; }
.ts-dl-compact dd { font-size: 12px; }
.ts-trend-card, .ts-table-card { padding: 18px 20px 14px; }
.ts-card-head { display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; margin-bottom: 14px; }
.ts-card-head-main { display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap; min-width: 0; }
.ts-card-scope { font-size: 11.5px; color: var(--dsw-alias-label-secondary); }
.ts-card-head h3 { margin: 0; font-size: 14px; font-weight: 600; letter-spacing: -.005em; }
.ts-legend { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; font-size: 11.5px; color: var(--dsw-alias-label-secondary); }
.ts-legend-item { display: inline-flex; align-items: center; gap: 5px; }
.ts-swatch { display: inline-block; width: 9px; height: 9px; border-radius: 3px; background: var(--dsw-alias-brand-primary); }
.ts-swatch-cache { opacity: .35; }
.ts-swatch-uncached { opacity: 1; }
.ts-swatch-output { background: var(--dsw-alias-state-success-primary); }
.ts-legend-peak { padding-left: 4px; border-left: 1px solid var(--ts-line); }
.ts-chart { display: flex; align-items: flex-end; gap: clamp(3px, .8vw, 10px); height: 168px; padding-top: 4px; overflow-x: auto; overflow-y: hidden; }
.ts-bar-col { flex: 1 1 0; min-width: 18px; display: flex; flex-direction: column; align-items: center; gap: 6px; height: 100%; }
.ts-bar { width: 100%; max-width: 46px; flex: 1; display: flex; flex-direction: column-reverse; justify-content: flex-start; border-bottom: 1px solid var(--ts-line-strong); border-radius: 4px 4px 0 0; overflow: hidden; }
.ts-seg { width: 100%; min-height: 0; }
.ts-seg-cache { background: var(--dsw-alias-brand-primary); opacity: .35; }
.ts-seg-uncached { background: var(--dsw-alias-brand-primary); opacity: 1; }
.ts-seg-output { background: var(--dsw-alias-state-success-primary); }
.ts-bar-label { font-size: 10.5px; color: var(--dsw-alias-label-secondary); white-space: nowrap; font-variant-numeric: tabular-nums; transform: scale(.96); }
.ts-table-wrap { overflow-x: auto; }
.ts-table-wrap table { width: 100%; border-collapse: collapse; font-size: 12px; font-variant-numeric: tabular-nums; }
.ts-table-wrap th { text-align: left; font-weight: 500; color: var(--dsw-alias-label-secondary); font-size: 11.5px; padding: 0 10px 9px; white-space: nowrap; border-bottom: 1px solid var(--ts-line); vertical-align: bottom; }
.ts-table-wrap th.ts-num { text-align: right; }
.ts-table-wrap td { padding: 9px 10px; border-bottom: 1px solid var(--ts-line); white-space: nowrap; vertical-align: middle; }
.ts-table-wrap tbody tr:last-child td { border-bottom: 0; }
.ts-table-wrap tbody tr.ts-current td { background: var(--dsw-alias-bg-layer-2); }
.ts-table-wrap tbody tr.ts-current td:first-child { border-radius: 8px 0 0 8px; }
.ts-table-wrap tbody tr.ts-current td:last-child { border-radius: 0 8px 8px 0; }
.ts-num { text-align: right; }
.ts-strong { font-weight: 600; }
.ts-table-wrap tbody tr.ts-route-provider td { font-weight: 600; }
.ts-table-wrap tbody tr.ts-route-model td { font-size: 11.5px; }
.ts-table-wrap tbody tr.ts-route-model td:first-child,
.ts-table-wrap tbody tr.ts-route-model td:nth-child(2) { color: var(--dsw-alias-label-secondary); }
.ts-table-wrap tbody tr.ts-route-model td:nth-child(2) { padding-left: 22px; }
.ts-banner { display: flex; align-items: flex-start; gap: 8px; padding: 9px 12px; border: 1px solid var(--dsw-alias-state-warn-primary); border-radius: 10px; color: var(--dsw-alias-state-warn-primary); font-size: 12px; }
.ts-empty { display: flex; align-items: center; justify-content: center; padding: 22px; border: 1px dashed var(--ts-line-strong); border-radius: 12px; color: var(--dsw-alias-label-secondary); font-size: 12.5px; }
.ts-placeholder { display: flex; align-items: center; justify-content: center; gap: 10px; min-height: 220px; color: var(--dsw-alias-label-secondary); font-size: 12.5px; }
.ts-loader { width: 14px; height: 14px; border-radius: 50%; border: 2px solid var(--ts-line-strong); border-top-color: var(--dsw-alias-brand-primary); animation: ts-spin .8s linear infinite; }
.ts-error-card { padding: 20px; display: flex; flex-direction: column; align-items: flex-start; gap: 10px; }
.ts-error-head { display: flex; align-items: center; gap: 7px; color: var(--dsw-alias-state-error-primary); }
.ts-error-head h3 { margin: 0; font-size: 13px; font-weight: 600; }
.ts-error-body { margin: 0; font-size: 12.5px; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.ts-foot { display: flex; align-items: center; gap: 8px 16px; flex-wrap: wrap; padding: 4px 2px 0; font-size: 11.5px; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.ts-foot-warn { color: var(--dsw-alias-state-warn-primary); }
.ts-foot-note { flex: 1 1 260px; text-align: right; }
@media (max-width: 880px) {
  .ts-cards { grid-template-columns: minmax(0, 1fr); }
  .ts-metric-value { font-size: 23px; }
  .ts-foot-note { text-align: left; }
  .ts-topbar { flex-wrap: wrap; }
}
`

    return plugin
  },
})
