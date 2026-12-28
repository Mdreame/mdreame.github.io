<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { withBase } from 'vitepress'
import wiki from 'virtual:wiki-backlinks'

interface GNode {
  id: string
  x: number
  y: number
  r: number
  deg: number
}

const canvasRef = ref<HTMLCanvasElement | null>(null)
const wrapRef = ref<HTMLDivElement | null>(null)
const hoverLabel = ref('')
const noteCount = wiki.notes.length
const linkCount = wiki.links.length

let nodes: GNode[] = []
let scale = 1
let offsetX = 0
let offsetY = 0
let hovered: GNode | null = null
let resizeObserver: ResizeObserver | null = null
let themeObserver: MutationObserver | null = null

function layout(width: number, height: number) {
  const index = new Map<string, GNode>()
  const deg = new Map<string, number>()
  for (const l of wiki.links) {
    deg.set(l.source, (deg.get(l.source) || 0) + 1)
    deg.set(l.target, (deg.get(l.target) || 0) + 1)
  }
  const radius = Math.min(width, height) * 0.36
  nodes = wiki.notes.map((id, i) => {
    const angle = (i / Math.max(wiki.notes.length, 1)) * Math.PI * 2
    const d = deg.get(id) || 0
    const node: GNode = {
      id,
      x: Math.cos(angle) * radius * (0.4 + (i % 3) * 0.25),
      y: Math.sin(angle) * radius * (0.4 + (i % 3) * 0.25),
      r: 5 + Math.min(d, 6) * 1.4,
      deg: d,
    }
    index.set(id, node)
    return node
  })

  const edges = wiki.links
    .map((l) => ({ a: index.get(l.source), b: index.get(l.target) }))
    .filter((e): e is { a: GNode; b: GNode } => Boolean(e.a && e.b))

  for (let step = 0; step < 320; step++) {
    const fx = new Float64Array(nodes.length)
    const fy = new Float64Array(nodes.length)
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const dx = nodes[i].x - nodes[j].x
        const dy = nodes[i].y - nodes[j].y
        const dist2 = Math.max(dx * dx + dy * dy, 25)
        const dist = Math.sqrt(dist2)
        const force = 4200 / dist2
        const ux = (dx / dist) * force
        const uy = (dy / dist) * force
        fx[i] += ux; fy[i] += uy
        fx[j] -= ux; fy[j] -= uy
      }
    }
    for (const { a, b } of edges) {
      const dx = b.x - a.x
      const dy = b.y - a.y
      const dist = Math.max(Math.sqrt(dx * dx + dy * dy), 1)
      const force = (dist - 95) * 0.025
      const ux = (dx / dist) * force
      const uy = (dy / dist) * force
      const ia = nodes.indexOf(a)
      const ib = nodes.indexOf(b)
      fx[ia] += ux; fy[ia] += uy
      fx[ib] -= ux; fy[ib] -= uy
    }
    for (let i = 0; i < nodes.length; i++) {
      fx[i] -= nodes[i].x * 0.012
      fy[i] -= nodes[i].y * 0.012
    }
    const damp = 0.78 - step * 0.0012
    for (let i = 0; i < nodes.length; i++) {
      nodes[i].x += Math.max(-18, Math.min(18, fx[i])) * Math.max(damp, 0.35)
      nodes[i].y += Math.max(-18, Math.min(18, fy[i])) * Math.max(damp, 0.35)
    }
  }

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  for (const n of nodes) {
    minX = Math.min(minX, n.x - n.r - 45)
    maxX = Math.max(maxX, n.x + n.r + 45)
    minY = Math.min(minY, n.y - n.r - 20)
    maxY = Math.max(maxY, n.y + n.r + 20)
  }
  scale = Math.min((width - 24) / Math.max(maxX - minX, 1), (height - 24) / Math.max(maxY - minY, 1), 1.4)
  offsetX = width / 2 - ((minX + maxX) / 2) * scale
  offsetY = height / 2 - ((minY + maxY) / 2) * scale
}

