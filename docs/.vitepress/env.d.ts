/// <reference types="vitepress" />

declare module 'virtual:wiki-backlinks' {
  const data: {
    backlinks: Record<string, { source: string; snippet: string }[]>
    links: { source: string; target: string }[]
    notes: string[]
  }
  export default data
}

interface WikiNoteMeta {
  title: string
  file: string
  url: string
  category: string
  tags: string[]
  stage: string
  summary: string
  date: string
}

interface WikiGroup {
  name: string
  count: number
  notes: WikiNoteMeta[]
}

declare module 'virtual:wiki-tags' {
  const data: {
    notes: WikiNoteMeta[]
    categories: WikiGroup[]
    tags: WikiGroup[]
  }
  export default data
}

interface WikiBaseView {
  name: string
  type: string
  markers: string
  columns: { prop: string; label: string }[]
  rows: { title: string; url: string; cells: Record<string, string> }[]
  groups: { label: string; rows: { title: string; url: string; cells: Record<string, string> }[] }[] | null
}

declare module 'virtual:wiki-bases' {
  const data: {
    bases: Record<string, { name: string; views: WikiBaseView[] }>
  }
  export default data
}
