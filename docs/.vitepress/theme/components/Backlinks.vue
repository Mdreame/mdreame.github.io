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
function pageTitle(note: string) {
  return note.split('/').pop() || note
}
</script>

<template>
  <section v-if="items.length" class="wiki-backlinks">
    <div class="wiki-backlinks-title">Linked References <span>{{ items.length }}</span></div>
    <ul class="wiki-backlinks-list">
      <li v-for="item in items" :key="item.source" class="wiki-backlinks-item">
        <a :href="linkHref(item.source)">{{ pageTitle(item.source) }}</a>
        <div v-if="item.snippet" class="wiki-backlinks-snippet">{{ item.snippet }}</div>
      </li>
    </ul>
  </section>
</template>
