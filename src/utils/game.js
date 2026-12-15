export const CAPACITY = 4
export const TOTAL_LEVELS = 20

export const COLOR_NAMES = ['pink', 'cyan', 'yellow', 'green', 'purple']

export const LEVELS = Array.from({ length: TOTAL_LEVELS }, (_, i) => ({
  level: i + 1,
  colors: 5,
  empties: 2,
  targetMoves: 9 + i * 0.75,
  seed: 20260101 + i * 131
}))

export function cloneTubes(tubes) {
  return tubes.map((tube) => tube.slice())
}

function makeRng(seed) {
  let t = seed >>> 0
  return function rng() {
    t += 0x6d2b79f5
    let r = t
    r = Math.imul(r ^ (r >>> 15), r | 1)
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

function topRun(tube) {
  if (!tube.length) return null
  const color = tube[tube.length - 1]
  let count = 1
  for (let i = tube.length - 2; i >= 0; i--) {
    if (tube[i] !== color) break
    count++
  }
  return { color, count }
}

export function isSolved(tubes) {
  return tubes.every((tube) => {
    if (tube.length === 0) return true
    return tube.length === CAPACITY && tube.every((c) => c === tube[0])
  })
}

function shuffledTubes(colors, empties, rng) {
  const units = []
  for (let c = 0; c < colors; c++) {
    for (let i = 0; i < CAPACITY; i++) units.push(c)
  }
  for (let i = units.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = units[i]
    units[i] = units[j]
    units[j] = tmp
  }
  const tubes = []
  for (let t = 0; t < colors; t++) {
    tubes.push(units.slice(t * CAPACITY, (t + 1) * CAPACITY))
  }
  for (let e = 0; e < empties; e++) tubes.push([])
  return tubes
}

function isUniformFull(tube) {
  return tube.length === CAPACITY && tube.every((c) => c === tube[0])
}

export function createLevel(levelNumber) {
  const index = Math.max(0, Math.min(TOTAL_LEVELS - 1, levelNumber - 1))
  const cfg = LEVELS[index]
  let best = null
  let bestScore = Infinity

  for (let attempt = 0; attempt < 40; attempt++) {
    const rng = makeRng(cfg.seed + attempt * 7919)
    const tubes = shuffledTubes(cfg.colors, cfg.empties, rng)
    if (tubes.some(isUniformFull)) continue
    const solution = findSolution(tubes)
    if (!solution || solution.length < 6) continue
    const score = Math.abs(solution.length - cfg.targetMoves) + (solution.length < 9 ? 2 : 0)
    if (score < bestScore) {
      bestScore = score
      best = tubes
      if (score <= 0.5) break
    }
  }

  return best || shuffledTubes(cfg.colors, cfg.empties, makeRng(cfg.seed))
}

export function pourAmount(tubes, from, to) {
  if (from === to || from < 0 || to < 0 || from >= tubes.length || to >= tubes.length) return 0
  const src = tubes[from]
  const dest = tubes[to]
  if (!src.length || dest.length >= CAPACITY) return 0
  const run = topRun(src)
  if (dest.length && dest[dest.length - 1] !== run.color) return 0
  return Math.min(run.count, CAPACITY - dest.length)
}

export function canPour(tubes, from, to) {
  return pourAmount(tubes, from, to) > 0
}

export function pour(tubes, from, to) {
  const amount = pourAmount(tubes, from, to)
  if (!amount) return null
  const next = cloneTubes(tubes)
  for (let i = 0; i < amount; i++) next[from].pop()
  for (let i = 0; i < amount; i++) next[to].push(tubes[from][tubes[from].length - 1])
  return { tubes: next, amount }
}

export function completedCount(tubes) {
  return tubes.filter((tube) => tube.length === CAPACITY && tube.every((c) => c === tube[0])).length
}

function serialize(tubes) {
  return tubes.map((tube) => tube.join('')).sort().join('|')
}

function movesFrom(state) {
  const moves = []
  for (let from = 0; from < state.length; from++) {
    const src = state[from]
    if (!src.length) continue
    const run = topRun(src)
    for (let to = 0; to < state.length; to++) {
      if (from === to) continue
      const amount = pourAmount(state, from, to)
      if (!amount) continue
      let score = 0
      if (src.length - amount === 0) score += 120
      if (state[to].length === 0) score -= 20
      const after = state[to].concat(Array(amount).fill(run.color))
      if (after.length === CAPACITY && after.every((c) => c === run.color)) score += 100
      if (amount === run.count) score += 10
      moves.push({ from, to, amount, color: run.color, score })
    }
  }
  return moves.sort((a, b) => b.score - a.score)
}

function applyMove(state, move) {
  const next = cloneTubes(state)
  for (let i = 0; i < move.amount; i++) next[move.from].pop()
  for (let i = 0; i < move.amount; i++) next[move.to].push(move.color)
  return next
}

export function findSolution(tubes) {
  const visited = new Set()
  const nodes = { count: 0 }
  const MAX_NODES = 60000

  function dfs(state) {
    if (isSolved(state)) return []
    if (++nodes.count > MAX_NODES) return null
    const key = serialize(state)
    if (visited.has(key)) return null
    visited.add(key)

    for (const move of movesFrom(state)) {
      const tail = dfs(applyMove(state, move))
      if (tail) return [move, ...tail]
    }
    return null
  }

  const solution = dfs(cloneTubes(tubes))
  if (!solution || !solution.length) return null
  return solution.map((move) => ({ from: move.from, to: move.to }))
}

export function findHint(tubes) {
  const solution = findSolution(tubes)
  return solution && solution.length ? solution[0] : null
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds))
  const m = String(Math.floor(s / 60)).padStart(2, '0')
  const sec = String(s % 60).padStart(2, '0')
  return `${m}:${sec}`
}
