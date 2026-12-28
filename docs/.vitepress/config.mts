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

/** 根据 docs 目录里的笔记自动生成侧边栏 */
function buildSidebar() {
  const groups = new Map<string, { text: string; link: string }[]>()
  for (const file of state.files) {
    const key = file.replace(/\.md$/i, '')
    if (key === 'index') continue
    const parts = key.split('/')
    const groupName = parts.length > 1 ? parts[0] : '笔记'
    if (!groups.has(groupName)) groups.set(groupName, [])
    groups.get(groupName)!.push({
      text: parts.length > 1 ? parts.slice(1).join('/') : key,
      link: '/' + key,
    })
  }
  return [...groups.entries()].map(([text, items]) => ({ text, items }))
}

export default defineConfig({
  base: detectBase(),
  lang: 'zh-CN',
  title: 'My Wiki',
  description: '个人知识库 · Obsidian 写作，VitePress 发布',
  lastUpdated: true,
  cleanUrls: false,
  srcExclude: ['语义相关.md'],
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
      { text: '双链示例', link: '/双链示例' },
      { text: '知识图谱', link: '/知识图谱' },
    ],
    sidebar: buildSidebar(),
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
