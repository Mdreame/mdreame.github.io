import fs from 'node:fs'
import path from 'node:path'

/**
 * Obsidian 双链核心逻辑：
 * - 扫描笔记与附件，建立「短文件名 -> 相对路径」索引
 * - 解析 [[笔记]]、[[笔记|别名]]、[[笔记#标题]]、![[附件]]
 * - 提供 markdown-it 规则与反向链接数据
 */

const IGNORED_DIRS = new Set(['.vitepress', '.obsidian', '.git', 'node_modules'])
const IGNORED_FILES = new Set(['语义相关.md']) // Obsidian 内自动生成的临时结果页

function walk(dir, rel = '', exts = null, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || IGNORED_DIRS.has(entry.name) || IGNORED_FILES.has(entry.name)) continue
    const relPath = rel ? `${rel}/${entry.name}` : entry.name
    if (entry.isDirectory()) {
      walk(path.join(dir, entry.name), relPath, exts, out)
    } else if (!exts || exts.has(path.extname(entry.name).toLowerCase())) {
      out.push(relPath)
    }
  }
  return out
}

export function createWikiState(srcDir) {
  const state = { srcDir, files: [], assets: [], noteIndex: new Map(), baseIndex: new Map(), refresh: () => {} }
  state.refresh = refresh
  state.refresh()
  return state

  function refresh() {
    state.files = walk(srcDir, '', new Set(['.md'])).sort()
    state.assets = walk(srcDir, '').filter((f) => !f.endsWith('.md'))
    state.noteIndex = new Map()
    state.baseIndex = new Map()
    for (const file of state.files) {
      const key = file.replace(/\.md$/i, '')
      state.noteIndex.set(key, key)
      const base = key.split('/').pop()
      if (state.baseIndex.has(base)) state.baseIndex.set(base, null) // 重名时要求写完整路径
      else state.baseIndex.set(base, key)
    }
  }
}

/** 解析 [[...]] 内部文本 */
export function parseInner(inner) {
  let body = inner
  let alias = ''
  const pipe = body.indexOf('|')
  if (pipe !== -1) {
    alias = body.slice(pipe + 1).trim()
    body = body.slice(0, pipe).trim()
  }
  let target = body
  let heading = ''
  const hash = body.indexOf('#')
  if (hash !== -1) {
    target = body.slice(0, hash).trim()
    heading = body.slice(hash + 1).trim().replace(/^\^/, '')
  }
  return { target: target.replace(/\.md$/i, ''), heading, alias }
}

/** 把 Obsidian 的链接目标解析为笔记 key（相对路径，不含 .md） */
export function resolveTarget(rawTarget, state) {
  const clean = rawTarget.replace(/\\/g, '/').replace(/\.md$/i, '')
  if (!clean) return null
  if (state.noteIndex.has(clean)) return state.noteIndex.get(clean)
  if (!clean.includes('/')) {
    const hit = state.baseIndex.get(clean)
    if (hit) return hit
  }
  return null
}

/** 把附件名解析为 srcDir 内的相对文件路径 */
export function resolveAttachment(rawTarget, currentFile, state) {
  const clean = rawTarget.replace(/\\/g, '/').replace(/^\//, '')
  const dir = path.posix.dirname(currentFile)
  const candidates = [
    clean,
    dir === '.' ? clean : `${dir}/${clean}`,
    `assets/${clean}`,
  ]
  for (const candidate of candidates) {
    if (state.assets.includes(candidate)) return candidate
  }
  const base = path.posix.basename(clean)
  return state.assets.find((f) => path.posix.basename(f) === base) || null
}

/** 从当前 md 文件到目标文件的相对 URL（保留 .md 后缀，交给 VitePress 处理 base 与 .html） */
export function relativeUrl(fromMd, toFile, heading = '') {
  const dir = path.posix.dirname(fromMd)
  let rel = path.posix.relative(dir === '.' ? '' : dir, toFile)
  if (!rel.startsWith('.')) rel = './' + rel
  let url = rel.split('/').map(encodeURIComponent).join('/')
  if (heading) url += '#' + slugifyHeading(heading)
  return url
}

/** 与 VitePress 默认标题锚点一致的简易 slugify */
export function slugifyHeading(text) {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
}

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** 提取正文里的双链（跳过代码块），用于生成反向链接与图谱 */
export function extractWikiLinks(content) {
  const stripped = content
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`\n]*`/g, '')
  const out = []
  const re = /!?\[\[([^\[\]\n]+?)\]\]/g
  let m
  while ((m = re.exec(stripped))) {
    const { target } = parseInner(m[1])
    if (target) out.push(target)
  }
  return out
}

