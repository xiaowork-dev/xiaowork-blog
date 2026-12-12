// Count the title and cover, but not the comments or the neighbouring articles. A short post
// is only complete when the end of its body is actually visible.
export function readingProgress(scrollY: number, bodyBottom: number, viewportHeight: number): number {
  const distance = scrollY + bodyBottom - viewportHeight
  return distance <= 0 ? 1 : Math.min(1, Math.max(0, scrollY / distance))
}

// The last heading above the anchor line owns the current section. Looking at positions instead of
// intersection events also handles large jumps, upward scrolling and images changing the layout.
export function activeHeading(headings: { id: string, getBoundingClientRect(): { top: number } }[], line: number): string {
  let start = 0
  let end = headings.length
  while (start < end) {
    const middle = Math.floor((start + end) / 2)
    if (headings[middle]!.getBoundingClientRect().top <= line) start = middle + 1
    else end = middle
  }
  return headings[start - 1]?.id ?? ''
}
