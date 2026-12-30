<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import tagData from 'virtual:wiki-tags'

const props = defineProps<{ mode?: 'home' | 'categories' | 'tags' }>()
const mode = props.mode || 'home'

const byDate = (a: any, b: any) =>
  (b.date || '').localeCompare(a.date || '') || (a.title || '').localeCompare(b.title || '', 'zh-CN')

const sortedNotes = computed(() => [...tagData.notes].sort(byDate))
const recentNotes = computed(() => sortedNotes.value.slice(0, 5))
const categories = computed(() => [...tagData.categories].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-CN')))
const groupedCategories = computed(() =>
  categories.value.map((c) => ({ ...c, notes: [...c.notes].sort(byDate) })),
)
const tags = computed(() => [...tagData.tags].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-CN')))

const activeTag = ref('')
onMounted(async () => {
  const t = new URLSearchParams(window.location.search).get('tag')
  if (!t) return
  activeTag.value = t
  await nextTick()
  const result = document.querySelector('.tag-result')
  if (result && result.getBoundingClientRect().top > window.innerHeight - 120) {
    result.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }
})
const tagNotes = computed(() => {
  if (!activeTag.value) return []
  return tagData.tags.find((t) => t.name === activeTag.value)?.notes.slice().sort(byDate) || []
})

function pickTag(name: string) {
  activeTag.value = activeTag.value === name ? '' : name
}
</script>

<template>
  <!-- 首页：只显示最近几篇的标题 -->
  <div v-if="mode === 'home'" class="recent-notes">
    <div class="recent-notes-label">最近笔记</div>
    <ul class="recent-list">
      <li v-for="note in recentNotes" :key="note.file">
        <a :href="note.url">{{ note.title }}</a>
      </li>
    </ul>
  </div>

  <!-- 分类页：按分类分组的紧凑目录 -->
  <div v-else-if="mode === 'categories'" class="category-view">
    <nav class="category-nav">
      <a v-for="(cat, index) in groupedCategories" :key="cat.name" :href="`#cat-${index}`">
        {{ cat.name }}<sup>{{ cat.count }}</sup>
      </a>
    </nav>
    <section v-for="(cat, index) in groupedCategories" :key="cat.name" class="category-group" :id="`cat-${index}`">
      <h2 class="category-name">{{ cat.name }} <span>{{ cat.count }}</span></h2>
      <div v-for="note in cat.notes" :key="note.file" class="category-row">
        <a :href="note.url">{{ note.title }}</a>
        <span v-if="note.date" class="category-date">{{ note.date }}</span>
      </div>
    </section>
  </div>

  <!-- 标签页：标签方块 + 点击筛选 -->
  <div v-else class="tag-view">
    <div class="tag-grid">
      <button
        v-for="tag in tags"
        :key="tag.name"
        class="tag-box"
        :class="{ active: activeTag === tag.name }"
        @click="pickTag(tag.name)"
      >
        {{ tag.name }}<sup>{{ tag.count }}</sup>
      </button>
    </div>
    <div v-if="activeTag" class="tag-result">
      <div class="tag-result-head">#{{ activeTag }} · {{ tagNotes.length }} 篇</div>
      <div v-for="note in tagNotes" :key="note.file" class="post-item">
        <div class="post-title"><a :href="note.url">{{ note.title }}</a></div>
        <p v-if="note.summary" class="post-describe">{{ note.summary }}</p>
        <div class="post-info">
          <span v-if="note.date" class="post-date">{{ note.date }}</span>
          <span class="post-tag">{{ note.category }}</span>
        </div>
      </div>
    </div>
  </div>
</template>
