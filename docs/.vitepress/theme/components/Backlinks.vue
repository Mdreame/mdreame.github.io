<script setup lang="ts">
import { computed } from 'vue'
import { useData, withBase } from 'vitepress'
import wiki from 'virtual:wiki-backlinks'

const { page } = useData()
const key = computed(() => page.value.relativePath.replace(/\.md$/i, ''))
const items = computed(() => wiki.backlinks[key.value] || [])

function linkHref(note: string) {
  return withBase('/' + note.split('/').map(encodeURIComponent).join('/') + '.html')
}
</script>

<template>
  <section v-if="items.length" class="wiki-backlinks">
    <h3 class="wiki-backlinks-title">反向链接 · 被以下笔记引用</h3>
    <ul class="wiki-backlinks-list">
      <li v-for="item in items" :key="item">
        <a :href="linkHref(item)">{{ item }}</a>
      </li>
    </ul>
  </section>
</template>
