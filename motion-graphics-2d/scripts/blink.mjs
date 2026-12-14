/** Approximation fitted to the visible red areas in the 777 avatar.
 * All times are in seconds. The result is a local Y scale, left to right.
 * Apply around the centre of each digit, including its clipped highlights.
 */
export function blinkScales(time, {
  period = 4, first = 1.313, stagger = 0.017, sigma = 0.040, depth = 0.86
} = {}) {
  if (![time, period, first, stagger, sigma, depth].every(Number.isFinite) ||
      period <= 0 || sigma <= 0 || depth < 0 || depth > 1) {
    throw new RangeError('Expected finite times, positive period and sigma, and depth within [0, 1].')
  }
  return [0, 1, 2].map(index => {
    const delta = (time - first - index * stagger) % period
    const nearest = delta - period * Math.round(delta / period)
    return 1 - depth * Math.exp(-0.5 * (nearest / sigma) ** 2)
  })
}
