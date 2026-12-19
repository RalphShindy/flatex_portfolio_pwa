import { validDate, type PortfolioData, type TransactionType } from './portfolio'

const KEY = 'flatex-portfolio-v1'
const transactionTypes: Record<TransactionType, true> = {
  deposit: true,
  dividend: true,
  tax: true,
}

export function validPortfolioData(value: unknown): value is PortfolioData {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<PortfolioData>
  if (!Array.isArray(candidate.transactions) || !Array.isArray(candidate.snapshots)) return false

  return candidate.transactions.every((transaction) =>
    transaction &&
    typeof transaction.id === 'string' &&
    validDate(transaction.date) &&
    Object.prototype.hasOwnProperty.call(transactionTypes, transaction.type) &&
    Number.isFinite(Number(transaction.amount)) &&
    Number(transaction.amount) > 0 &&
    typeof transaction.note === 'string',
  ) && candidate.snapshots.every((snapshot) =>
    snapshot &&
    typeof snapshot.id === 'string' &&
    validDate(snapshot.date) &&
    Number.isFinite(Number(snapshot.value)) &&
    Number(snapshot.value) >= 0 &&
    (snapshot.flatex === '' || snapshot.flatex == null || Number.isFinite(Number(snapshot.flatex))),
  )
}

export function loadPortfolioData(): PortfolioData {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { transactions: [], snapshots: [] }
    const parsed = JSON.parse(raw) as unknown
    if (validPortfolioData(parsed)) return parsed
  } catch (error) {
    console.error('Lokale Daten konnten nicht geladen werden.', error)
  }
  return { transactions: [], snapshots: [] }
}

export function savePortfolioData(data: PortfolioData) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
    return true
  } catch (error) {
    console.error('Lokale Daten konnten nicht gespeichert werden.', error)
    return false
  }
}
