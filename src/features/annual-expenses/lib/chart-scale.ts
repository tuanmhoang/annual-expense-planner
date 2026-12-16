export type ChartScale = { max: number; ticks: number[] }

/** Use four to six evenly spaced, readable intervals with room above the tallest bar. */
export function chartScale(maximum: number): ChartScale {
  if (!Number.isFinite(maximum) || maximum < 4) return { max: 5, ticks: [0, 1, 2, 3, 4, 5] }
  const target = maximum * 1.05
  const magnitude = 10 ** Math.floor(Math.log10(target / 5))
  const candidates = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10, 20].map(factor => Math.max(1, factor * magnitude))
  const scales = candidates.flatMap(step => {
    const intervals = Math.max(4, Math.ceil(target / step))
    return intervals <= 6 ? [{ step, intervals, max: step * intervals }] : []
  }).sort((a, b) => a.max - b.max || Math.abs(a.intervals - 5) - Math.abs(b.intervals - 5))
  const chosen = scales.find(scale => scale.intervals === 5 && scale.max <= scales[0].max * 1.05) ?? scales[0] ?? { step: target, intervals: 1, max: target }
  return { max: chosen.max, ticks: Array.from({ length: chosen.intervals + 1 }, (_, index) => chosen.step * index) }
}
