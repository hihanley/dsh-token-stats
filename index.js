/**
 * Host half of `@hihanley/dsh-token-stats`.
 *
 * One responsibility: answer one JSON statistics snapshot for the sidebar panel.
 *
 * The figures follow the semantics of the shipped projection units, so the panel
 * agrees with the per-session "Token 用量" card instead of inventing a second
 * accounting:
 *   - token buckets mirror the `tokenUsage` projection: every `assistant/message`
 *     and `assistant/attempt` contributes its last embedded usage sample, and a
 *     retried step replaces its previous sample instead of double counting;
 *     `inputTokens` is uncached input, `cacheReadTokens` / `cacheWriteTokens` are
 *     the cached prompt traffic, and `outputTokens` is the completion;
 *   - timer figures mirror the `sessionStats` projection: model time spans
 *     `step/start` → `assistant/message`, first-token latency spans the same
 *     start → first token delta, and decode spans first token → settlement.
 *   - every settlement also names the provider/model route that produced it
 *     (`assistant/message.message.source`), so each period bucket carries the
 *     same token and timing figures split by route; the route split is a view
 *     dimension, never a second accounting, and totals equal the sum of routes.
 *
 * Buckets are local calendar periods (day, ISO week, month, year) and the answer
 * carries the most recent windows, so the client switches tabs without another
 * round trip.
 *
 * Session logs are read through the profile's `sessionQuery` seam; the web route
 * is mounted through `webServer`. Both are resolved from the Cordis context at
 * runtime, so this bundle imports nothing private from the Harness.
 */

/** Cordis plugin name. */
export const name = 'token-stats'

/** The route carrier is the plugin's whole delivery path. */
export const inject = ['webServer']

/** Panel API prefix; the client fetches `${API_PREFIX}/stats`. */
const API_PREFIX = '/token-stats/api'

/** A cached snapshot younger than this is served without rereading session logs. */
const CACHE_TTL_MS = 120_000

/** Provider bucket for a settlement whose log entry carries no route evidence. */
const UNKNOWN_PROVIDER = 'unknown'

/** Parallel session reads; logs are decompressed and replay-validated by the host. */
const READ_CONCURRENCY = 4

/** Recent-window length per unit, newest period included. */
const PERIOD_SPECS = [
  { unit: 'day', window: 14 },
  { unit: 'week', window: 12 },
  { unit: 'month', window: 12 },
  { unit: 'year', window: 5 },
]

/* ------------------------------------------------------------------ helpers */

function sendJson(response, status, payload) {
  if (response.writableEnded === true) return
  const body = JSON.stringify(payload)
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
  })
  response.end(body)
}

function originAllowed(request) {
  const origin = request.headers.origin
  if (typeof origin !== 'string' || origin.length === 0) return true
  try {
    const host = new URL(origin).hostname
    return host === '127.0.0.1' || host === 'localhost' || host === '::1' || host === '[::1]'
  } catch {
    return false
  }
}

function messageOf(error) {
  return error instanceof Error ? error.message : String(error)
}

/** Whole non-negative token count; tolerates provider quirks instead of producing NaN. */
function count(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.round(value) : 0
}

/* -------------------------------------------------------------- time buckets */

/** Local start of the period containing `time`. ISO weeks start on Monday. */
function alignStart(time, unit) {
  const date = new Date(time)
  date.setHours(0, 0, 0, 0)
  if (unit === 'week') {
    const offset = (date.getDay() + 6) % 7
    date.setDate(date.getDate() - offset)
  } else if (unit === 'month') {
    date.setDate(1)
  } else if (unit === 'year') {
    date.setMonth(0, 1)
  }
  return date.getTime()
}

/** Local start of the period after the one starting at `start`. */
function nextStart(start, unit) {
  const date = new Date(start)
  if (unit === 'day') date.setDate(date.getDate() + 1)
  else if (unit === 'week') date.setDate(date.getDate() + 7)
  else if (unit === 'month') date.setMonth(date.getMonth() + 1)
  else date.setFullYear(date.getFullYear() + 1)
  return date.getTime()
}