const WIKI_EMBED_RE = /^!\[\[([^\[\]\n]+?)\]\]/
const WIKI_LINK_RE = /^\[\[([^\[\]\n]+?)\]\]/

/** markdown-it 插件：解析双链与嵌入 */
export function wikiLinksPlugin(md, state) {
  function currentFile(env) {
    return (env?.relativePath || 'index.md').replace(/\\/g, '/')
  }

  function emitLink(inlineState, inner, displayOverride = '') {
    const { target, heading, alias } = parseInner(inner)
    const display = displayOverride || alias || (heading ? `${target} > ${heading}` : target)
    const resolved = resolveTarget(target, state)
    if (!resolved) {
      const token = inlineState.push('html_inline', '', 0)
      token.content = `<span class="wiki-unresolved" title="尚未创建的笔记">${escapeHtml(display)}</span>`
      return true
    }
    const href = relativeUrl(currentFile(inlineState.env), resolved + '.md', heading)
    const open = inlineState.push('link_open', 'a', 1)
    open.attrSet('href', href)
    open.attrJoin('class', 'wiki-link')
    const text = inlineState.push('text', '', 0)
    text.content = display
    inlineState.push('link_close', 'a', -1)
    return true
  }

  function embedRule(inlineState, silent) {
    const pos = inlineState.pos
    const match = WIKI_EMBED_RE.exec(inlineState.src.slice(pos))
    if (!match) return false
    const inner = match[1]
    const { target, alias } = parseInner(inner)
    const from = currentFile(inlineState.env)
    const attachment = resolveAttachment(target, from, state)
    if (silent) return true
    inlineState.pos = pos + match[0].length

    // ![[某篇笔记]] 降级为可点击链接卡片
    if (!attachment || /\.md$/i.test(attachment)) {
      emitLink(inlineState, inner, alias || target)
      return true
    }
    const alt = alias || path.posix.basename(attachment)
    const image = inlineState.push('image', 'img', 0)
    image.attrs = [['src', relativeUrl(from, attachment)], ['alt', alt]]
    image.content = alt
    const altToken = new inlineState.Token('text', '', 0)
    altToken.content = alt
    image.children = [altToken]
    const size = /^\d+$/.test(alias) ? Number(alias) : 0
    if (size > 0) image.attrSet('width', String(size))
    return true
  }

  function linkRule(inlineState, silent) {
    const pos = inlineState.pos
    const match = WIKI_LINK_RE.exec(inlineState.src.slice(pos))
    if (!match) return false
    if (silent) return true
    inlineState.pos = pos + match[0].length
    return emitLink(inlineState, match[1])
  }

  md.inline.ruler.before('link', 'wiki_embed', embedRule)
  md.inline.ruler.before('link', 'wiki_link', linkRule)
}

/** 生成反向链接与图谱数据 */
export function buildWikiData(state) {
  state.refresh()
  const backlinks = {}
  const links = []
  const notes = state.files.map((f) => f.replace(/\.md$/i, ''))
  for (const note of notes) backlinks[note] = []
  for (const file of state.files) {
    const source = file.replace(/\.md$/i, '')
    const content = fs.readFileSync(path.join(state.srcDir, file), 'utf8')
    for (const raw of extractWikiLinks(content)) {
      const target = resolveTarget(raw, state)
      if (target) {
        links.push({ source, target })
        if (!backlinks[target].includes(source)) backlinks[target].push(source)
      }
    }
  }
  return { backlinks, links, notes }
}
