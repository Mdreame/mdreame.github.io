<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useData, useRoute, withBase } from 'vitepress'
import tagData from 'virtual:wiki-tags'

const { isDark } = useData()
const route = useRoute()
const STORAGE_KEY = 'wiki-sidebar-collapsed'

// 桌面端：默认展开，收起状态记到 localStorage；移动端：默认收起，仅本次会话内可临时展开
const desktopCollapsed = ref(false)
const mobileOpen = ref(false)
const isMobile = ref(false)

const collapsed = computed(() => (isMobile.value ? !mobileOpen.value : desktopCollapsed.value))

const navItems = [
  { text: '首页', link: '/' },
  { text: '分类', link: '/分类' },
  { text: '标签', link: '/标签' },
  { text: '周记', link: '/cards/Week Notes' },
  { text: '知识图谱', link: '/cards/知识图谱' },
]

const recentNotes = computed(() =>
  [...tagData.notes]
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (a.title || '').localeCompare(b.title || '', 'zh-CN'))
    .slice(0, 5),
)

function isActive(link: string) {
  const current = decodeURIComponent(route.path).replace(/\.html$/, '')
  const target = decodeURIComponent(withBase(link)).replace(/\.html$/, '')
  return target === '/' ? current === '/' || current === '/index' : current === target
}

function applyState() {
  const root = document.documentElement
  root.classList.toggle('ls-mobile', isMobile.value)
  root.classList.toggle('ls-collapsed', !isMobile.value && desktopCollapsed.value)
  root.classList.toggle('ls-mobile-open', isMobile.value && mobileOpen.value)
}

function toggleSidebar() {
  if (isMobile.value) {
    mobileOpen.value = !mobileOpen.value
    return
  }
  desktopCollapsed.value = !desktopCollapsed.value
  try {
    localStorage.setItem(STORAGE_KEY, desktopCollapsed.value ? '1' : '0')
  } catch {
    // 忽略隐私模式下的存储失败
  }
}

function closeSidebar() {
  if (!isMobile.value) return
  mobileOpen.value = false
}

function openSearch() {
  const btn = document.querySelector<HTMLButtonElement>('#local-search button, .VPNavBarSearch button')
  btn?.click()
  if (isMobile.value) closeSidebar()
}

function toggleAppearance() {
  const btn = document.querySelector<HTMLButtonElement>('.VPSwitchAppearance')
  btn?.click()
}

function onResize() {
  const nextMobile = window.innerWidth < 960
  if (nextMobile !== isMobile.value) {
    isMobile.value = nextMobile
    if (nextMobile) mobileOpen.value = false
  }
  applyState()
}

let observer: MutationObserver | null = null
onMounted(() => {
  isMobile.value = window.innerWidth < 960
  mobileOpen.value = false
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    desktopCollapsed.value = saved === '1'
  } catch {
    desktopCollapsed.value = false
  }
  applyState()
  window.addEventListener('resize', onResize)
  observer = new MutationObserver(() => applyState())
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
})

onUnmounted(() => {
  window.removeEventListener('resize', onResize)
  observer?.disconnect()
  document.documentElement.classList.remove('ls-collapsed', 'ls-mobile', 'ls-mobile-open')
})

watch([desktopCollapsed, mobileOpen, isMobile], applyState)
</script>

<template>
  <div class="ls-root">
    <button
      class="ls-reopen"
      type="button"
      aria-label="展开导航"
      @click="toggleSidebar"
    >
      导航
    </button>

    <div
      class="ls-backdrop"
      aria-hidden="true"
      @click="closeSidebar"
    />

    <aside class="ls-sidebar" :aria-hidden="collapsed">
      <div class="ls-head">
        <span class="ls-graph">My Wiki</span>
        <button class="ls-toggle" type="button" @click="toggleSidebar">收起</button>
      </div>

      <div class="ls-tools">
        <button class="ls-tool" type="button" @click="openSearch">搜索</button>
        <button class="ls-tool" type="button" @click="toggleAppearance">
          {{ isDark ? '浅色' : '深色' }}
        </button>
      </div>

      <nav class="ls-nav">
        <a
          v-for="item in navItems"
          :key="item.link"
          :href="withBase(item.link)"
          :class="{ active: isActive(item.link) }"
          @click="closeSidebar"
        >{{ item.text }}</a>
      </nav>

      <div class="ls-section-label">最近笔记</div>
      <nav class="ls-recent">
        <a
          v-for="note in recentNotes"
          :key="note.file"
          :href="note.url"
          @click="closeSidebar"
        >{{ note.title }}</a>
      </nav>
    </aside>
  </div>
</template>