/** Local start of the period before the one starting at `start`. */
function previousStart(start, unit) {
  const date = new Date(start)
  if (unit === 'day') date.setDate(date.getDate() - 1)
  else if (unit === 'week') date.setDate(date.getDate() - 7)
  else if (unit === 'month') date.setMonth(date.getMonth() - 1)
  else date.setFullYear(date.getFullYear() - 1)
  return date.getTime()
}

/* ---------------------------------------------------------------- aggregate */

function emptyTokens() {
  return { uncachedInput: 0, cacheRead: 0, cacheWrite: 0, output: 0 }
}

function emptyTiming() {
  return { llmMs: 0, ttftMs: 0, ttftSteps: 0, decodeMs: 0, decodeTokens: 0 }
}

function emptyCell() {
  return { tokens: emptyTokens(), timing: emptyTiming(), turns: 0, steps: 0, routes: new Map() }
}

function emptyRoute(provider, model) {
  return { provider, model, tokens: emptyTokens(), timing: emptyTiming(), turns: 0, steps: 0 }
}

function addTokens(target, delta) {
  target.uncachedInput += delta.uncachedInput
  target.cacheRead += delta.cacheRead
  target.cacheWrite += delta.cacheWrite
  target.output += delta.output
  return target
}

function addTiming(target, timing) {
  target.llmMs += timing.llmMs
  target.ttftMs += timing.ttftMs
  target.ttftSteps += timing.ttftSteps
  target.decodeMs += timing.decodeMs
  target.decodeTokens += timing.decodeTokens
  return target
}

/** One route key: provider and model ids never contain NUL. */
function routeKey(route) {
  return `${route.provider}\u0000${route.model}`
}

/** Add one sample to a cell's route split, creating the route on first sight. */
function addRoute(cell, route, tokens, timing, counts) {
  if (route === undefined) return
  const key = routeKey(route)
  let target = cell.routes.get(key)
  if (target === undefined) {
    target = emptyRoute(route.provider, route.model)
    cell.routes.set(key, target)
  }
  if (tokens !== undefined) addTokens(target.tokens, tokens)
  if (timing !== undefined) addTiming(target.timing, timing)
  if (counts !== undefined) {
    target.turns += counts.turns
    target.steps += counts.steps
  }
}

function newAggregate() {
  const buckets = {}
  for (const spec of PERIOD_SPECS) buckets[spec.unit] = new Map()
  return {
    buckets,
    totals: emptyCell(),
    lastTurn: null,
    sessionsRead: 0,
    sessionsFailed: 0,
  }
}

function cellAt(aggregate, unit, start) {
  let cell = aggregate.buckets[unit].get(start)
  if (cell === undefined) {
    cell = emptyCell()
    aggregate.buckets[unit].set(start, cell)
  }
  return cell
}

/** Add one sample to its day, week, month and year cells plus the all-time totals. */
function addAt(aggregate, time, tokens, timing, counts, route) {
  for (const spec of PERIOD_SPECS) {
    const cell = cellAt(aggregate, spec.unit, alignStart(time, spec.unit))
    if (tokens !== undefined) addTokens(cell.tokens, tokens)
    if (timing !== undefined) addTiming(cell.timing, timing)
    if (counts !== undefined) {
      cell.turns += counts.turns
      cell.steps += counts.steps
    }
    addRoute(cell, route, tokens, timing, counts)
  }
  if (tokens !== undefined) addTokens(aggregate.totals.tokens, tokens)
  if (timing !== undefined) addTiming(aggregate.totals.timing, timing)
  if (counts !== undefined) {
    aggregate.totals.turns += counts.turns
    aggregate.totals.steps += counts.steps
  }
  addRoute(aggregate.totals, route, tokens, timing, counts)
}

/* ------------------------------------------------------- log event reading */

