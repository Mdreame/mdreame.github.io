import fs from 'node:fs'
import path from 'node:path'
import YAML from 'yaml'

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
  const state = { srcDir, files: [], assets: [], baseFiles: [], noteIndex: new Map(), baseIndex: new Map(), refresh: () => {} }
  state.refresh = refresh
  state.refresh()
  return state

  function refresh() {
    state.files = walk(srcDir, '', new Set(['.md'])).sort()
    state.baseFiles = walk(srcDir, '', new Set(['.base'])).sort()
    state.assets = walk(srcDir, '').filter((f) => !f.endsWith('.md') && !f.endsWith('.base'))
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
    const { target, heading, alias } = parseInner(inner)
    const from = currentFile(inlineState.env)
    // ![[xxx.base]] 交给网页端 BaseView 组件渲染（Obsidian 中同样用此语法嵌入 Base）
    if (/\.base$/i.test(target)) {
      if (silent) return true
      inlineState.pos = pos + match[0].length
      const token = inlineState.push('html_inline', '', 0)
      token.content = `<BaseView src="${escapeHtml(target)}"${heading ? ` view="${escapeHtml(heading)}"` : ''} />`
      return true
    }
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

  /** 独占一行的 ![[xxx.base]] 作为块级组件渲染，避免被 <p> 包裹产生空段落与额外间距 */
  md.block.ruler.before('paragraph', 'wiki_base_embed', (blockState, startLine, endLine, silent) => {
    const pos = blockState.bMarks[startLine] + blockState.tShift[startLine]
    const line = blockState.src.slice(pos, blockState.eMarks[startLine]).trim()
    const match = /^!\[\[([^\]]+)\]\]$/.exec(line)
    if (!match) return false
    const { target, heading } = parseInner(match[1])
    if (!/\.base$/i.test(target)) return false
    if (silent) return true
    const token = blockState.push('html_block', '', 0)
    token.content = `<BaseView src="${escapeHtml(target)}"${heading ? ` view="${escapeHtml(heading)}"` : ''} />\n`
    blockState.line = startLine + 1
    return true
  })

  /** 笔记没有 H1 时，直接用文件名（或 frontmatter.title）作为页面标题 */
  md.core.ruler.after('block', 'wiki_auto_h1', (rootState) => {
    const file = currentFile(rootState.env)
    if (/^index\.md$/i.test(file) || rootState.env?.frontmatter?.layout === 'home') return
    if (rootState.tokens.some((t) => t.type === 'heading_open' && t.tag === 'h1')) return
    const fmTitle = rootState.env?.frontmatter?.title
    const title = String(fmTitle || path.posix.basename(file).replace(/\.md$/i, '')).trim()
    if (!title) return
    const open = new rootState.Token('heading_open', 'h1', 1)
    open.markup = '#'
    open.map = [0, 0]
    const inline = new rootState.Token('inline', '', 0)
    inline.content = title
    inline.map = [0, 0]
    inline.children = []
    const close = new rootState.Token('heading_close', 'h1', -1)
    close.markup = '#'
    rootState.tokens.unshift(open, inline, close)
  })

  md.inline.ruler.before('link', 'wiki_embed', embedRule)
  md.inline.ruler.before('link', 'wiki_link', linkRule)

  /** 笔记开头的 #标签 行渲染成 Obsidian 风格标签条 */
  md.block.ruler.before('paragraph', 'wiki_tag_line', (blockState, startLine, endLine, silent) => {
    if (startLine > 2) return false
    const pos = blockState.bMarks[startLine] + blockState.tShift[startLine]
    const max = blockState.eMarks[startLine]
    const line = blockState.src.slice(pos, max).trim()
    if (!/^#([^\s#]+)(?:\s+#[^\s#]+)*$/.test(line)) return false
    if (silent) return true
    const tags = [...line.matchAll(/#([^\s#]+)/g)].map((m) => m[1])
    const token = blockState.push('html_block', '', 0)
    token.content = `<div class="wiki-tags">${tags
      .map((t) => `<a class="wiki-tag" href="/标签.html?tag=${encodeURIComponent(t)}">#${escapeHtml(t)}</a>`)
      .join('')}</div>\n`
    blockState.line = startLine + 1
    return true
  })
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
    const sourceLines = content.replace(/\r\n/g, '\n').split('\n')
    for (const raw of extractWikiLinks(content)) {
      const target = resolveTarget(raw, state)
      if (target) {
        links.push({ source, target })
        const list = backlinks[target]
        if (!list.some((item) => item.source === source)) {
          const hit = sourceLines.find((line) => line.includes(`[[${raw}]]`)) || ''
          const snippet = hit
            .replace(/^[#>\s*-]+/, '')
            .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
            .replace(/\[\[([^\]]+)\]\]/g, '$1')
            .replace(/[#`*_]/g, '')
            .trim()
            .slice(0, 140)
          list.push({ source, snippet })
        }
      }
    }
  }
  return { backlinks, links, notes }
}

