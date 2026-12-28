import { ssrRenderAttrs } from "vue/server-renderer";
import { useSSRContext } from "vue";
import { _ as _export_sfc } from "./plugin-vue_export-helper.1tPrXgE0.js";
const __pageData = JSON.parse('{"title":"快速开始","description":"","frontmatter":{},"headers":[],"relativePath":"快速开始.md","filePath":"快速开始.md","lastUpdated":1798425188000}');
const _sfc_main = { name: "快速开始.md" };
function _sfc_ssrRender(_ctx, _push, _parent, _attrs, $props, $setup, $data, $options) {
  _push(`<div${ssrRenderAttrs(_attrs)}><h1 id="快速开始" tabindex="-1">快速开始 <a class="header-anchor" href="#快速开始" aria-label="Permalink to &quot;快速开始&quot;">​</a></h1><p>欢迎来到你的个人知识库。这里只需要记住两件事：<strong>在 Obsidian 里写</strong>，<strong>按快捷键一键发布</strong>。</p><h2 id="打开-obsidian" tabindex="-1">打开 Obsidian <a class="header-anchor" href="#打开-obsidian" aria-label="Permalink to &quot;打开 Obsidian&quot;">​</a></h2><ol><li>打开 Obsidian，选择「打开文件夹作为库（Open folder as vault）」。</li><li>选中 <strong><code>/Users/xj/workspace/mywiki/docs</code></strong> 这个文件夹。</li><li>左侧只会出现笔记和 <code>assets</code> 附件目录，没有任何工程文件，不用管它们。</li></ol><p>笔记可以直接放在 <code>docs</code> 根目录，也可以新建子文件夹分类，比如 <code>读书笔记/</code>、<code>项目/</code>、<code>日记/</code>。</p><h2 id="日常写作流程" tabindex="-1">日常写作流程 <a class="header-anchor" href="#日常写作流程" aria-label="Permalink to &quot;日常写作流程&quot;">​</a></h2><ol><li>在 Obsidian 里按 <code>Cmd + N</code> 新建笔记。</li><li>输入 <code>[[</code>，Obsidian 会自动补全已有笔记；输入新名字则会创建一条「未创建链接」，以后补上这篇笔记即可。</li><li>需要配图时直接把图片拖进笔记，附件会自动存到 <code>assets</code>（即 <code>docs/assets</code>），并生成 <code>![[图片.png]]</code>。</li><li>想看本地网站效果，在终端进入本文件夹执行 <code>npm run dev</code>，浏览器打开提示的地址（一般是 <code>http://127.0.0.1:5173/</code>）。</li></ol><h2 id="一键发布到-github-pages" tabindex="-1">一键发布到 GitHub Pages <a class="header-anchor" href="#一键发布到-github-pages" aria-label="Permalink to &quot;一键发布到 GitHub Pages&quot;">​</a></h2><p>写完笔记，直接在 Obsidian 里按 <strong><code>Cmd + Option + P</code></strong>（或按 <code>Cmd + P</code> 搜 <code>Commit-and-sync</code>），就会自动提交并推送到 GitHub，随后 GitHub Actions 构建并发布。等一两分钟，访问 <code>https://mdreame.github.io/</code> 就能看到更新。</p><p>也可以打开终端执行 <code>npm run publish</code>，效果相同。</p><p>完整说明、常见问题和自定义方法见 <a href="./使用说明.html" class="wiki-link">使用说明</a>，双链玩法见 <a href="./双链示例.html" class="wiki-link">双链示例</a>。</p></div>`);
}
const _sfc_setup = _sfc_main.setup;
_sfc_main.setup = (props, ctx) => {
  const ssrContext = useSSRContext();
  (ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("快速开始.md");
  return _sfc_setup ? _sfc_setup(props, ctx) : void 0;
};
const ____ = /* @__PURE__ */ _export_sfc(_sfc_main, [["ssrRender", _sfc_ssrRender]]);
export {
  __pageData,
  ____ as default
};
