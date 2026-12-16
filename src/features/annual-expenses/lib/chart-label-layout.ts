export type ChartLabel = { text: string; center: number; baseline: number; width: number }
export type PlacedChartLabel = ChartLabel & { left: number; right: number; top: number; bottom: number }
type ChartBounds = { left: number; right: number; top: number; bottom: number }

/** Place measured labels without crossing other labels or visible average lines. */
export function placeChartLabels(labels: ChartLabel[], bounds: ChartBounds, averageLines: number[], height: number) {
  const placed: PlacedChartLabel[] = []
  let omitted = 0
  const gap = 0.5
  for (const label of labels) {
    if (label.width > bounds.right - bounds.left) { omitted++; continue }
    const center = Math.max(bounds.left + label.width / 2, Math.min(bounds.right - label.width / 2, label.center))
    let result: PlacedChartLabel | undefined
    for (const offset of [0, -4, 4, -8, 8, -12, 12, -16, 16]) {
      const baseline = label.baseline + offset
      const candidate = { ...label, center, baseline, left: center - label.width / 2, right: center + label.width / 2, top: baseline - height, bottom: baseline + 0.5 }
      if (candidate.top < bounds.top || candidate.bottom > bounds.bottom) continue
      if (averageLines.some(line => line >= candidate.top - gap && line <= candidate.bottom + gap)) continue
      if (placed.some(other => candidate.left < other.right + gap && candidate.right > other.left - gap && candidate.top < other.bottom + gap && candidate.bottom > other.top - gap)) continue
      result = candidate
      break
    }
    if (result) placed.push(result)
    else omitted++
  }
  return { placed, omitted }
}
