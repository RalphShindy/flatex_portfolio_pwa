export type TransactionType = 'deposit' | 'dividend' | 'tax'

export interface Transaction {
  id: string
  date: string
  type: TransactionType
  amount: number
  note: string
}

export interface Snapshot {
  id: string
  date: string
  value: number
  flatex: number | ''
}

export interface PortfolioData {
  transactions: Transaction[]
  snapshots: Snapshot[]
}

export interface CashFlow {
  d: string
  v: number
}

export function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year, month - 1, day, 12)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}

export function makeId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID()
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

export function formatMoney(value: number) {
  return new Intl.NumberFormat('de-AT', { style: 'currency', currency: 'EUR' }).format(value)
}

export function formatPercent(value: number) {
  return new Intl.NumberFormat('de-AT', {
    style: 'percent',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

export function formatDate(value: string) {
  if (!validDate(value)) return '–'
  const [year, month, day] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('de-AT').format(new Date(year, month - 1, day, 12))
}

export function sumTransactions(data: PortfolioData, type: TransactionType) {
  return data.transactions
    .filter((transaction) => transaction.type === type)
    .reduce((total, transaction) => total + Number(transaction.amount), 0)
}

export function lastSnapshot(data: PortfolioData) {
  return [...data.snapshots].sort((a, b) => b.date.localeCompare(a.date))[0] ?? null
}

export function calculateXirr(flows: CashFlow[]) {
  if (flows.length < 2 || !flows.some((flow) => flow.v < 0) || !flows.some((flow) => flow.v > 0)) return null
  const start = Math.min(...flows.map((flow) => new Date(`${flow.d}T12:00:00`).getTime()))
  const years = flows.map((flow) => (new Date(`${flow.d}T12:00:00`).getTime() - start) / 86400000 / 365)
  const calculate = (rate: number) =>
    flows.reduce((total, flow, index) => total + flow.v / Math.pow(1 + rate, years[index]), 0)

  let low = -0.9999
  let high = 1
  let lowValue = calculate(low)
  let highValue = calculate(high)
  while (lowValue * highValue > 0 && high < 1e6) {
    high = high * 2 + 1
    highValue = calculate(high)
  }
  if (!Number.isFinite(lowValue) || !Number.isFinite(highValue) || lowValue * highValue > 0) return null

  for (let index = 0; index < 220; index += 1) {
    const mid = (low + high) / 2
    const midValue = calculate(mid)
    if (!Number.isFinite(midValue)) return null
    if (Math.abs(midValue) < 1e-8) return mid
    if (lowValue * midValue <= 0) {
      high = mid
      highValue = midValue
    } else {
      low = mid
      lowValue = midValue
    }
  }
  return (low + high) / 2
}

export function calculateMetrics(data: PortfolioData) {
  const snapshot = lastSnapshot(data)
  const deposits = sumTransactions(data, 'deposit')
  const dividends = sumTransactions(data, 'dividend')
  const tax = sumTransactions(data, 'tax')
  const gain = snapshot ? Number(snapshot.value) - deposits : null
  const simpleReturn = deposits > 0 && snapshot ? gain! / deposits : null
  const flows = data.transactions
    .filter((transaction) => transaction.type === 'deposit')
    .map((transaction) => ({ d: transaction.date, v: -Number(transaction.amount) }))
  if (snapshot) flows.push({ d: snapshot.date, v: Number(snapshot.value) })
  const xirr = calculateXirr(flows)
  const flatexGain = snapshot && snapshot.flatex !== '' && snapshot.flatex != null
    ? Number(snapshot.flatex)
    : null
  const legacyNet = flatexGain === null || gain === null
    ? null
    : flatexGain * 0.725 + gain - flatexGain
  const firstDeposit = data.transactions
    .filter((transaction) => transaction.type === 'deposit')
    .map((transaction) => transaction.date)
    .sort()[0]

  return {
    currentValue: snapshot ? formatMoney(Number(snapshot.value)) : '–',
    snapshotDate: snapshot ? `Stand vom ${formatDate(snapshot.date)}` : 'Noch kein Depotstand erfasst',
    totalDeposits: formatMoney(deposits),
    totalGain: gain === null ? '–' : formatMoney(gain),
    gainClass: gain != null && gain < 0 ? 'negative' : 'positive',
    simpleReturn: simpleReturn === null ? '–' : formatPercent(simpleReturn),
    xirr: xirr === null ? '–' : formatPercent(xirr),
    xirrHint: xirr === null
      ? 'Einzahlungen und ein Depotstand mit positivem Endwert erforderlich'
      : 'Annualisiert; basierend auf Einzahlungen und letztem Depotstand',
    dividends: formatMoney(dividends),
    taxPaid: formatMoney(tax),
    grossedTax: formatMoney(tax / 0.275),
    flatexGain: flatexGain === null ? '–' : formatMoney(flatexGain),
    legacyNet: legacyNet === null ? '–' : formatMoney(legacyNet),
    firstDeposit: firstDeposit ? formatDate(firstDeposit) : '–',
    chartHint: data.snapshots.length < 2
      ? 'Erfasse mindestens zwei Depotstände, um die Entwicklung zu sehen.'
      : `${data.snapshots.length} Depotstände · Gesamtwert inklusive Cash`,
  }
}
