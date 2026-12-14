// Time is in seconds. Paths are arrays of [x,y] coordinates in local units.
function finite(...values) {
  if (!values.every(Number.isFinite)) throw new TypeError('Expected finite numeric parameters')
}

export function phase(t, period) {
  finite(t, period)
  if (period <= 0) throw new RangeError('Period must be positive')
  return (t / period) - Math.floor(t / period)
}

export function progress(t, start, duration) {
  finite(t, start, duration)
  if (duration <= 0) throw new RangeError('Duration must be positive')
  return Math.min(1, Math.max(0, (t - start) / duration))
}

export function smooth(u) {
  return u * u * (3 - 2 * u)
}

// Stationary start and end. Peak is a fraction of the journey past the target.
export function settle(u, peak = 0.08, turn = 0.7) {
  finite(u, peak, turn)
  if (turn <= 0 || turn >= 1 || peak < 0) throw new RangeError('Invalid overshoot')
  if (u <= 0 || u >= 1) return u <= 0 ? 0 : 1
  if (!peak) return smooth(u)
  return u < turn ? (1 + peak) * smooth(u / turn)
    : 1 + peak * (1 - smooth((u - turn) / (1 - turn)))
}

// Length-based reveal and variable-width ribbon on an open sampled curve.
// Evaluate centre points once, then split drawing at known depth crossings.
export function ribbon(points, widthAt, fraction = 1) {
  if (!Array.isArray(points) || points.length < 2 || typeof widthAt !== 'function')
    throw new TypeError('Pass at least two points and a width function')
  finite(fraction)
  const line = [], lengths = []
  let total = 0
  for (const pt of points) {
    if (!Array.isArray(pt) || pt.length !== 2) throw new TypeError('Expected [x,y]')
    finite(...pt)
    const prev = line.at(-1)
    if (prev) {
      const dist = Math.hypot(pt[0] - prev[0], pt[1] - prev[1])
      if (dist < 1e-8) continue
      total += dist
    }
    line.push(pt)
    lengths.push(total)
  }
  if (!total || fraction <= 0) return []
  const stop = total * Math.min(1, fraction)
  const left = [], right = []
  for (let i = 0; i < line.length; i++) {
    const a = line[Math.max(0, i - 1)]
    const b = line[Math.min(line.length - 1, i + 1)]
    let [x, y] = line[i]
    if (lengths[i] > stop) {
      const f = (stop - lengths[i-1]) / (lengths[i] - lengths[i-1])
      x = a[0] + (x - a[0]) * f
      y = a[1] + (y - a[1]) * f
    }
    let dx = b[0] - a[0], dy = b[1] - a[1]
    if (Math.hypot(dx, dy) < 1e-8) {
      dx = line[i][0] - a[0]
      dy = line[i][1] - a[1]
    }
    const width = widthAt(Math.min(lengths[i], stop) / stop)
    finite(width)
    if (width < 0) throw new RangeError('Width must be non-negative')
    const scale = width / (2 * Math.hypot(dx, dy))
    left.push([x - dy * scale, y + dx * scale])
    right.push([x + dy * scale, y - dx * scale])
    if (lengths[i] >= stop) break
  }
  return left.concat(right.reverse())
}

// Deterministic scanline windows. Sample a clean source surface, never the previous output.
export function glitchBands(t, start, duration, height, amplitude, seed = 1, count = 6) {
  const u = progress(t, start, duration)
  finite(height, amplitude, seed, count)
  if (!Number.isInteger(height) || height < 1 || !Number.isInteger(count) ||
      count < 0 || count > 2048 || amplitude < 0) throw new RangeError('Invalid band parameters')
  if (u <= 0 || u >= 1 || !amplitude) return []
  let state = (seed ^ Math.floor((t - start) * 24)) >>> 0
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  return Array.from({length: count}, () => {
    const h = Math.max(1, Math.round(height * (0.004 + 0.035 * random())))
    const y = Math.floor(random() * (height - h + 1))
    return {y, h, dx: Math.round((2 * random() - 1) * amplitude * Math.sin(Math.PI * u))}
  })
}