/** Read a provider/model route out of a `{ provider, model }` shaped source. */
function routeOf(source) {
  if (source === null || typeof source !== 'object') return undefined
  return typeof source.provider === 'string' && source.provider.length > 0
    ? { provider: source.provider, model: typeof source.model === 'string' ? source.model : '' }
    : undefined
}

/** Route carried by one settlement's durable assistant message source. */
function messageRoute(event) {
  const data = event.data
  if (data === null || typeof data !== 'object') return undefined
  const message = data.message
  if (message === null || typeof message !== 'object') return undefined
  return routeOf(message.source)
}

/** Route a sample falls back to when its own event names none. */
function settleRoute(route) {
  return route ?? { provider: UNKNOWN_PROVIDER, model: '' }
}

/** Usage carried by one settlement: the durable record first, else its last embedded sample. */
function usageOf(event) {
  if (event.type === 'assistant/message' && event.data.usage !== undefined) return event.data.usage
  if (event.type !== 'assistant/message' && event.type !== 'assistant/attempt') return undefined
  const stream = event.data.stream
  if (!Array.isArray(stream)) return undefined
  for (let index = stream.length - 1; index >= 0; index -= 1) {
    const record = stream[index]
    if (record !== null && typeof record === 'object' && record.type === 'chunk' && record.chunk !== null && typeof record.chunk === 'object' && record.chunk.type === 'usage') {
      return record.chunk.usage
    }
  }
  return undefined
}

function bucketsFrom(usage) {
  return {
    uncachedInput: count(usage.inputTokens),
    cacheRead: count(usage.cacheReadTokens),
    cacheWrite: count(usage.cacheWriteTokens),
    output: count(usage.outputTokens),
  }
}

function bucketsEqual(left, right) {
  return left.uncachedInput === right.uncachedInput
    && left.cacheRead === right.cacheRead
    && left.cacheWrite === right.cacheWrite
    && left.output === right.output
}

/**
 * Time of the first token delta in one compact embedded stream, matching the
 * shipped `assistantStreamFirstTokenTime` helper.
 */
function firstTokenTime(stream) {
  if (!Array.isArray(stream)) return undefined
  for (const record of stream) {
    if (record === null || typeof record !== 'object') continue
    if (record.type === 'chunk') {
      const chunk = record.chunk
      if (chunk === null || typeof chunk !== 'object') continue
      if (chunk.type === 'text-delta' || chunk.type === 'reasoning-delta') {
        if (chunk.text !== '') return typeof record.time === 'number' ? record.time : undefined
      } else if (chunk.type === 'tool-call-delta') {
        if (chunk.argumentsDelta !== '' || chunk.name !== undefined) return typeof record.time === 'number' ? record.time : undefined
      }
      continue
    }
    const time = packedRunFirstTokenTime(record)
    if (time !== undefined) return time
  }
  return undefined
}

function packedRunFirstTokenTime(run) {
  if (run.type !== 'text-chunks' && run.type !== 'reasoning-chunks' && run.type !== 'tool-call-chunks') return undefined
  if (typeof run.time0 !== 'number') return undefined
  if (run.type === 'tool-call-chunks') {
    if (run.name !== undefined) return run.time0
    if (!Array.isArray(run.args)) return undefined
    return firstRunMemberTime(run, run.args)
  }
  if (!Array.isArray(run.texts)) return undefined
  return firstRunMemberTime(run, run.texts)
}

function firstRunMemberTime(run, fragments) {
  let time = run.time0
  for (let index = 0; index < fragments.length; index += 1) {
    if (index > 0) time += typeof run.dt[index - 1] === 'number' ? run.dt[index - 1] : 0
    if (fragments[index] !== '') return time
  }
  return undefined
}

function outputTokensOf(usage) {
  if (usage === undefined || usage === null || typeof usage !== 'object') return null
  const value = usage.outputTokens
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null
}

