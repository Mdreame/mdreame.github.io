<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useData, useRoute, withBase } from 'vitepress'
import tagData from 'virtual:wiki-tags'

const { isDark } = useData()
const route = useRoute()
const STORAGE_KEY = 'wiki-sidebar-collapsed'

const collapsed = ref(false)
const mobile = ref(false)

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
  document.documentElement.classList.toggle('ls-collapsed', collapsed.value)
  document.documentElement.classList.toggle('ls-mobile', mobile.value)
}

function toggleSidebar() {
  collapsed.value = !collapsed.value
  try {
    localStorage.setItem(STORAGE_KEY, collapsed.value ? '1' : '0')
  } catch {
    // 忽略隐私模式下的存储失败
  }
}

function closeSidebar() {
  if (!mobile.value) return
  collapsed.value = true
}

function openSearch() {
  const btn = document.querySelector<HTMLButtonElement>('#local-search button, .VPNavBarSearch button')
  btn?.click()
}

function toggleAppearance() {
  const btn = document.querySelector<HTMLButtonElement>('.VPSwitchAppearance')
  btn?.click()
}

function onResize() {
  mobile.value = window.innerWidth < 960
  applyState()
}

let observer: MutationObserver | null = null
onMounted(() => {
  mobile.value = window.innerWidth < 960
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    collapsed.value = saved === null ? mobile.value : saved === '1'
  } catch {
    collapsed.value = mobile.value
  }
  applyState()
  window.addEventListener('resize', onResize)
  observer = new MutationObserver(() => applyState())
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
})

onUnmounted(() => {
  window.removeEventListener('resize', onResize)
  observer?.disconnect()
  document.documentElement.classList.remove('ls-collapsed', 'ls-mobile')
})

watch(collapsed, applyState)
watch(mobile, applyState)
</script>

<template>
  <div class="ls-root">
    <button
      v-if="collapsed"
      class="ls-reopen"
      type="button"
      @click="toggleSidebar"
    >
      导航
    </button>

    <div
      v-if="mobile && !collapsed"
      class="ls-backdrop"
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
