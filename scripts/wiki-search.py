#!/usr/bin/env python3
"""mywiki 本地语义搜索：用外接盘上的 Ollama + Qwen3-Embedding-4B 检索 docs 笔记。

用法：
  python3 scripts/wiki-search.py "想找的内容"
  python3 scripts/wiki-search.py --rebuild "想找的内容"
  npm run search -- "想找的内容"
"""
import argparse
import hashlib
import json
import math
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
OLLAMA = os.environ.get("OLLAMA_HOST", "http://127.0.0.1:11434")
MODEL = os.environ.get("WIKI_EMBED_MODEL", "qwen3-embedding:4b")
EXTERNAL_CACHE = Path("/Volumes/SANDISK ELE/ai/ollama/wiki-index.json")
LOCAL_CACHE = Path.home() / ".cache" / "mywiki-embed-index.json"
QUERY_PREFIX = "Instruct: Given a web search query, retrieve relevant passages that answer the query.\nQuery: "
CHUNK_SIZE = 700
OVERLAP = 120
IGNORED_NOTES = {"语义相关.md"}  # 自动生成的 Obsidian 结果页，不参与索引


def cache_path():
    return EXTERNAL_CACHE if EXTERNAL_CACHE.parent.is_dir() else LOCAL_CACHE


def note_files():
    files = []
    for p in sorted(DOCS.rglob("*.md")):
        rel = p.relative_to(DOCS).as_posix()
        if rel.startswith((".obsidian/", ".vitepress/")) or p.name in IGNORED_NOTES:
            continue
        files.append(p)
    return files


def clean_text(text):
    text = re.sub(r"^---\n.*?\n---\n", "", text, flags=re.S)
    text = re.sub(r"```.*?```", "", text, flags=re.S)
    text = re.sub(r"!\[\[[^\]]+\]\]", "", text)
    text = re.sub(r"\[\[([^\]|]+)\|([^\]]+)\]\]", r"\2", text)
    text = re.sub(r"\[\[([^\]]+)\]\]", r"\1", text)
    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)
    text = re.sub(r"[`*_>#-]", " ", text)
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{2,}", "\n", text)
    return text.strip()


def split_chunks(text, size=CHUNK_SIZE, overlap=OVERLAP):
    if len(text) <= size:
        return [text] if text else []
    chunks = []
    start = 0
    while start < len(text):
        end = min(start + size, len(text))
        if end < len(text):
            cut = text.rfind("\n", start + size // 2, end)
            if cut > start + size // 2:
                end = cut
        chunks.append(text[start:end].strip())
        if end >= len(text):
            break
        start = max(start + 1, end - overlap)
    return [c for c in chunks if c]


def build_chunks():
    chunks = []
    for p in note_files():
        raw = p.read_text(encoding="utf-8", errors="replace")
        note = p.relative_to(DOCS).as_posix()
        title = note[:-3]
        heading = ""
        part = []
        for line in raw.splitlines():
            if re.match(r"^#{1,3}\s+", line):
                if part:
                    body = clean_text("\n".join(part))
                    for i, c in enumerate(split_chunks(body)):
                        chunks.append({"note": title, "heading": heading, "part": i, "text": c})
                heading = re.sub(r"^#{1,3}\s+", "", line).strip()
                part = []
            else:
                part.append(line)
        if part:
            body = clean_text("\n".join(part))
            for i, c in enumerate(split_chunks(body)):
                chunks.append({"note": title, "heading": heading, "part": i, "text": c})
    return chunks


def embed(inputs):
    data = json.dumps({"model": MODEL, "input": inputs}).encode("utf-8")
    req = urllib.request.Request(
        f"{OLLAMA}/api/embed",
        data=data,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=300) as resp:
            body = json.loads(resp.read().decode("utf-8"))
    except urllib.error.URLError as e:
        raise SystemExit(f"无法连接本地 Ollama（{OLLAMA}）：{e}\n请先运行外接盘上的「启动 Ollama.command」")
    vecs = body.get("embeddings")
    if not vecs:
        raise SystemExit(f"Ollama 返回异常：{str(body)[:300]}")
    return vecs


def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    return dot / (na * nb) if na and nb else 0.0


def fingerprint():
    h = hashlib.sha256()
    for p in note_files():
        h.update(p.relative_to(DOCS).as_posix().encode("utf-8"))
        h.update(p.read_bytes())
    return h.hexdigest()


def load_index(rebuild=False):
    path = cache_path()
    fp = fingerprint()
    if not rebuild and path.exists():
        try:
            idx = json.loads(path.read_text(encoding="utf-8"))
            if idx.get("fingerprint") == fp and idx.get("model") == MODEL and idx.get("chunks"):
                return idx["chunks"]
        except (ValueError, OSError):
            pass
    chunks = build_chunks()
    if not chunks:
        return []
    print(f"正在建立索引：{len(chunks)} 个片段（模型 {MODEL}）...", file=sys.stderr)
    vecs = []
    for i in range(0, len(chunks), 16):
        batch = chunks[i:i + 16]
        vecs.extend(embed([c["text"] for c in batch]))
        print(f"  {min(i + 16, len(chunks))}/{len(chunks)}", file=sys.stderr)
    for c, v in zip(chunks, vecs):
        c["vec"] = v
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps({"fingerprint": fp, "model": MODEL, "chunks": chunks}), encoding="utf-8")
    print(f"索引已保存：{path}", file=sys.stderr)
    return chunks


def rank(query, chunks, top=5, exclude_note=None, dedup="section"):
    """按语义相似度排序；dedup='note' 时每篇笔记只保留最高分片段。"""
    qvec = embed([QUERY_PREFIX + query])[0]
    scored = [
        (cosine(qvec, c["vec"]), c)
        for c in chunks
        if not (exclude_note and c["note"] == exclude_note)
    ]
    scored.sort(key=lambda x: x[0], reverse=True)
    seen = set()
    result = []
    for score, c in scored:
        key = c["note"] if dedup == "note" else (c["note"], c["heading"])
        if key in seen:
            continue
        seen.add(key)
        result.append((score, c))
        if len(result) >= top:
            break
    return result


def main():
    ap = argparse.ArgumentParser(description="mywiki 本地语义搜索")
    ap.add_argument("query", help="要搜索的内容")
    ap.add_argument("--top", type=int, default=5, help="返回条数（默认 5）")
    ap.add_argument("--rebuild", action="store_true", help="强制重建索引")
    args = ap.parse_args()

    chunks = load_index(args.rebuild)
    if not chunks:
        raise SystemExit("docs 下没有找到可索引的笔记")

    for shown, (score, c) in enumerate(rank(args.query, chunks, args.top), 1):
        snippet = c["text"].replace("\n", " ")[:180]
        label = f"{c['note']}" + (f" › {c['heading']}" if c["heading"] else "")
        print(f"\n{shown}. {label}   [相似度 {score:.3f}]")
        print(f"   {snippet}")


if __name__ == "__main__":
    main()