/**
 * Fold one session log into `aggregate`.
 *
 * The token fold keeps the same in-step replacement slot as `tokenUsage`: a
 * settlement replaces its own previous sample, and `llm/retry-started` clears
 * the slot so the retried attempt lands as a new sample. The timer fold keeps
 * the `sessionStats` boundary shape: one open step at a time, first token from
 * an attempt or the settlement, settlement closes it.
 *
 * Every sample also lands in its provider/model route slot. The durable
 * `assistant/message` names the route that produced it; an attempt, a step
 * boundary, or a log that lost the source falls back to the latest route named
 * by `request/context`, `request/header`, or `model/selection`, and finally to
 * the `unknown` bucket. The route slot is a cross-cut of the same samples, so a
 * cell's tokens always equal the sum of its routes.
 */
export function foldSession(events, aggregate) {
  let openStep = null
  let lastSample = null
  let currentRoute = null

  for (const event of events) {
    if (event === null || typeof event !== 'object') continue
    const type = event.type
    if (type === 'step/start') {
      openStep = {
        turn: event.data.turn,
        step: event.data.step,
        startTime: event.time,
        firstTokenTime: null,
      }
      continue
    }

    if (type === 'request/context') {
      currentRoute = routeOf(event.data) ?? currentRoute
      continue
    }

    if (type === 'request/header') {
      const header = event.data.header
      currentRoute = routeOf(header !== null && typeof header === 'object' ? header.config : undefined) ?? currentRoute
      continue
    }

    if (type === 'model/selection') {
      currentRoute = routeOf(event.data) ?? currentRoute
      continue
    }

    if (type === 'assistant/attempt') {
      if (openStep !== null && openStep.turn === event.data.turn && openStep.step === event.data.step && openStep.firstTokenTime === null) {
        const first = firstTokenTime(event.data.stream)
        if (first !== undefined) openStep.firstTokenTime = first
      }
    }

    if (type === 'llm/retry-started') {
      if (lastSample !== null && lastSample.turn === event.data.turn && lastSample.step === event.data.step) lastSample = null
      continue
    }

    if (type === 'assistant/message' || type === 'assistant/attempt') {
      if (type === 'assistant/message') currentRoute = messageRoute(event) ?? currentRoute
      const route = settleRoute(currentRoute)
      const usage = usageOf(event)
      if (usage !== undefined) {
        const buckets = bucketsFrom(usage)
        const previous = lastSample !== null && lastSample.turn === event.data.turn && lastSample.step === event.data.step ? lastSample.buckets : null
        if (previous === null || !bucketsEqual(previous, buckets)) {
          const delta = previous === null
            ? buckets
            : {
                uncachedInput: buckets.uncachedInput - previous.uncachedInput,
                cacheRead: buckets.cacheRead - previous.cacheRead,
                cacheWrite: buckets.cacheWrite - previous.cacheWrite,
                output: buckets.output - previous.output,
              }
          addAt(aggregate, event.time, delta, undefined, undefined, route)
        }
        lastSample = { turn: event.data.turn, step: event.data.step, buckets }
      }
    }

    if (type === 'assistant/message' && openStep !== null && openStep.turn === event.data.turn && openStep.step === event.data.step) {
      const first = openStep.firstTokenTime !== null ? openStep.firstTokenTime : firstTokenTime(event.data.stream)
      const timing = emptyTiming()
      timing.llmMs = Math.max(0, event.time - openStep.startTime)
      if (first !== undefined && first !== null) {
        timing.ttftMs = Math.max(0, first - openStep.startTime)
        timing.ttftSteps = 1
        timing.decodeMs = Math.max(0, event.time - first)
        const outputTokens = outputTokensOf(event.data.usage)
        if (outputTokens !== null) timing.decodeTokens = outputTokens
      }
      addAt(aggregate, event.time, undefined, timing, undefined, settleRoute(currentRoute))
      openStep = null
    }

    if (type === 'step/end') {
      const turn = event.data.turn
      const counts = {
        turns: aggregate.lastTurn === turn ? 0 : 1,
        steps: 1,
      }
      aggregate.lastTurn = turn
      addAt(aggregate, event.time, undefined, undefined, counts, settleRoute(currentRoute))
      openStep = null
    }
  }
}

