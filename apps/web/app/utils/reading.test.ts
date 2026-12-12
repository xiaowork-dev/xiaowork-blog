import { describe, expect, it } from 'vitest'
import { activeHeading, readingProgress } from './reading'

describe('article reading position', () => {
  it('counts a short body behind a tall cover only when it comes into view', () => {
    expect(readingProgress(0, 1100, 800)).toBe(0)
    expect(readingProgress(150, 950, 800)).toBe(0.5)
    expect(readingProgress(300, 800, 800)).toBe(1)
  })

  it('handles a fully visible article, comments and overscroll', () => {
    expect(readingProgress(0, 800, 800)).toBe(1)
    expect(readingProgress(0, 450, 800)).toBe(1)
    expect(readingProgress(1800, -200, 800)).toBe(1)
    expect(readingProgress(-30, 1600, 800)).toBe(0)
  })

  it('highlights the preceding section on direct jumps and reverse scrolling', () => {
    let scrollY = 0
    const headings = [200, 400, 650, 1000].map((y, i) => ({
      id: `s${i}`, getBoundingClientRect: () => ({ top: y - scrollY }),
    }))
    expect(activeHeading([], 84)).toBe('')
    expect(activeHeading(headings, 84)).toBe('')
    scrollY = 1100
    expect(activeHeading(headings, 84)).toBe('s3')
    scrollY = 566
    expect(activeHeading(headings, 84)).toBe('s2')
    scrollY--
    expect(activeHeading(headings, 84)).toBe('s1')
    scrollY = 120
    expect(activeHeading(headings, 84)).toBe('s0')
  })
})
