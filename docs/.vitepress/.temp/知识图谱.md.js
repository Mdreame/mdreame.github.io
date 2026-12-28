import { resolveComponent, useSSRContext } from "vue";
import { ssrRenderAttrs, ssrRenderComponent } from "vue/server-renderer";
import { _ as _export_sfc } from "./plugin-vue_export-helper.1tPrXgE0.js";
const __pageData = JSON.parse('{"title":"知识图谱","description":"","frontmatter":{},"headers":[],"relativePath":"知识图谱.md","filePath":"知识图谱.md","lastUpdated":1798424638000}');
const _sfc_main = { name: "知识图谱.md" };
function _sfc_ssrRender(_ctx, _push, _parent, _attrs, $props, $setup, $data, $options) {
  const _component_WikiGraph = resolveComponent("WikiGraph");
  _push(`<div${ssrRenderAttrs(_attrs)}><h1 id="知识图谱" tabindex="-1">知识图谱 <a class="header-anchor" href="#知识图谱" aria-label="Permalink to &quot;知识图谱&quot;">​</a></h1><p>每一条 <code>[[双链]]</code> 都是一条连线。这里展示当前知识库里所有笔记与双链的关系，点击节点可以直接打开笔记。</p>`);
  _push(ssrRenderComponent(_component_WikiGraph, null, null, _parent));
  _push(`<h2 id="怎么让图谱更丰富" tabindex="-1">怎么让图谱更丰富 <a class="header-anchor" href="#怎么让图谱更丰富" aria-label="Permalink to &quot;怎么让图谱更丰富&quot;">​</a></h2><ul><li>在笔记里多写 <a href="./双链示例.html" class="wiki-link">双链</a>，把相关想法连起来。</li><li>给常用主题建一个「索引页」，例如 <code>主题索引.md</code>，再从各个笔记链接过去。</li><li>还没写的笔记也可以先写 <code>[[想法名字]]</code>，等图谱里出现这个灰色的名字时再补上内容。</li></ul><p>返回 <a href="./快速开始.html" class="wiki-link">快速开始</a> 或查看 <a href="./使用说明.html" class="wiki-link">使用说明</a>。</p></div>`);
}
const _sfc_setup = _sfc_main.setup;
_sfc_main.setup = (props, ctx) => {
  const ssrContext = useSSRContext();
  (ssrContext.modules || (ssrContext.modules = /* @__PURE__ */ new Set())).add("知识图谱.md");
  return _sfc_setup ? _sfc_setup(props, ctx) : void 0;
};
const ____ = /* @__PURE__ */ _export_sfc(_sfc_main, [["ssrRender", _sfc_ssrRender]]);
export {
  __pageData,
  ____ as default
};