const STAGE_TAGS = new Set(['seed', 'growing', 'tree', 'fruit'])
const TAG_LINE_RE = /^#([^\s#]+)(?:\s+#[^\s#]+)*\s*$/

/** 从单篇笔记提取标签、标题、摘要与日期（第一个 #标签 即分类） */
function noteMeta(file, content, srcDir) {
  const lines = content.replace(/\r\n/g, '\n').split('\n')
  let fmEnd = -1
  if (lines[0]?.trim() === '---') {
    for (let i = 1; i < Math.min(lines.length, 40); i++) {
      if (lines[i].trim() === '---') { fmEnd = i; break }
    }
  }
  const fm = fmEnd > 0 ? lines.slice(1, fmEnd).join('\n') : ''
  const body = fmEnd > 0 ? lines.slice(fmEnd + 1) : lines

  let tags = []
  let tagLineIdx = -1
  let nonempty = 0
  for (let i = 0; i < body.length; i++) {
    if (!body[i].trim()) continue
    if (TAG_LINE_RE.test(body[i])) {
      tags = [...body[i].matchAll(/#([^\s#]+)/g)].map((m) => m[1])
      tagLineIdx = i
      break
    }
    if (++nonempty >= 5) break
  }

  const category = tags.find((t) => !STAGE_TAGS.has(t)) || '未分类'
  const contentTags = tags.filter((t) => !STAGE_TAGS.has(t))
  const stage = tags.find((t) => STAGE_TAGS.has(t)) || (fm.match(/^maturity:\s*(\S+)/m)?.[1] || '')

  const titleLine = body.find((l) => /^#\s+\S/.test(l))
  const baseName = file.replace(/\.md$/i, '').split('/').pop()
  const title = titleLine ? titleLine.replace(/^#\s+/, '').trim() : baseName

  const summaryLine = body.slice(tagLineIdx + 1).find((l) => {
    const t = l.trim()
    return t && !t.startsWith('#') && !t.startsWith('!') && !t.startsWith('```') && !t.startsWith('[')
  }) || ''
  const summary = summaryLine
    .replace(/\[\[([^]|]+)\|([^]]+)\]\]/g, '$2')
    .replace(/\[\[([^]]+)\]\]/g, '$1')
    .replace(/!\[\[[^\]]+\]\]/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s*[-*+]\s+/, '')
    .replace(/[*_`>~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 90)

  let date = fm.match(/^created:\s*(\d{4}-\d{2}-\d{2})/m)?.[1] || ''
  // 未写 created 时回退到文件创建时间（Obsidian 新建笔记不会自动写 frontmatter）
  if (!date && srcDir) {
    try {
      const st = fs.statSync(path.join(srcDir, file))
      const d = st.birthtime && st.birthtime.getFullYear() > 1970 ? st.birthtime : st.mtime
      date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    } catch {}
  }
  const url = '/' + file.replace(/\.md$/i, '.html').split('/').map(encodeURIComponent).join('/')

  return { title, file, url, category, tags: contentTags, stage, summary, date }
}

/** 生成分类索引与标签索引数据 */
export function buildTagData(state) {
  state.refresh()
  const skip = new Set(['index.md', '分类.md', '标签.md', 'Week Notes.md', '语义相关.md'])
  const notes = []
  for (const file of state.files) {
    // 笔记可能被整理进子文件夹，按文件名跳过索引页/临时结果页
    if (skip.has(file) || skip.has(path.posix.basename(file))) continue
    // 周记按文件夹归类（由 weeknotes-base.base 展示），不占用分类/标签
    if (file.startsWith('weeknotes/')) continue
    const content = fs.readFileSync(path.join(state.srcDir, file), 'utf8')
    const fmEnd = content.startsWith('---\n') ? content.indexOf('\n---', 4) : -1
    const fm = fmEnd > 0 ? content.slice(0, fmEnd) : ''
    if (/^draft:\s*true/m.test(fm) || /^publish:\s*false/m.test(fm)) continue
    notes.push(noteMeta(file, content, state.srcDir))
  }

  const groupBy = (key) => {
    const map = new Map()
    for (const note of notes) {
      const values = key === 'category' ? [note.category] : note.tags
      for (const value of values) {
        if (!value) continue
        if (!map.has(value)) map.set(value, [])
        map.get(value).push(note)
      }
    }
    return [...map.entries()]
      .map(([name, items]) => ({ name, count: items.length, notes: items }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-CN'))
  }

  const categories = groupBy('category')
  const tags = groupBy('tags')
  const order = new Map(categories.map((c, i) => [c.name, i]))
  const byDate = (a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title, 'zh-CN')
  notes.sort((a, b) => (order.get(a.category) ?? 99) - (order.get(b.category) ?? 99) || byDate(a, b))
  for (const group of [...categories, ...tags]) group.notes.sort(byDate)
  return { notes, categories, tags }
}

/* ---------- Obsidian Bases (.base) 解析与网页渲染数据 ---------- */

const BASE_SKIP = new Set(['index.md', '语义相关.md'])
const COLUMN_LABELS = {
  'file.name': '名称',
  'file.folder': '文件夹',
  'file.path': '路径',
  'file.ext': '类型',
  'file.tags': '标签',
  'file.size': '大小',
  'file.mtime': '修改时间',
}

function parseFrontmatter(content) {
  const lines = content.replace(/\r\n/g, '\n').split('\n')
  if (lines[0]?.trim() !== '---') return { fm: '', body: lines }
  for (let i = 1; i < Math.min(lines.length, 60); i++) {
    if (lines[i].trim() === '---') return { fm: lines.slice(1, i).join('\n'), body: lines.slice(i + 1) }
  }
  return { fm: '', body: lines }
}

function normalizeTags(value) {
  if (!value) return []
  if (Array.isArray(value)) return value.flatMap(normalizeTags)
  if (typeof value === 'string') return value.split(/[\s,]+/).filter(Boolean).map((t) => t.replace(/^#/, ''))
  return []
}

function noteForBase(file, content, state) {
  const { fm, body } = parseFrontmatter(content)
  let props = {}
  try {
    const parsed = YAML.parse(fm)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) props = parsed
  } catch {
    // frontmatter 解析失败时退化为纯正文
  }
  const bodyText = body.join('\n')
  const inlineTags = [...bodyText.matchAll(/(?:^|\s)#([^\s#`]+)/g)].map((m) => m[1])
  const tags = [...new Set([...normalizeTags(props.tags), ...inlineTags])]
  const titleLine = body.find((l) => /^#\s+\S/.test(l))
  const name = file.replace(/\.md$/i, '').split('/').pop()
  const title = titleLine ? titleLine.replace(/^#\s+/, '').trim() : name
  return {
    title,
    url: '/' + file.replace(/\.md$/i, '.html').split('/').map(encodeURIComponent).join('/'),
    props,
    file: {
      name,
      path: file.replace(/\.md$/i, ''),
      folder: path.posix.dirname(file) === '.' ? '' : path.posix.dirname(file),
      ext: 'md',
      tags,
      links: extractWikiLinks(content),
    },
  }
}

function splitArgs(raw) {
  const out = []
  let cur = ''
  let quote = ''
  for (const ch of raw) {
    if (quote) {
      if (ch === quote) quote = ''
      else cur += ch
    } else if (ch === '"' || ch === "'") {
      quote = ch
    } else if (ch === ',') {
      out.push(cur.trim())
      cur = ''
    } else {
      cur += ch
    }
  }
  if (cur.trim()) out.push(cur.trim())
  return out
}

function unquote(v) {
  const s = String(v ?? '').trim()
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) return s.slice(1, -1)
  return s
}

