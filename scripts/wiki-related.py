#!/usr/bin/env python3
"""生成 Obsidian 内可直接查看的「相关笔记」页面（语义相关 + 双链相连）。

用法：
  npm run related                    # 以当前 Obsidian 打开的笔记为查询，自动打开结果页
  npm run related -- "关键词"        # 以关键词为查询，自动打开结果页
  python3 scripts/wiki-related.py --top 8
"""
import argparse
import importlib.util
import json
import re
import subprocess
import sys
from pathlib import Path

_spec = importlib.util.spec_from_file_location("wiki_search", Path(__file__).resolve().parent / "wiki-search.py")
ws = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(ws)

RESULT_NAME = "语义相关.md"
RESULT_PATH = ws.DOCS / RESULT_NAME
WORKSPACE = ws.DOCS / ".obsidian" / "workspace.json"
VAULT_NAME = ws.DOCS.name  # docs


def note_names():
    return {p.relative_to(ws.DOCS).as_posix()[:-3] for p in ws.note_files()}


def resolve_ref(ref, notes):
    ref = ref.replace("\\", "/").strip()
    if ref.endswith(".md"):
        ref = ref[:-3]
    if ref in notes:
        return ref
    base = ref.split("/")[-1]
    matches = [n for n in notes if n.split("/")[-1] == base]
    return matches[0] if len(matches) == 1 else None


def current_note(notes):
    """从 Obsidian workspace.json 读取当前活动笔记；结果页自身则回退到最近打开的真实笔记。"""
    try:
        data = json.loads(WORKSPACE.read_text(encoding="utf-8"))

        def find_leaf(node, target_id):
            if isinstance(node, dict):
                if node.get("id") == target_id and node.get("type") == "leaf":
                    return node
                for child in node.get("children", []):
                    found = find_leaf(child, target_id)
                    if found:
                        return found
            elif isinstance(node, list):
                for child in node:
                    found = find_leaf(child, target_id)
                    if found:
                        return found
            return None

        active = data.get("active")
        leaf = find_leaf(data.get("main", {}), active) if active else None
        if leaf:
            f = leaf.get("state", {}).get("state", {}).get("file", "")
            name = f[:-3] if f.endswith(".md") else f
            if name in notes and name != RESULT_NAME[:-3]:
                return name

        for f in data.get("lastOpenFiles", []):
            name = f[:-3] if f.endswith(".md") else f
            if name in notes and name != RESULT_NAME[:-3]:
                return name
    except (OSError, ValueError):
        pass
    return None


def link_relations(source, notes):
    """返回 (当前笔记引用了谁, 谁引用了当前笔记)，均为相对 docs 的无扩展名路径。"""
    outgoing, incoming = set(), set()
    for p in ws.note_files():
        name = p.relative_to(ws.DOCS).as_posix()[:-3]
        raw = p.read_text(encoding="utf-8", errors="replace")
        refs = {
            resolve_ref(x.split("|")[0].split("#")[0].strip(), notes)
            for x in re.findall(r"(?<!!)\[\[([^\]]+)\]\]", raw)
        }
        for target in refs:
            if not target:
                continue
            if name == source and target != source:
                outgoing.add(target)
            elif target == source and name != source:
                incoming.add(name)
    return sorted(outgoing), sorted(incoming)


def render(source, query_text, semantic, outgoing, incoming, is_keyword):
    lines = ["# 相关笔记", ""]
    if is_keyword:
        lines.append(f"> 关键词：`{query_text}` · 语义模型 `{ws.MODEL}` · 仅本地运行")
    elif source:
        lines.append(f"> 基于 [[{source}]] 自动生成 · 语义模型 `{ws.MODEL}` · 仅本地运行")
    lines.append("")

    if not is_keyword and source:
        linked = sorted(set(outgoing) | set(incoming))
        lines.append("## 已经用双链相连的笔记")
        lines.append("")
        if linked:
            for name in linked:
                rel = []
                if name in outgoing:
                    rel.append("当前笔记引用")
                if name in incoming:
                    rel.append("引用了当前笔记")
                lines.append(f"- [[{name}]]（{'，'.join(rel)}）")
        else:
            lines.append("_目前还没有双链相连，可从下面按意思推荐的笔记里挑几篇补上 `[[双链]]`。_")
        lines.append("")

    lines.append("## 按意思推荐" if not is_keyword else "## 语义搜索结果")
    lines.append("")
    if not semantic:
        lines.append("_没有找到相关笔记。_")
    for i, (score, c) in enumerate(semantic, 1):
        name = c["note"]
        tag = ""
        if not is_keyword and source and name in set(outgoing) | set(incoming):
            tag = " · 已双链相连"
        lines.append(f"{i}. [[{name}]]  [相似度 {score:.3f}]{tag}")
        snippet = c["text"].replace("\n", " ")[:140]
        lines.append(f"   {snippet}")
        lines.append("")
    return "\n".join(lines).rstrip() + "\n"


def main():
    ap = argparse.ArgumentParser(description="在 Obsidian 中显示与当前笔记/关键词相关的笔记")
    ap.add_argument("query", nargs="?", help="可选：搜索关键词；省略时以当前打开的笔记为查询")
    ap.add_argument("--top", type=int, default=6, help="语义推荐条数（默认 6）")
    ap.add_argument("--rebuild", action="store_true", help="强制重建向量索引")
    ap.add_argument("--open", action="store_true", help="写完后唤起 Obsidian 打开结果页")
    args = ap.parse_args()

    chunks = ws.load_index(args.rebuild)
    if not chunks:
        raise SystemExit("docs 下没有找到可索引的笔记")

    notes = note_names()
    is_keyword = bool(args.query)
    source = None if is_keyword else current_note(notes)
    if not is_keyword and not source:
        raise SystemExit("未找到当前打开的笔记；请直接给出关键词，例如：npm run related -- \"双链\"")

    if is_keyword:
        query_text = args.query
        exclude = None
    else:
        p = ws.DOCS / (source + ".md")
        query_text = ws.clean_text(p.read_text(encoding="utf-8", errors="replace"))[:2000]
        if not query_text:
            raise SystemExit(f"笔记「{source}」没有可检索的正文")
        exclude = source

    semantic = ws.rank(query_text, chunks, args.top, exclude_note=exclude, dedup="note")
    outgoing, incoming = ([], []) if is_keyword else link_relations(source, notes)
    content = render(source, query_text, semantic, outgoing, incoming, is_keyword)
    RESULT_PATH.write_text(content, encoding="utf-8")

    print(f"已生成 {RESULT_PATH.name}（{'关键词：' + args.query if is_keyword else '基于：' + source}）")
    for i, (score, c) in enumerate(semantic, 1):
        print(f"  {i}. {c['note']}  [{score:.3f}]")

    if args.open:
        uri = f"obsidian://open?vault={VAULT_NAME}&file={RESULT_NAME[:-3]}"
        try:
            subprocess.run(["open", uri], check=False, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        except OSError:
            print("提示：自动打开失败，可在 Obsidian 里按 Cmd+O 打开「语义相关」")


if __name__ == "__main__":
    main()
