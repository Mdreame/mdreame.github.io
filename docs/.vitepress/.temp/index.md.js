import { ssrRenderAttrs } from "vue/server-renderer";
import { useSSRContext } from "vue";
import { _ as _export_sfc } from "./plugin-vue_export-helper.1tPrXgE0.js";
const __pageData = JSON.parse('{"title":"","description":"","frontmatter":{"layout":"home","hero":{"name":"My Wiki","text":"个人知识库","tagline":"用 Obsidian 自由书写，用双链连接想法，一键发布到 GitHub Pages","actions":[{"theme":"brand","text":"快速开始","link":"/快速开始.md"},{"theme":"alt","text":"双链示例","link":"/双链示例.md"},{"theme":"alt","text":"知识图谱","link":"/知识图谱.md"}]},"features":[{"title":"Obsidian 原生写作","details":"直接用 Obsidian 打开本文件夹，像平时一样写 Markdown，自动补全 [[双链]] 与反向链接。"},{"title":"双链完整保留","details":"发布后的网站同样支持 [[双链]]、别名、标题跳转、附件嵌入、反向链接与知识图谱。"},{"title":"一键发布","details":"写完执行 npm run publish，GitHub Actions 自动构建并发布到 GitHub Pages。"}]},"headers":[],"relativePath":"index.md","filePath":"index.md","lastUpdated":1798434677000}');
const _sfc_main = { name: "index.md" };
function _sfc_ssrRender(_ctx, _push, _parent, _attrs, $props, $setup, $data, $options) {
  _push(`<div${ssrRenderAttrs(_attrs)}><h2 id="从这里开始" tabindex="-1">从这里开始 <a class="header-anchor" href="#从这里开始" aria-label="Permalink to &quot;从这里开始&quot;">​</a></h2><p>这是一座已经通电的知识库。你可以先看看 <a href="./双链示例.html" class="wiki-link">双链怎么玩</a>，再读一遍 <a href="./快速开始.html" class="wiki-link">每天怎么用</a>，或者直接打开 <a href="./知识图谱.html" class="wiki-link">知识图谱</a> 看看笔记之间的关系。</p><p>遇到任何问题，<a href="./使用说明.html" class="wiki-link">使用说明</a> 里有完整的操作清单；想按意思检索笔记，可以看 <a href="./本地语义搜索.html" class="wiki-link">本地语义搜索</a>。</p></div>`);
}
const _sfc_setup = _sfc_main.setup;
_sfc_main.setup = (props, ctx) => {
  const ssrContext = useSSRContext();
  (ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("index.md");
  return _sfc_setup ? _sfc_setup(props, ctx) : void 0;
};
const index = /* @__PURE__ */ _export_sfc(_sfc_main, [["ssrRender", _sfc_ssrRender]]);
export {
  __pageData,
  index as default
};
