<script setup lang="ts">
import { computed } from 'vue'
import baseData from 'virtual:wiki-bases'

const props = defineProps<{ src: string; view?: string }>()

const base = computed(() => {
  const key = props.src.replace(/\.base$/i, '').replace(/^\.\//, '')
  const name = key.split('/').pop() || ''
  // .base 文件可能被移动进子文件夹，按文件名兜底查找
  const byName = Object.entries(baseData.bases).find(([k]) => k.split('/').pop() === name)
  return baseData.bases[key] || byName?.[1] || baseData.bases[name] || null
})

const view = computed(() => {
  if (!base.value?.views.length) return null
  if (props.view) return base.value.views.find((v) => v.name === props.view) || base.value.views[0]
  return base.value.views[0]
})

function extraCells(row: { cells: Record<string, string> }) {
  return Object.entries(row.cells).filter(([prop]) => prop !== 'file.name' && prop !== 'note.title')
}
</script>

<template>
  <div v-if="view" class="wiki-base">
    <template v-if="view.groups">
      <section v-for="group in view.groups" :key="group.label" class="wiki-base-group">
        <div class="wiki-base-group-label">{{ group.label }}</div>
        <table class="wiki-base-table">
          <thead>
            <tr><th v-for="col in view.columns" :key="col.prop">{{ col.label }}</th></tr>
          </thead>
          <tbody>
            <tr v-for="row in group.rows" :key="row.url">
              <td v-for="col in view.columns" :key="col.prop">
                <a v-if="col.prop === 'file.name'" :href="row.url">{{ row.cells[col.prop] }}</a>
                <span v-else>{{ row.cells[col.prop] }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </template>

    <div v-else-if="view.type === 'list'" class="wiki-base-list">
      <div
        v-for="(row, i) in view.rows"
        :key="row.url"
        class="wiki-base-row"
        :class="{ 'has-marker': view.markers === 'number' }"
      >
        <span v-if="view.markers === 'number'" class="wiki-base-marker">{{ i + 1 }}.</span>
        <a :href="row.url">{{ row.title }}</a>
        <span v-if="extraCells(row).length" class="wiki-base-extra">
          {{ extraCells(row).map(([, v]) => v).filter(Boolean).join(' · ') }}
        </span>
      </div>
      <div v-if="!view.rows.length" class="wiki-base-empty">暂无记录</div>
    </div>

    <table v-else class="wiki-base-table">
      <thead>
        <tr><th v-for="col in view.columns" :key="col.prop">{{ col.label }}</th></tr>
      </thead>
      <tbody>
        <tr v-for="row in view.rows" :key="row.url">
          <td v-for="col in view.columns" :key="col.prop">
            <a v-if="col.prop === 'file.name'" :href="row.url">{{ row.cells[col.prop] }}</a>
            <span v-else>{{ row.cells[col.prop] }}</span>
          </td>
        </tr>
      </tbody>
    </table>
    <div v-if="view.type !== 'list' && !view.rows.length" class="wiki-base-empty">暂无记录</div>
  </div>
</template>
