import { defineConfig } from 'vitepress'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { createWikiState, wikiLinksPlugin } from './plugins/wiki-core.mjs'
import { wikiDataPlugin } from './plugins/viteWiki.mjs'

const docsDir = fileURLToPath(new URL('../', import.meta.url))
const projectRoot = fileURLToPath(new URL('../../', import.meta.url))
const state = createWikiState(docsDir)

function repoBase(repoName: string): string {
  return repoName === 'mdreame.github.io' ? '/' : `/${repoName}/`
}

/** 自动推断 GitHub Pages 的 base 路径：本地预览、Actions 构建无需手动改动 */
function detectBase(): string {
  const custom = process.env.WIKI_BASE
  if (custom) return '/' + custom.replace(/^\/+|\/+$/g, '') + '/'
  const ghRepo = process.env.GITHUB_REPOSITORY
  if (ghRepo) return repoBase(ghRepo.split('/')[1])
  try {
    const remote = execFileSync('git', ['remote', 'get-url', 'origin'], {
      cwd: projectRoot,
      encoding: 'utf8',
    }).trim()
    const match = remote.match(/github\.com[:/][^/]+\/([^/.]+?)(?:\.git)?$/)
    if (match) return repoBase(match[1])
  } catch {
    // 尚未关联远端仓库时使用默认仓库名
  }
  return '/'
}

export default defineConfig({
  base: detectBase(),
  lang: 'zh-CN',
  title: 'My Wiki',
  description: '个人知识库 · Obsidian 写作，VitePress 发布',
  lastUpdated: true,
  cleanUrls: false,
  srcExclude: ['**/语义相关.md'],
  head: [
    ['meta', { 'http-equiv': 'Cache-Control', content: 'no-cache, no-store, must-revalidate' }],
    [
      'script',
      {},
      `(function(){function bust(){if(location.search.indexOf('v=')!==-1)return;location.replace(location.pathname+'?v='+Date.now()+location.hash)}window.addEventListener('error',function(e){var t=e.target;if(t&&(t.tagName==='LINK'||t.tagName==='SCRIPT')&&/\\/assets\\/(style|app)\\./.test(t.href||t.src||''))bust()},true)})();`,
    ],
    [
      'script',
      {},
      `(function(){try{if(window.innerWidth>=960&&localStorage.getItem('wiki-sidebar-collapsed')==='1')document.documentElement.classList.add('ls-collapsed')}catch(e){}})();`,
    ],
  ],
  markdown: {
    config(md) {
      wikiLinksPlugin(md, state)
    },
  },
  vite: {
    plugins: [wikiDataPlugin(state)],
  },
  themeConfig: {
    nav: [
      { text: '首页', link: '/' },
      { text: '分类', link: '/分类' },
      { text: '标签', link: '/标签' },
      { text: '周记', link: '/cards/Week Notes' },
      { text: '知识图谱', link: '/cards/知识图谱' },
    ],
    sidebar: false,
    search: { provider: 'local' },
    outline: { level: [2, 3], label: '本页目录' },
    docFooter: { prev: '上一篇', next: '下一篇' },
    lastUpdated: { text: '最后更新' },
    returnToTopLabel: '回到顶部',
    sidebarMenuLabel: '目录',
    darkModeSwitchLabel: '外观',
    footer: {
      message: '用 Obsidian 写作 · VitePress 构建 · 双链驱动',
      copyright: '© 2026 Mdreame',
    },
  },
})
