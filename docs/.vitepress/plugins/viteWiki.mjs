import { buildWikiData } from './wiki-core.mjs'

export const VIRTUAL_WIKI_ID = 'virtual:wiki-backlinks'
const RESOLVED_WIKI_ID = '\0' + VIRTUAL_WIKI_ID

/** 把笔记索引、反向链接与图谱数据暴露给 Vue 主题组件 */
export function wikiDataPlugin(state) {
  return {
    name: 'mywiki:data',
    resolveId(id) {
      if (id === VIRTUAL_WIKI_ID) return RESOLVED_WIKI_ID
    },
    load(id) {
      if (id !== RESOLVED_WIKI_ID) return
      return `export default ${JSON.stringify(buildWikiData(state))}`
    },
    handleHotUpdate({ file, server }) {
      if (file.startsWith(state.srcDir) && file.endsWith('.md')) {
        const mod = server.moduleGraph.getModuleById(RESOLVED_WIKI_ID)
        if (mod) server.moduleGraph.invalidateModule(mod)
      }
    },
  }
}
