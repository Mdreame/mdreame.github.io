import { h } from 'vue'
import DefaultTheme from 'vitepress/theme'
import type { Theme } from 'vitepress'
import Backlinks from './components/Backlinks.vue'
import WikiGraph from './components/WikiGraph.vue'
import TagIndex from './components/TagIndex.vue'
import BaseView from './components/BaseView.vue'
import BackToTop from './components/BackToTop.vue'
import Sidebar from './components/Sidebar.vue'
import './custom.css'

export default {
  extends: DefaultTheme,
  Layout() {
    return h(DefaultTheme.Layout, null, {
      'doc-after': () => h(Backlinks),
      'layout-bottom': () => [h(Sidebar), h(BackToTop)],
    })
  },
  enhanceApp({ app }) {
    app.component('WikiGraph', WikiGraph)
    app.component('TagIndex', TagIndex)
    app.component('BaseView', BaseView)
  },
} satisfies Theme
