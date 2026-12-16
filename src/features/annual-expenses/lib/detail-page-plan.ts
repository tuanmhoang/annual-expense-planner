/** Return indexes before which a new page is needed for a consecutive run of fitting cards. */
export function planDetailPages(heights: number[], firstCapacity: number, pageCapacity: number): number[] {
  if (!heights.length) return []
  type Candidate = { breaks: number[]; loads: number[]; pages: number }
  let best: Candidate | undefined
  const variance = (loads: number[]) => {
    const mean = loads.reduce((sum, load) => sum + load, 0) / loads.length
    return loads.reduce((sum, load) => sum + (load - mean) ** 2, 0)
  }
  const visit = (index: number, capacity: number, breaks: number[], loads: number[], pageCount: number) => {
    if (best && pageCount > best.pages) return
    if (index === heights.length) {
      const candidate = { breaks, loads, pages: pageCount }
      if (!best || candidate.pages < best.pages || (candidate.pages === best.pages && variance(candidate.loads) < variance(best.loads))) best = candidate
      return
    }
    let load = 0
    for (let end = index; end < heights.length; end++) {
      load += heights[end]
      if (load > capacity + 1e-8) break
      const next = end + 1
      visit(next, pageCapacity, next < heights.length ? [...breaks, next] : breaks, [...loads, load], pageCount + 1)
    }
  }
  // Only leave the current page unused if its remaining space cannot hold the first card.
  if (heights[0] <= firstCapacity) visit(0, firstCapacity, [], [], 0)
  else visit(0, pageCapacity, [0], [], 1)
  return best?.breaks ?? []
}
