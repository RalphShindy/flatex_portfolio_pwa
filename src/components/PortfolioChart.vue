<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { formatDate, type Snapshot } from '../lib/portfolio'

const props = defineProps<{ snapshots: Snapshot[] }>()
const canvas = ref<HTMLCanvasElement | null>(null)
const chartEmpty = ref(false)
let resizeObserver: ResizeObserver | null = null
let resizeTimer: number | undefined

function drawChart() {
  const element = canvas.value
  if (!element) return
  const context = element.getContext('2d')
  if (!context) return
  const rect = element.getBoundingClientRect()
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  const width = Math.max(1, rect.width)
  const height = Math.max(1, rect.height)
  element.width = Math.round(width * dpr)
  element.height = Math.round(height * dpr)
  context.setTransform(dpr, 0, 0, dpr, 0, 0)
  context.clearRect(0, 0, width, height)

  const snapshots = [...props.snapshots].sort((a, b) => a.date.localeCompare(b.date))
  chartEmpty.value = snapshots.length < 2
  if (snapshots.length < 2) return

  const values = snapshots.map((snapshot) => Number(snapshot.value))
  const min = Math.min(...values)
  const max = Math.max(...values)
  const padding = {
    left: Math.max(58, Math.min(75, width * 0.17)),
    right: 16,
    top: 18,
    bottom: 38,
  }
  const chartWidth = width - padding.left - padding.right
  const chartHeight = height - padding.top - padding.bottom
  const y = (value: number) =>
    padding.top + (max === min ? chartHeight / 2 : (max - value) / (max - min) * chartHeight)
  const x = (index: number) => padding.left + index * chartWidth / (snapshots.length - 1)

  context.strokeStyle = '#2b3237'
  context.lineWidth = 1
  context.fillStyle = '#8d969c'
  context.font = '12px -apple-system,system-ui,sans-serif'
  context.textAlign = 'right'
  for (let index = 0; index <= 4; index += 1) {
    const value = min + (max - min) * index / 4
    const yPosition = y(value)
    context.beginPath()
    context.moveTo(padding.left, yPosition)
    context.lineTo(width - padding.right, yPosition)
    context.stroke()
    context.fillText(
      new Intl.NumberFormat('de-AT', { notation: 'compact', maximumFractionDigits: 1 }).format(value) + ' €',
      padding.left - 9,
      yPosition + 4,
    )
  }

  context.beginPath()
  snapshots.forEach((snapshot, index) => {
    if (index) context.lineTo(x(index), y(Number(snapshot.value)))
    else context.moveTo(x(index), y(Number(snapshot.value)))
  })
  const area = context.createLinearGradient(0, padding.top, 0, height - padding.bottom)
  area.addColorStop(0, 'rgba(255,107,0,.24)')
  area.addColorStop(1, 'rgba(255,107,0,.015)')
  context.lineTo(x(snapshots.length - 1), height - padding.bottom)
  context.lineTo(x(0), height - padding.bottom)
  context.closePath()
  context.fillStyle = area
  context.fill()

  context.beginPath()
  snapshots.forEach((snapshot, index) => {
    if (index) context.lineTo(x(index), y(Number(snapshot.value)))
    else context.moveTo(x(index), y(Number(snapshot.value)))
  })
  context.strokeStyle = '#ff6b00'
  context.lineWidth = 3
  context.lineJoin = 'round'
  context.lineCap = 'round'
  context.stroke()

  snapshots.forEach((snapshot, index) => {
    context.fillStyle = '#15191c'
    context.strokeStyle = '#ff6b00'
    context.lineWidth = 2.5
    context.beginPath()
    context.arc(x(index), y(Number(snapshot.value)), 4, 0, Math.PI * 2)
    context.fill()
    context.stroke()
  })

  context.fillStyle = '#8d969c'
  context.textAlign = 'center'
  context.fillText(formatDate(snapshots[0].date), padding.left, height - 12)
  context.fillText(formatDate(snapshots[snapshots.length - 1].date), width - padding.right, height - 12)
}

function scheduleDraw() {
  window.clearTimeout(resizeTimer)
  resizeTimer = window.setTimeout(drawChart, 120)
}

onMounted(() => {
  drawChart()
  window.addEventListener('resize', scheduleDraw)
  if ('ResizeObserver' in window && canvas.value) {
    resizeObserver = new ResizeObserver(drawChart)
    resizeObserver.observe(canvas.value)
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', scheduleDraw)
  resizeObserver?.disconnect()
  window.clearTimeout(resizeTimer)
})

watch(() => props.snapshots, drawChart, { deep: true })
</script>

<template>
  <div class="chart-shell">
    <canvas ref="canvas" width="1000" height="270" aria-label="Diagramm der Depotentwicklung"></canvas>
    <div v-if="chartEmpty" class="chart-empty">
      <strong>Noch nicht genug Daten</strong>
      <span>Erfasse mindestens zwei Depotstände, um die Entwicklung zu sehen.</span>
    </div>
  </div>
</template>
