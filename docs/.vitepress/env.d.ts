/// <reference types="vitepress" />

declare module 'virtual:wiki-backlinks' {
  const data: {
    backlinks: Record<string, string[]>
    links: { source: string; target: string }[]
    notes: string[]
  }
  export default data
}
