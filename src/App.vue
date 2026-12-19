<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import PortfolioChart from './components/PortfolioChart.vue'
import {
  calculateMetrics,
  formatDate,
  formatMoney,
  localDate,
  makeId,
  type PortfolioData,
  type Snapshot,
  type Transaction,
  type TransactionType,
} from './lib/portfolio'
import { loadPortfolioData, savePortfolioData, validPortfolioData } from './lib/storage'

const data = ref<PortfolioData>(loadPortfolioData())
const today = localDate()
const editTxId = ref<string | null>(null)
const editSnapId = ref<string | null>(null)
const transactionForm = reactive({
  date: today,
  type: 'deposit' as TransactionType,
  amount: '',
  note: '',
})
const snapshotForm = reactive({ date: today, value: '', flatex: '' })
const importFile = ref<HTMLInputElement | null>(null)

const metrics = computed(() => calculateMetrics(data.value))
const sortedTransactions = computed(() =>
  [...data.value.transactions].sort((a, b) => b.date.localeCompare(a.date)),
)
const sortedSnapshots = computed(() =>
  [...data.value.snapshots].sort((a, b) => b.date.localeCompare(a.date)),
)
const typeName: Record<TransactionType, string> = {
  deposit: 'Einzahlung',
  dividend: 'Dividende netto',
  tax: 'KESt Thesaurierung',
}

function persist(nextData: PortfolioData) {
  if (!savePortfolioData(nextData)) {
    alert('Die Daten konnten nicht gespeichert werden. Prüfe den verfügbaren Browser-Speicher.')
    return false
  }
  data.value = nextData
  return true
}

function resetTransactionForm() {
  editTxId.value = null
  Object.assign(transactionForm, { date: today, type: 'deposit', amount: '', note: '' })
}

function resetSnapshotForm() {
  editSnapId.value = null
  Object.assign(snapshotForm, { date: today, value: '', flatex: '' })
}

function submitTransaction() {
  const amount = Number(transactionForm.amount)
  if (!transactionForm.date || !(amount > 0)) return
  const transaction: Transaction = {
    id: editTxId.value ?? makeId(),
    date: transactionForm.date,
    type: transactionForm.type,
    amount,
    note: transactionForm.note.trim(),
  }
  const nextData = {
    ...data.value,
    transactions: editTxId.value
      ? data.value.transactions.map((item) => item.id === editTxId.value ? transaction : item)
      : [...data.value.transactions, transaction],
  }
  if (persist(nextData)) resetTransactionForm()
}

function submitSnapshot() {
  const value = Number(snapshotForm.value)
  if (!snapshotForm.date || !(value >= 0)) return
  const snapshot: Snapshot = {
    id: editSnapId.value ?? makeId(),
    date: snapshotForm.date,
    value,
    flatex: snapshotForm.flatex === '' ? '' : Number(snapshotForm.flatex),
  }
  const nextData = {
    ...data.value,
    snapshots: editSnapId.value
      ? data.value.snapshots.map((item) => item.id === editSnapId.value ? snapshot : item)
      : [...data.value.snapshots, snapshot],
  }
  if (persist(nextData)) resetSnapshotForm()
}

function editTransaction(transaction: Transaction) {
  editTxId.value = transaction.id
  Object.assign(transactionForm, transaction)
  transactionForm.amount = String(transaction.amount)
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function editSnapshot(snapshot: Snapshot) {
  editSnapId.value = snapshot.id
  Object.assign(snapshotForm, {
    date: snapshot.date,
    value: String(snapshot.value),
    flatex: snapshot.flatex === '' || snapshot.flatex == null ? '' : String(snapshot.flatex),
  })
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function deleteTransaction(id: string) {
  if (!confirm('Diese Transaktion wirklich löschen?')) return
  persist({ ...data.value, transactions: data.value.transactions.filter((item) => item.id !== id) })
}

function deleteSnapshot(id: string) {
  if (!confirm('Diesen Depotstand wirklich löschen?')) return
  persist({ ...data.value, snapshots: data.value.snapshots.filter((item) => item.id !== id) })
}

function download(blob: Blob, name: string) {
  const anchor = document.createElement('a')
  const url = URL.createObjectURL(blob)
  anchor.href = url
  anchor.download = name
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

function exportBackup() {
  const blob = new Blob([
    JSON.stringify({ ...data.value, exportedAt: new Date().toISOString(), formatVersion: 1 }, null, 2),
  ], { type: 'application/json' })
  download(blob, `flatex-backup-${today}.json`)
}

function exportCsv() {
  const lines = [
    ['Datum', 'Typ', 'Betrag EUR', 'Notiz'],
    ...data.value.transactions.map((transaction) => [
      transaction.date,
      typeName[transaction.type],
      Number(transaction.amount).toFixed(2),
      transaction.note || '',
    ]),
  ]
  const csv = lines
    .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(';'))
    .join('\r\n')
  download(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }), `flatex-transaktionen-${today}.csv`)
}

