import { beforeEach, describe, expect, it } from 'vitest'
import type { PortfolioData } from './portfolio'
import { loadPortfolioData, savePortfolioData, validPortfolioData } from './storage'

const valid: PortfolioData = {
  transactions: [
    { id: 'tx', date: '2025-01-10', type: 'deposit', amount: 100, note: '' },
  ],
  snapshots: [
    { id: 'snap', date: '2025-02-01', value: 105, flatex: '' },
  ],
}

describe('portfolio storage', () => {
  beforeEach(() => localStorage.clear())

  it('accepts valid data and rejects malformed data', () => {
    expect(validPortfolioData(valid)).toBe(true)
    expect(validPortfolioData({ transactions: [], snapshots: 'bad' })).toBe(false)
    expect(validPortfolioData({
      transactions: [{ id: 'tx', date: '2025-02-30', type: 'deposit', amount: 100, note: '' }],
      snapshots: [],
    })).toBe(false)
    expect(validPortfolioData({
      transactions: [{ id: 'tx', date: '2025-01-10', type: 'unknown', amount: 100, note: '' }],
      snapshots: [],
    })).toBe(false)
  })

  it('round-trips data and falls back safely', () => {
    expect(savePortfolioData(valid)).toBe(true)
    expect(loadPortfolioData()).toEqual(valid)
    localStorage.setItem('flatex-portfolio-v1', '{bad')
    expect(loadPortfolioData()).toEqual({ transactions: [], snapshots: [] })
  })
})
