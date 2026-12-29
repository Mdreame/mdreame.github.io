import { buildWikiData, buildTagData, buildBaseData } from './wiki-core.mjs'

export const VIRTUAL_WIKI_ID = 'virtual:wiki-backlinks'
export const VIRTUAL_TAG_ID = 'virtual:wiki-tags'
export const VIRTUAL_BASE_ID = 'virtual:wiki-bases'
const RESOLVED_WIKI_ID = '\0' + VIRTUAL_WIKI_ID
const RESOLVED_TAG_ID = '\0' + VIRTUAL_TAG_ID
const RESOLVED_BASE_ID = '\0' + VIRTUAL_BASE_ID

/** 把笔记索引、反向链接、图谱、分类标签与 Base 视图数据暴露给 Vue 主题组件 */
export function wikiDataPlugin(state) {
  return {
    name: 'mywiki:data',
    resolveId(id) {
      if (id === VIRTUAL_WIKI_ID) return RESOLVED_WIKI_ID
      if (id === VIRTUAL_TAG_ID) return RESOLVED_TAG_ID
      if (id === VIRTUAL_BASE_ID) return RESOLVED_BASE_ID
    },
    load(id) {
      if (id === RESOLVED_WIKI_ID) return `export default ${JSON.stringify(buildWikiData(state))}`
      if (id === RESOLVED_TAG_ID) return `export default ${JSON.stringify(buildTagData(state))}`
      if (id === RESOLVED_BASE_ID) return `export default ${JSON.stringify(buildBaseData(state))}`
    },
    handleHotUpdate({ file, server }) {
      if (file.startsWith(state.srcDir) && (file.endsWith('.md') || file.endsWith('.base'))) {
        for (const vid of [RESOLVED_WIKI_ID, RESOLVED_TAG_ID, RESOLVED_BASE_ID]) {
          const mod = server.moduleGraph.getModuleById(vid)
          if (mod) server.moduleGraph.invalidateModule(mod)
        }
      }
    },
  }
}