async function importBackup(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    const parsed = JSON.parse(await file.text()) as unknown
    if (!validPortfolioData(parsed)) throw new Error('Ungültiges Backup')
    if (!confirm('Backup importieren und den aktuellen lokalen Datenbestand vollständig ersetzen?')) return
    if (persist(parsed)) alert('Backup erfolgreich importiert.')
  } catch (error) {
    console.error('Backup konnte nicht importiert werden.', error)
    alert('Datei ist kein gültiges Flatex-Portfolio-Backup.')
  } finally {
    input.value = ''
  }
}
</script>

<template>
  <header>
    <h1>Flatex Portfolio</h1>
    <p>Lokale Vermögensübersicht · Daten bleiben in diesem Browser</p>
  </header>

  <main>
    <div class="toolbar">
      <button @click="exportBackup">Backup exportieren</button>
      <button class="secondary" @click="importFile?.click()">Backup importieren</button>
      <input ref="importFile" type="file" accept="application/json,.json" hidden @change="importBackup">
      <button class="secondary" @click="exportCsv">Transaktionen als CSV</button>
    </div>

    <div class="grid">
      <div class="card"><div class="metric-label">Aktueller Depotwert inkl. Cash</div><div class="metric">{{ metrics.currentValue }}</div><div class="sub">{{ metrics.snapshotDate }}</div></div>
      <div class="card"><div class="metric-label">Externe Einzahlungen</div><div class="metric">{{ metrics.totalDeposits }}</div><div class="sub">Nur Geld von außerhalb Flatex</div></div>
      <div class="card"><div class="metric-label">Gesamtdifferenz</div><div class="metric" :class="metrics.gainClass">{{ metrics.totalGain }}</div><div class="sub">Depotwert minus externe Einzahlungen</div></div>
      <div class="card"><div class="metric-label">Einfache Rendite</div><div class="metric">{{ metrics.simpleReturn }}</div><div class="sub">Gesamtdifferenz ÷ Einzahlungen</div></div>
      <div class="card"><div class="metric-label">XIRR (p. a.)</div><div class="metric">{{ metrics.xirr }}</div><div class="sub">{{ metrics.xirrHint }}</div></div>
      <div class="card"><div class="metric-label">Nettodividenden erfasst</div><div class="metric">{{ metrics.dividends }}</div><div class="sub">Informativ; nicht zusätzlich zum Gewinn addiert</div></div>
      <div class="card"><div class="metric-label">Bezahlte KESt erfasst</div><div class="metric">{{ metrics.taxPaid }}</div><div class="sub">Auf thesaurierende Erträge</div></div>
      <div class="card"><div class="metric-label">Abgeleiteter steuerpflichtiger Ertrag</div><div class="metric">{{ metrics.grossedTax }}</div><div class="sub">Erfasste KESt ÷ 27,5 %</div></div>
    </div>

    <section class="two">
      <div class="card">
        <div class="section-head"><h2>Transaktion erfassen</h2></div>
        <form @submit.prevent="submitTransaction">
          <div class="field"><label for="txDate">Datum</label><input id="txDate" v-model="transactionForm.date" type="date" required></div>
          <div class="field"><label for="txType">Art</label><select id="txType" v-model="transactionForm.type"><option value="deposit">Einzahlung</option><option value="dividend">Dividende (netto)</option><option value="tax">KESt auf Thesaurierung</option></select></div>
          <div class="field full"><label for="txAmount">Betrag in Euro</label><input id="txAmount" v-model="transactionForm.amount" type="number" min="0.01" step="0.01" placeholder="z. B. 1.500,00" required></div>
          <div class="field full"><label for="txNote">Notiz (optional)</label><input id="txNote" v-model="transactionForm.note" type="text" maxlength="120" placeholder="z. B. ETF / Buchungstext"></div>
          <div class="form-actions"><button type="submit">{{ editTxId ? 'Änderungen speichern' : 'Transaktion speichern' }}</button><button v-if="editTxId" type="button" class="secondary" @click="resetTransactionForm">Abbrechen</button></div>
        </form>
      </div>
      <div class="card">
        <div class="section-head"><h2>Depotstand erfassen</h2></div>
        <form @submit.prevent="submitSnapshot">
          <div class="field"><label for="snapDate">Stichtag</label><input id="snapDate" v-model="snapshotForm.date" type="date" required></div>
          <div class="field"><label for="snapValue">Gesamtwert inkl. Cash (€)</label><input id="snapValue" v-model="snapshotForm.value" type="number" min="0" step="0.01" placeholder="31.348,26" required></div>
          <div class="field full"><label for="snapFlatex">Flatex-Gewinn laut App (€) – optional</label><input id="snapFlatex" v-model="snapshotForm.flatex" type="number" step="0.01" placeholder="z. B. 3.843,45"></div>
          <div class="form-actions"><button type="submit">{{ editSnapId ? 'Änderungen speichern' : 'Depotstand speichern' }}</button><button v-if="editSnapId" type="button" class="secondary" @click="resetSnapshotForm">Abbrechen</button></div>
        </form>
        <p class="small">Der Flatex-Gewinn wird nur als Vergleichswert gespeichert. Seine genaue Definition ist derzeit unbekannt.</p>
      </div>
    </section>

    <section class="card">
      <div class="section-head"><h2>Depotentwicklung</h2><span class="pill">Historische Stände</span></div>
      <PortfolioChart :snapshots="data.snapshots" />
      <div class="small">{{ metrics.chartHint }}</div>
    </section>

    <section class="two">
      <div class="card">
        <div class="section-head"><h2>Transaktionen</h2><span class="pill">{{ data.transactions.length }} Einträge</span></div>
        <div class="table-wrap">
          <table><thead><tr><th>Datum</th><th>Art</th><th class="num">Betrag</th><th></th></tr></thead><tbody>
            <tr v-for="transaction in sortedTransactions" :key="transaction.id">
              <td>{{ formatDate(transaction.date) }}</td>
              <td><span class="pill">{{ typeName[transaction.type] }}</span><div v-if="transaction.note" class="small">{{ transaction.note }}</div></td>
              <td class="num">{{ formatMoney(transaction.amount) }}</td>
              <td><div class="actions"><button class="secondary" @click="editTransaction(transaction)">Ändern</button><button class="danger" @click="deleteTransaction(transaction.id)">Löschen</button></div></td>
            </tr>
            <tr v-if="!sortedTransactions.length"><td colspan="4" class="empty">Noch keine Transaktionen erfasst.</td></tr>
          </tbody></table>
        </div>
      </div>
      <div class="card">
        <div class="section-head"><h2>Depotstände</h2><span class="pill">{{ data.snapshots.length }} Stände</span></div>
        <div class="table-wrap">
          <table><thead><tr><th>Datum</th><th class="num">Depotwert</th><th class="num">Flatex-Gewinn</th><th></th></tr></thead><tbody>
            <tr v-for="snapshot in sortedSnapshots" :key="snapshot.id">
              <td>{{ formatDate(snapshot.date) }}</td>
              <td class="num">{{ formatMoney(snapshot.value) }}</td>
              <td class="num">{{ snapshot.flatex === '' || snapshot.flatex == null ? '–' : formatMoney(Number(snapshot.flatex)) }}</td>
              <td><div class="actions"><button class="secondary" @click="editSnapshot(snapshot)">Ändern</button><button class="danger" @click="deleteSnapshot(snapshot.id)">Löschen</button></div></td>
            </tr>
            <tr v-if="!sortedSnapshots.length"><td colspan="4" class="empty">Noch keine Depotstände erfasst.</td></tr>
          </tbody></table>
        </div>
      </div>
    </section>

    <section class="card">
      <h2>Weitere Auswertung</h2>
      <div class="table-wrap"><table><tbody>
        <tr><td>Flatex-Gewinn (letzter erfasster Wert)</td><td class="num">{{ metrics.flatexGain }}</td></tr>
        <tr><td>Gewinn nach bisheriger Vergleichsformel <span class="small">(Flatex-Gewinn × 72,5 % + Differenz zum Depotgewinn)</span></td><td class="num">{{ metrics.legacyNet }}</td></tr>
        <tr><td>Startdatum der erfassten Einzahlungen</td><td class="num">{{ metrics.firstDeposit }}</td></tr>
      </tbody></table></div>
      <p class="notice">Wichtig: Die Differenz zwischen Depotwert und Einzahlungen enthält bereits die Auswirkungen von Dividenden, Wiederanlagen und Steuerabbuchungen, soweit sie im erfassten Depotwert enthalten sind. Dividenden und KESt werden daher nicht nochmals zum Gewinn addiert. Die Vergleichsformel „Gewinn nach bisheriger Berechnung“ ist keine bestätigte österreichische Steuerberechnung.</p>
    </section>
    <footer>Die Daten werden ausschließlich lokal in diesem Browser gespeichert. Beim Löschen der Browserdaten oder beim Wechsel des Geräts kann der lokale Datenbestand verloren gehen. Erstelle regelmäßig ein JSON-Backup.</footer>
  </main>
</template>
