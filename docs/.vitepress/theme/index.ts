import { h } from 'vue'
import DefaultTheme from 'vitepress/theme'
import type { Theme } from 'vitepress'
import Backlinks from './components/Backlinks.vue'
import WikiGraph from './components/WikiGraph.vue'
import './custom.css'

export default {
  extends: DefaultTheme,
  Layout() {
    return h(DefaultTheme.Layout, null, {
      'doc-after': () => h(Backlinks),
    })
  },
  enhanceApp({ app }) {
    app.component('WikiGraph', WikiGraph)
  },
} satisfies Theme
