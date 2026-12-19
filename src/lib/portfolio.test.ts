import { describe, expect, it } from 'vitest'
import {
  calculateMetrics,
  calculateXirr,
  formatDate,
  validDate,
  type PortfolioData,
} from './portfolio'

const data: PortfolioData = {
  transactions: [
    { id: 'd1', date: '2025-01-10', type: 'deposit', amount: 10000, note: 'Start' },
    { id: 'd2', date: '2025-04-15', type: 'deposit', amount: 2500, note: '' },
    { id: 'd3', date: '2025-09-01', type: 'deposit', amount: 1500, note: '' },
    { id: 'v1', date: '2025-05-20', type: 'dividend', amount: 125.75, note: '' },
    { id: 'v2', date: '2025-10-15', type: 'dividend', amount: 84.25, note: '' },
    { id: 't1', date: '2025-06-30', type: 'tax', amount: 42.5, note: '' },
    { id: 't2', date: '2025-11-30', type: 'tax', amount: 18.75, note: '' },
  ],
  snapshots: [
    { id: 's1', date: '2025-02-01', value: 10250.5, flatex: '' },
    { id: 's2', date: '2025-05-01', value: 12800.25, flatex: 210.5 },
    { id: 's3', date: '2025-08-01', value: 14125.75, flatex: 875.25 },
    { id: 's4', date: '2025-11-01', value: 15980.4, flatex: 1880.4 },
    { id: 's5', date: '2025-12-15', value: 17642.85, flatex: 2642.85 },
  ],
}

describe('portfolio logic', () => {
  it('calculates all dashboard metrics from the latest snapshot', () => {
    const metrics = calculateMetrics(data)
    expect(metrics.currentValue).toBe('€ 17.642,85')
    expect(metrics.totalDeposits).toBe('€ 14.000,00')
    expect(metrics.totalGain).toBe('€ 3.642,85')
    expect(metrics.simpleReturn).toBe('26,02 %')
    expect(metrics.xirr).toBe('32,61 %')
    expect(metrics.dividends).toBe('€ 210,00')
    expect(metrics.taxPaid).toBe('€ 61,25')
    expect(metrics.grossedTax).toBe('€ 222,73')
    expect(metrics.flatexGain).toBe('€ 2.642,85')
    expect(metrics.legacyNet).toBe('€ 2.916,07')
    expect(metrics.firstDeposit).toBe('10.1.2025')
  })

  it('handles empty and negative portfolio states', () => {
    expect(calculateMetrics({ transactions: [], snapshots: [] }).currentValue).toBe('–')
    const negative = calculateMetrics({
      transactions: [{ id: 'd', date: '2025-01-01', type: 'deposit', amount: 100, note: '' }],
      snapshots: [{ id: 's', date: '2025-02-01', value: 50, flatex: '' }],
    })
    expect(negative.totalGain).toBe('-€ 50,00')
    expect(negative.gainClass).toBe('negative')
    expect(negative.simpleReturn).toBe('-50,00 %')
  })

  it('calculates XIRR and rejects insufficient or invalid flows', () => {
    expect(calculateXirr([
      { d: '2025-01-01', v: -1000 },
      { d: '2025-12-31', v: 1100 },
    ])).toBeCloseTo(0.1, 2)
    expect(calculateXirr([{ d: '2025-01-01', v: -1000 }])).toBeNull()
    expect(calculateXirr([{ d: '2025-01-01', v: 1000 }, { d: '2025-02-01', v: 100 }])).toBeNull()
  })

  it('validates real calendar dates', () => {
    expect(validDate('2024-02-29')).toBe(true)
    expect(validDate('2025-02-29')).toBe(false)
    expect(validDate('2025-13-01')).toBe(false)
    expect(formatDate('2025-01-10')).toBe('10.1.2025')
  })
})