/* --------------------------------------------------------------- snapshot */

function cacheHitPercent(cacheRead, prompt) {
  if (prompt <= 0) return null
  if (cacheRead >= prompt) return 100
  const percent = (cacheRead / prompt) * 100
  // Never round a partial hit up to a full one.
  if (percent >= 99.95) return 99.9
  return Math.round(percent * 10) / 10
}

/** Shape one fold cell into the snapshot's token, timing and derived figures. */
function shapeMetrics(cell) {
  const prompt = cell.tokens.uncachedInput + cell.tokens.cacheRead + cell.tokens.cacheWrite
  const tokens = {
    uncachedInput: cell.tokens.uncachedInput,
    cacheRead: cell.tokens.cacheRead,
    cacheWrite: cell.tokens.cacheWrite,
    output: cell.tokens.output,
    prompt,
    total: prompt + cell.tokens.output,
  }
  const timing = {
    llmMs: cell.timing.llmMs,
    ttftMs: cell.timing.ttftMs,
    ttftSteps: cell.timing.ttftSteps,
    decodeMs: cell.timing.decodeMs,
    decodeTokens: cell.timing.decodeTokens,
  }
  return {
    tokens,
    timing,
    turns: cell.turns,
    steps: cell.steps,
    cacheHitPercent: cacheHitPercent(tokens.cacheRead, prompt),
    tps: timing.decodeMs > 0 ? timing.decodeTokens / (timing.decodeMs / 1_000) : null,
    averageTtftMs: timing.ttftSteps > 0 ? timing.ttftMs / timing.ttftSteps : null,
  }
}

/** Shape one cell, including its route split ordered by total tokens. */
function shapeCell(cell) {
  const routes = [...cell.routes.values()]
    .map(route => ({ provider: route.provider, model: route.model, ...shapeMetrics(route) }))
    .sort((left, right) => right.tokens.total - left.tokens.total
      || left.provider.localeCompare(right.provider)
      || left.model.localeCompare(right.model))
  return { ...shapeMetrics(cell), routes }
}

/** Provider directory metadata for the client filter, newest usage first. */
function shapeProviders(aggregate, names) {
  const providers = new Map()
  for (const route of aggregate.totals.routes.values()) {
    const entry = providers.get(route.provider)
      ?? { id: route.provider, total: 0 }
    entry.total += route.tokens.uncachedInput + route.tokens.cacheRead + route.tokens.cacheWrite + route.tokens.output
    providers.set(route.provider, entry)
  }
  return [...providers.values()]
    .map(entry => ({
      id: entry.id,
      name: names.get(entry.id) ?? (entry.id === UNKNOWN_PROVIDER ? 'Unknown' : entry.id),
      registered: names.has(entry.id),
      total: entry.total,
    }))
    .sort((left, right) => right.total - left.total || left.id.localeCompare(right.id))
}

function windowFor(unit, map, now) {
  const spec = PERIOD_SPECS.find(candidate => candidate.unit === unit)
  const slots = []
  let start = alignStart(now, unit)
  for (let index = 0; index < spec.window; index += 1) {
    const cell = map.get(start) ?? emptyCell()
    slots.push({
      start,
      end: nextStart(start, unit),
      ...shapeCell(cell),
    })
    start = previousStart(start, unit)
  }
  slots.reverse()
  return slots
}

function shapeSnapshot(aggregate, startedAt, names) {
  const now = Date.now()
  const periods = {}
  for (const spec of PERIOD_SPECS) {
    periods[spec.unit] = {
      unit: spec.unit,
      window: spec.window,
      buckets: windowFor(spec.unit, aggregate.buckets[spec.unit], now),
    }
  }
  return {
    ok: true,
    generatedAt: now,
    buildMs: now - startedAt,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    windows: Object.fromEntries(PERIOD_SPECS.map(spec => [spec.unit, spec.window])),
    totals: shapeCell(aggregate.totals),
    periods,
    providers: shapeProviders(aggregate, names),
    sessions: {
      read: aggregate.sessionsRead,
      failed: aggregate.sessionsFailed,
    },
  }
}