function draw() {
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const cssWidth = canvas.clientWidth
  const cssHeight = canvas.clientHeight
  const dpr = window.devicePixelRatio || 1
  canvas.width = Math.round(cssWidth * dpr)
  canvas.height = Math.round(cssHeight * dpr)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, cssWidth, cssHeight)

  const style = getComputedStyle(document.documentElement)
  const isDark = document.documentElement.classList.contains('dark')
  const lineColor = isDark ? 'rgba(148, 163, 184, 0.28)' : 'rgba(100, 116, 139, 0.24)'
  const nodeColor = style.getPropertyValue('--vp-c-brand-1').trim() || '#6366f1'
  const labelColor = isDark ? '#cbd5e1' : '#334155'
  const activeColor = isDark ? '#f472b6' : '#db2777'

  const index = new Map(wiki.notes.map((id, i) => [id, nodes[i]]))
  ctx.lineWidth = 1.2
  for (const l of wiki.links) {
    const a = index.get(l.source)
    const b = index.get(l.target)
    if (!a || !b) continue
    const active = hovered && (hovered === a || hovered === b)
    ctx.strokeStyle = active ? activeColor : lineColor
    ctx.beginPath()
    ctx.moveTo(offsetX + a.x * scale, offsetY + a.y * scale)
    ctx.lineTo(offsetX + b.x * scale, offsetY + b.y * scale)
    ctx.stroke()
  }

  ctx.font = '11px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif'
  ctx.textAlign = 'center'
  for (const n of nodes) {
    const x = offsetX + n.x * scale
    const y = offsetY + n.y * scale
    const active = hovered === n
    ctx.fillStyle = active ? activeColor : nodeColor
    ctx.beginPath()
    ctx.arc(x, y, n.r * (active ? 1.25 : 1), 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = active ? activeColor : labelColor
    ctx.fillText(n.id.split('/').pop() || n.id, x, y + n.r * scale + 13)
  }
}

function findNode(event: MouseEvent): GNode | null {
  const canvas = canvasRef.value
  if (!canvas) return null
  const rect = canvas.getBoundingClientRect()
  const mx = event.clientX - rect.left
  const my = event.clientY - rect.top
  let best: GNode | null = null
  let bestDist = Infinity
  for (const n of nodes) {
    const x = offsetX + n.x * scale
    const y = offsetY + n.y * scale
    const d = Math.hypot(mx - x, my - y)
    if (d < Math.max(n.r * scale + 8, 14) && d < bestDist) {
      best = n
      bestDist = d
    }
  }
  return best
}

function onMove(event: MouseEvent) {
  const hit = findNode(event)
  if (hit !== hovered) {
    hovered = hit
    hoverLabel.value = hit ? hit.id : ''
    draw()
  }
}

function onClick(event: MouseEvent) {
  const hit = findNode(event)
  if (hit) {
    window.location.href = withBase('/' + hit.id.split('/').map(encodeURIComponent).join('/') + '.html')
  }
}

onMounted(() => {
  const wrap = wrapRef.value
  if (!wrap) return
  const render = () => {
    layout(wrap.clientWidth, 520)
    draw()
  }
  render()
  resizeObserver = new ResizeObserver(render)
  resizeObserver.observe(wrap)
  themeObserver = new MutationObserver(() => draw())
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  themeObserver?.disconnect()
})
</script>

<template>
  <div ref="wrapRef" class="wiki-graph">
    <div class="wiki-graph-meta">
      <span>{{ noteCount }} 篇笔记 · {{ linkCount }} 条双链</span>
      <span v-if="hoverLabel" class="wiki-graph-hover">点击打开：{{ hoverLabel }}</span>
      <span v-else class="wiki-graph-hint">悬停查看，点击跳转</span>
    </div>
    <canvas
      ref="canvasRef"
      class="wiki-graph-canvas"
      height="520"
      @mousemove="onMove"
      @mouseleave="hovered = null; hoverLabel = ''; draw()"
      @click="onClick"
    />
  </div>
</template>