function resolveBaseProp(expr, note) {
  const key = expr.trim().replace(/^['"]|['"]$/g, '')
  if (key.startsWith('file.')) {
    const p = key.slice(5)
    if (p in note.file) return note.file[p]
    return note.props[p] ?? ''
  }
  const k = key.replace(/^note\./, '')
  if (k in note.props) return note.props[k]
  if (k === 'title') return note.title
  return ''
}

function evalBaseExpr(expr, note) {
  const s = expr.trim()
  if (!s) return true
  if (s === 'true') return true
  if (s === 'false') return false

  const fn = s.match(/^(file\.[\w]+|note\.[\w]+)\((.*)\)$/)
  if (fn) {
    const [, name, raw] = fn
    const args = splitArgs(raw)
    const first = unquote(args[0] ?? '')
    if (name === 'file.inFolder') {
      const folder = note.file.folder
      const recursive = args[1] === 'true' || args[1] === true
      return recursive
        ? folder === first || folder.startsWith(first.replace(/\/$/, '') + '/')
        : folder === first.replace(/\/$/, '')
    }
    if (name === 'file.hasTag') {
      const wanted = raw.includes(',') ? args : [first]
      return wanted.some((t) => {
        const clean = unquote(t).replace(/^#/, '').toLowerCase()
        return note.file.tags.some((nt) => nt.toLowerCase() === clean)
      })
    }
    if (name === 'file.hasLink') {
      return note.file.links.some((l) => l === first || l.endsWith('/' + first))
    }
    if (name === 'file.hasProperty') return unquote(args[0] ?? '') in note.props
    return true // 未实现的函数不误伤笔记
  }

  const cmp = s.match(/^([\w.\[\]"'-]+)\s*(==|!=|>=|<=|>|<|contains)\s*(.+)$/)
  if (cmp) {
    const left = resolveBaseProp(cmp[1], note)
    const op = cmp[2]
    const right = unquote(cmp[3])
    if (Array.isArray(left)) {
      if (op === 'contains') return left.some((v) => String(v) === right)
      if (op === '!=') return !left.some((v) => String(v) === right)
    }
    const l = left == null ? '' : String(left)
    if (op === '==') return l === right
    if (op === '!=') return l !== right
    if (op === 'contains') return l.includes(right)
    if (op === '>') return l > right
    if (op === '>=') return l >= right
    if (op === '<') return l < right
    if (op === '<=') return l <= right
  }
  return true
}

function evalBaseFilter(filter, note) {
  if (!filter) return true
  if (typeof filter === 'boolean') return filter
  if (typeof filter === 'string') return evalBaseExpr(filter, note)
  if (Array.isArray(filter)) return filter.some((f) => evalBaseFilter(f, note))
  if (filter.and) {
    const list = Array.isArray(filter.and) ? filter.and : [filter.and]
    return list.every((f) => evalBaseFilter(f, note))
  }
  if (filter.or) {
    const list = Array.isArray(filter.or) ? filter.or : [filter.or]
    return list.some((f) => evalBaseFilter(f, note))
  }
  if (filter.not) {
    const list = Array.isArray(filter.not) ? filter.not : [filter.not]
    return !list.some((f) => evalBaseFilter(f, note))
  }
  return true
}

function baseColumnLabel(prop, properties) {
  return properties?.[prop]?.displayName || COLUMN_LABELS[prop] || prop.replace(/^(note|file|formula)\./, '')
}

function formatBaseCell(prop, note) {
  if (prop === 'file.name') return note.title
  let value = resolveBaseProp(prop, note)
  if (Array.isArray(value)) value = value.join('、')
  if (typeof value === 'boolean') return value ? '是' : '否'
  if (value == null) return ''
  return String(value)
}

function sortBaseRows(rows, sort, state) {
  const dir = (v) => (String(v || 'ASC').toUpperCase() === 'DESC' ? -1 : 1)
  if (Array.isArray(sort) && sort.length) {
    rows.sort((a, b) => {
      for (const s of sort) {
        const p = s.property || s.prop || 'file.name'
        const av = resolveBaseProp(p, a._note)
        const bv = resolveBaseProp(p, b._note)
        const cmp = String(av ?? '').localeCompare(String(bv ?? ''), 'zh-CN', { numeric: true })
        if (cmp) return cmp * dir(s.direction)
      }
      return 0
    })
  } else {
    rows.sort((a, b) => b.title.localeCompare(a.title, 'zh-CN', { numeric: true }))
  }
  return rows
}

/** 解析 .base 文件并计算渲染数据，供网页端 BaseView 使用 */
export function buildBaseData(state) {
  state.refresh()
  const notes = []
  for (const file of state.files) {
    if (BASE_SKIP.has(file) || BASE_SKIP.has(path.posix.basename(file))) continue
    const content = fs.readFileSync(path.join(state.srcDir, file), 'utf8')
    const fmEnd = content.startsWith('---\n') ? content.indexOf('\n---', 4) : -1
    const fm = fmEnd > 0 ? content.slice(0, fmEnd) : ''
    if (/^draft:\s*true/m.test(fm) || /^publish:\s*false/m.test(fm)) continue
    notes.push(noteForBase(file, content, state))
  }

  const bases = {}
  for (const file of state.baseFiles) {
    let config
    try {
      config = YAML.parse(fs.readFileSync(path.join(state.srcDir, file), 'utf8'))
    } catch {
      continue
    }
    if (!config || typeof config !== 'object') continue
    const globalFilters = config.filters
    const properties = config.properties || {}
    const views = (Array.isArray(config.views) ? config.views : []).map((v) => {
      const view = typeof v === 'object' && v ? v : { type: v }
      const order = Array.isArray(view.order) && view.order.length ? view.order : ['file.name']
      const matched = notes.filter(
        (n) => evalBaseFilter(globalFilters, n) && evalBaseFilter(view.filters, n),
      )
      const rows = sortBaseRows(
        matched.map((n) => ({
          title: n.title,
          url: n.url,
          _note: n,
          cells: Object.fromEntries(order.map((p) => [p, formatBaseCell(p, n)])),
        })),
        view.sort,
        state,
      )
      const limited = view.limit ? rows.slice(0, Number(view.limit)) : rows
      const columns = order.map((p) => ({ prop: p, label: baseColumnLabel(p, properties) }))
      const groupBy = view.groupBy?.property || view.groupBy || ''
      const groups = groupBy
        ? [...new Set(limited.map((r) => formatBaseCell(groupBy, r._note)))].map((label) => ({
            label,
            rows: limited.filter((r) => formatBaseCell(groupBy, r._note) === label),
          }))
        : null
      return {
        name: view.name || '视图',
        type: view.type || 'table',
        markers: view.markers || '',
        columns,
        rows: limited.map(({ _note, ...r }) => r),
        groups: groups ? groups.map((g) => ({ label: g.label, rows: g.rows.map(({ _note, ...r }) => r) })) : null,
      }
    })
    const key = file.replace(/\.base$/i, '')
    bases[key] = { name: key.split('/').pop(), views }
  }
  return { bases }
}