async function mapLimit(items, limit, worker) {
  const results = new Array(items.length)
  let cursor = 0
  const runners = []
  const run = async () => {
    while (cursor < items.length) {
      const index = cursor
      cursor += 1
      results[index] = await worker(items[index], index)
    }
  }
  for (let index = 0; index < Math.min(limit, items.length); index += 1) runners.push(run())
  await Promise.all(runners)
  return results
}

function requireSessionQuery(ctx) {
  const sessionQuery = ctx.get('sessionQuery')
  if (sessionQuery === undefined || sessionQuery === null) {
    throw new Error('sessionQuery service is unavailable in this profile (enable the session-search bundle)')
  }
  return sessionQuery
}

/** Registered provider display names; history for unregistered routes keeps its raw id. */
function providerNames(ctx) {
  const names = new Map()
  const llm = ctx.get('llm')
  if (llm === undefined || llm === null || typeof llm.listProviders !== 'function') return names
  try {
    for (const info of llm.listProviders()) {
      if (info !== null && typeof info === 'object' && typeof info.id === 'string' && typeof info.name === 'string' && info.name.length > 0) {
        names.set(info.id, info.name)
      }
    }
  } catch {
    // Display metadata is decorative: a registry hiccup must not fail the snapshot.
  }
  return names
}

async function buildSnapshot(ctx) {
  const startedAt = Date.now()
  const sessionQuery = requireSessionQuery(ctx)
  const names = providerNames(ctx)
  const sessions = await sessionQuery.listSessions()
  const aggregate = newAggregate()

  await mapLimit(sessions, READ_CONCURRENCY, async (record) => {
    const id = record?.header?.id
    if (typeof id !== 'string' || id.length === 0) {
      aggregate.sessionsFailed += 1
      return
    }
    try {
      const snapshot = await sessionQuery.readSession(id)
      foldSession(snapshot.events, aggregate)
      aggregate.sessionsRead += 1
    } catch {
      // One unreadable or in-flight log must not hide every other session.
      aggregate.sessionsFailed += 1
    }
  })

  return shapeSnapshot(aggregate, startedAt, names)
}

/* ------------------------------------------------------------------ plugin */

export function apply(ctx) {
  let cached = null
  let inflight = null

  async function snapshot(force) {
    const now = Date.now()
    if (!force && cached !== null && now - cached.generatedAt < CACHE_TTL_MS) return cached
    if (inflight === null) {
      inflight = buildSnapshot(ctx)
        .then((value) => {
          cached = value
          return value
        })
        .finally(() => {
          inflight = null
        })
    }
    return inflight
  }

  async function handle(request, response) {
    try {
      if (!originAllowed(request)) return sendJson(response, 403, { ok: false, error: 'forbidden origin' })
      const url = new URL(request.url ?? '/', 'http://127.0.0.1')
      const action = url.pathname.slice(API_PREFIX.length).replace(/^\/+/, '') || 'stats'
      const method = request.method ?? 'GET'
      if (method !== 'GET') return sendJson(response, 405, { ok: false, error: 'method not allowed' })
      if (action === 'health') return sendJson(response, 200, { ok: true, plugin: name })
      if (action !== 'stats') return sendJson(response, 404, { ok: false, error: 'not found' })

      let data
      try {
        data = await snapshot(url.searchParams.get('refresh') === '1')
      } catch (error) {
        if (cached !== null) {
          return sendJson(response, 200, { ...cached, ok: true, stale: true, warning: messageOf(error) })
        }
        throw error
      }
      return sendJson(response, 200, data)
    } catch (error) {
      return sendJson(response, 500, { ok: false, error: messageOf(error) })
    }
  }

  ctx.effect(() => ctx.webServer.register({ kind: 'prefix', path: API_PREFIX, handler: handle }), 'token-stats.api')
}
