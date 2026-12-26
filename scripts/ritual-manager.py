#!/usr/bin/env python3
"""Cyber Bless Ritual Management System (仪式管理系统).

Manages each ritual as an independent declarative unit under:
    docs/ritual-index/rituals/<scene-id>.json

Resolves dispersed files across the repository (icons, Three.js code, READMEs,
tests, tradition cards, narratives, 8-locale names, storyboards, reference
images, research/plan docs, widget covers, store screenshots, scripts) and
generates synchronized catalog/index artifacts under docs/ritual-index/:
    - ritual-catalog.json
    - ritual-index.csv
    - ritual-index.md
    - ritual-files.csv
    - unmatched-files.csv
    - ritual-index.xlsx

Commands:
    python3 scripts/ritual-manager.py show <id-or-name>
    python3 scripts/ritual-manager.py list [keyword] [--cohort ...] [--status ...]
    python3 scripts/ritual-manager.py trace <repo-path>
    python3 scripts/ritual-manager.py register <scene-id> --name <中文名> [...]
    python3 scripts/ritual-manager.py update <scene-id> [...]
    python3 scripts/ritual-manager.py refresh
    python3 scripts/ritual-manager.py validate
    python3 scripts/ritual-manager.py serve [--port 8765]
"""

from __future__ import annotations

import argparse
import csv
import functools
import http.server
import io
import json
import mimetypes
import os
import posixpath
import re
import subprocess
import sys
import urllib.parse
from collections import defaultdict
from pathlib import Path
from typing import Any

DEFAULT_ROOT = Path(__file__).resolve().parents[1]

SCHEMA_VERSION = 1
SCENE_ID_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")

VALID_COHORTS = ("现有仪式", "新增搜集")
VALID_STATUSES = ("已实现", "开发中", "未开发")
VALID_VISIBILITIES = ("可见", "隐藏保留", "未接入")
LOCALES = ("zh-Hans", "zh-Hant", "en", "ja", "ko", "es", "pt", "fr")

VALID_FILE_CATEGORIES = (
    "图标",
    "图标生成源",
    "小组件封面",
    "小组件资源",
    "Three.js 实现",
    "场景说明",
    "场景测试",
    "场景目录其他文件",
    "木鱼模型与素材",
    "来源卡",
    "介绍文案",
    "多语种名称",
    "分镜",
    "参考图",
    "设计参考",
    "研究与计划文档",
    "商店截图",
    "相关脚本",
    "分镜目录其他文件",
    "其他相关文件",
)

CSV_COLUMNS = [
    "场景 ID",
    "中文名",
    "归属",
    "开发状态",
    "App 可见性",
    "来源卡 slug",
    "场景代码目录",
    "Three.js 实现",
    "场景说明",
    "图标",
    "图标生成源",
    "小组件封面",
    "来源卡",
    "介绍文案",
    "多语种名称",
    "分镜",
    "分镜文档目录",
    "参考图",
    "研究与计划文档",
    "商店截图",
    "其他相关文件",
    "共享汇总文件",
    "备注",
]

SHARED_EXISTING = [
    "packages/core/src/daily-scenes.ts",
    "packages/scenes/src/registry.ts",
    "packages/i18n/src/scene-source.json",
    "packages/i18n/src/catalogs/zh-Hans/scenes.json",
    "packages/i18n/src/catalogs/zh-Hans/narratives.json",
]

SHARED_NEW_DEFAULT = [
    "docs/research/ritual-craft-collection-2026-12-24/overall-table.csv",
    "docs/research/ritual-craft-collection-2026-12-24/overall-table.md",
    "docs/research/ritual-craft-storyboards-2026-12-24/index.md",
    "docs/research/ritual-craft-storyboards-2026-12-24/names.csv",
    "docs/research/ritual-craft-storyboards-2026-12-24/intros.md",
]

BASE_OWNED_PREFIXES = [
    "assets/scene-icons/soft3d/",
    "docs/research/ritual-craft-storyboards-2026-12-24/",
    "docs/research/ritual-craft-collection-2026-12-24/",
    "design/scene-references/",
    "assets/widgets/today/",
]

UNMATCHED_NOTE = "位于仪式资料目录，但文件名或目录名不含单一场景 ID，作为共享或批次资料保留"


def norm_rel(path_str: str, *, keep_trailing_slash: bool = False) -> str:
    cleaned = path_str.strip().replace("\\", "/")
    while cleaned.startswith("./"):
        cleaned = cleaned[2:]
    trailing = cleaned.endswith("/") and keep_trailing_slash
    cleaned = cleaned.strip("/")
    if not cleaned:
        return ""
    return f"{cleaned}/" if trailing else cleaned


def index_dir(root: Path) -> Path:
    return root / "docs" / "ritual-index"


def rituals_dir(root: Path) -> Path:
    return index_dir(root) / "rituals"


def extract_bracket_block(text: str, marker: str, open_ch: str = "[", close_ch: str = "]") -> str:
    if marker not in text:
        return ""
    idx = text.index(marker)
    eq_idx = text.find("=", idx)
    search_from = eq_idx if eq_idx >= 0 else idx
    start = text.find(open_ch, search_from)
    if start < 0:
        return ""
    depth = 0
    in_str: str | None = None
    escaped = False
    for pos in range(start, len(text)):
        ch = text[pos]
        if in_str:
            if escaped:
                escaped = False
            elif ch == "\\":
                escaped = True
            elif ch == in_str:
                in_str = None
            continue
        if ch in ("'", '"', "`"):
            in_str = ch
        elif ch == open_ch:
            depth += 1
        elif ch == close_ch:
            depth -= 1
            if depth == 0:
                return text[start : pos + 1]
    return text[start:]


def repo_files(root: Path) -> list[str]:
    git_dir = root / ".git"
    if git_dir.exists():
        try:
            tracked = (
                subprocess.check_output(["git", "ls-files", "-z"], cwd=root, stderr=subprocess.DEVNULL)
                .decode("utf-8")
                .split("\0")
            )
            extra = (
                subprocess.check_output(
                    ["git", "ls-files", "-z", "--others", "--exclude-standard"],
                    cwd=root,
                    stderr=subprocess.DEVNULL,
                )
                .decode("utf-8")
                .split("\0")
            )
            out = [
                f
                for f in (tracked + extra)
                if f and not f.startswith("docs/ritual-index/")
            ]
            return sorted(set(out))
        except (subprocess.SubprocessError, OSError):
            pass

    ignored_dirs = {".git", "node_modules", ".tmp", "dist", "build", "__pycache__"}
    collected: list[str] = []
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in ignored_dirs]
        rel_dir = Path(dirpath).relative_to(root).as_posix()
        if rel_dir == ".":
            rel_dir = ""
        if rel_dir == "docs/ritual-index" or rel_dir.startswith("docs/ritual-index/"):
            dirnames[:] = []
            continue
        for fname in filenames:
            rel = f"{rel_dir}/{fname}" if rel_dir else fname
            collected.append(rel)
    return sorted(set(collected))


def parse_built_in_scenes(root: Path) -> dict[str, dict[str, Any]]:
    daily_path = root / "packages/core/src/daily-scenes.ts"
    if not daily_path.is_file():
        return {}
    text = daily_path.read_text(encoding="utf-8")
    hidden_block = extract_bracket_block(text, "APP_HIDDEN_SCENE_IDS")
    hidden = set(re.findall(r'["\']([\w-]+)["\']', hidden_block))
    blessing_block = extract_bracket_block(text, "BLESSING_SCENE_IDS")
    blessing_ids = set(re.findall(r'["\']([\w-]+)["\']', blessing_block))
    wish_block = extract_bracket_block(text, "WISH_SCENE_IDS")
    wish_ids = set(re.findall(r'["\']([\w-]+)["\']', wish_block))

    builtin_block = extract_bracket_block(text, "export const builtInScenes")
    rows: dict[str, dict[str, Any]] = {}
    for index, obj in enumerate(re.findall(r"\{[^{}]*\}", builtin_block), start=1):
        mid = re.search(r'id:\s*["\']([\w-]+)["\']', obj)
        title = re.search(r'title:\s*["\']([^"\']+)["\']', obj)
        slug = re.search(r'traditionSlug:\s*([A-Z_]+|["\'][\w-]+["\'])', obj)
        engine = re.search(r'engine:\s*["\']([^"\']+)["\']', obj)
        if not mid or not title:
            continue
        sid = mid.group(1)
        slug_value = slug.group(1).strip("\"'") if slug else ""
        if slug_value == "PRODUCT_ORIGINAL":
            slug_value = "product-original"
        pool_kind = "祈福" if sid in blessing_ids else ("许愿" if sid in wish_ids else "")
        rows[sid] = {
            "id": sid,
            "order": index,
            "title": title.group(1),
            "slug": slug_value,
            "engine": engine.group(1) if engine else "",
            "hidden": sid in hidden,
            "poolKind": pool_kind,
        }
    return rows


def parse_registry_meta(root: Path) -> dict[str, dict[str, Any]]:
    reg_path = root / "packages/scenes/src/registry.ts"
    if not reg_path.is_file():
        return {}
    text = reg_path.read_text(encoding="utf-8")
    block = extract_bracket_block(text, "export const sceneRegistry")
    found: dict[str, dict[str, Any]] = {}
    for obj in re.findall(r"\{[^{}]*\}", block):
        mid = re.search(r'id:\s*["\']([\w-]+)["\']', obj)
        slug = re.search(r'traditionSlug:\s*([A-Z_]+|["\'][\w-]+["\'])', obj)
        if not mid:
            continue
        sid = mid.group(1)
        value = slug.group(1).strip("\"'") if slug else ""
        if value == "PRODUCT_ORIGINAL":
            value = "product-original"
        found[sid] = {"slug": value}
    return found


def parse_scene_icon_ids(root: Path) -> set[str]:
    icon_assets_path = root / "packages/app/src/scene-icon-assets.ts"
    if not icon_assets_path.is_file():
        return set()
    text = icon_assets_path.read_text(encoding="utf-8")
    block = extract_bracket_block(text, "export const SCENE_ICON_IDS")
    return set(re.findall(r'["\']([\w-]+)["\']', block))


def parse_icon_subjects_ids(root: Path) -> set[str]:
    subj_path = root / "assets/scene-icons/soft3d/subjects.json"
    if not subj_path.is_file():
        return set()
    data = json.loads(subj_path.read_text(encoding="utf-8"))
    return {item["id"] for item in data.get("subjects", []) if isinstance(item, dict) and "id" in item}


def parse_narrative_files(root: Path) -> dict[str, str]:
    found: dict[str, str] = {}
    folder = root / "packages/core/src/scene-narratives"
    if not folder.is_dir():
        return found
    for path in sorted(folder.glob("*.ts")):
        rel = path.relative_to(root).as_posix()
        for key in re.findall(r'^\s*"([\w-]+)"\s*:', path.read_text(encoding="utf-8"), re.M):
            found[key] = rel
    return found


def load_i18n_catalogs(root: Path) -> tuple[dict[str, dict[str, str]], dict[str, dict[str, str]]]:
    scenes_by_loc: dict[str, dict[str, str]] = {}
    narrs_by_loc: dict[str, dict[str, str]] = {}
    base = root / "packages/i18n/src/catalogs"
    if not base.is_dir():
        return scenes_by_loc, narrs_by_loc
    for loc in LOCALES:
        sp = base / loc / "scenes.json"
        np = base / loc / "narratives.json"
        scenes_by_loc[loc] = json.loads(sp.read_text(encoding="utf-8")) if sp.is_file() else {}
        narrs_by_loc[loc] = json.loads(np.read_text(encoding="utf-8")) if np.is_file() else {}
    return scenes_by_loc, narrs_by_loc


def parse_markdown_names_table(md_path: Path) -> dict[str, str]:
    if not md_path.is_file():
        return {}
    names: dict[str, str] = {}
    for line in md_path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line.startswith("|"):
            continue
        parts = [cell.strip().strip("`") for cell in line.strip("|").split("|")]
        if len(parts) >= 2 and parts[0] in LOCALES:
            names[parts[0]] = parts[1]
    return names


def load_storyboard_names_csv(csv_path: Path) -> dict[str, dict[str, str]]:
    if not csv_path.is_file():
        return {}
    out: dict[str, dict[str, str]] = {}
    with csv_path.open(encoding="utf-8-sig", newline="") as fh:
        for row in csv.DictReader(fh):
            sid = (row.get("scene_id") or "").strip()
            if sid:
                out[sid] = {k: (v or "").strip() for k, v in row.items()}
    return out


def normalize_manifest(data: dict[str, Any]) -> dict[str, Any]:
    roots_in = data.get("roots") or {}
    links_in = data.get("links") or {}
    include_in = links_in.get("include") or {}
    norm_include: dict[str, list[str]] = {}
    for cat, paths in sorted(include_in.items()):
        cleaned = sorted({norm_rel(p) for p in (paths or []) if norm_rel(p)})
        if cleaned:
            norm_include[cat] = cleaned

    norm_exclude = sorted({norm_rel(p) for p in (links_in.get("exclude") or []) if norm_rel(p)})
    ref_dirs = [
        norm_rel(d, keep_trailing_slash=True)
        for d in (roots_in.get("referenceDirs") or [])
        if norm_rel(d, keep_trailing_slash=True)
    ]
    # Deduplicate while keeping order
    seen_refs: set[str] = set()
    unique_refs: list[str] = []
    for d in ref_dirs:
        d_slash = d if d.endswith("/") else f"{d}/"
        if d_slash not in seen_refs:
            seen_refs.add(d_slash)
            unique_refs.append(d_slash)

    extra_prefixes = []
    seen_pref: set[str] = set()
    for p in roots_in.get("extraOwnedPrefixes") or []:
        cleaned = p.strip().replace("\\", "/")
        while cleaned.startswith("./"):
            cleaned = cleaned[2:]
        if cleaned and cleaned not in seen_pref:
            seen_pref.add(cleaned)
            extra_prefixes.append(cleaned)

    code_dir = norm_rel(roots_in.get("codeDir") or "", keep_trailing_slash=True)
    if code_dir and not code_dir.endswith("/"):
        code_dir += "/"
    story_dir = norm_rel(roots_in.get("storyboardDir") or "", keep_trailing_slash=True)
    if story_dir and not story_dir.endswith("/"):
        story_dir += "/"

    manifest: dict[str, Any] = {
        "schemaVersion": int(data.get("schemaVersion") or SCHEMA_VERSION),
        "id": (data.get("id") or "").strip(),
        "order": int(data.get("order") or 0),
        "nameZh": (data.get("nameZh") or "").strip(),
        "sceneTitleZh": (data.get("sceneTitleZh") or data.get("nameZh") or "").strip(),
        "cohort": (data.get("cohort") or "新增搜集").strip(),
        "status": (data.get("status") or "未开发").strip(),
        "visibility": (data.get("visibility") or "未接入").strip(),
        "traditionSlug": (data.get("traditionSlug") or "").strip(),
        "roots": {
            "codeDir": code_dir,
            "storyboardDir": story_dir,
            "referenceDirs": unique_refs,
            "icon": norm_rel(roots_in.get("icon") or ""),
            "extraOwnedPrefixes": extra_prefixes,
        },
    }
    collection = data.get("collection")
    if isinstance(collection, dict) and any(v not in ("", None) for v in collection.values()):
        manifest["collection"] = {
            "seq": collection.get("seq", ""),
            "batch": (collection.get("batch") or "").strip(),
            "group": (collection.get("group") or "").strip(),
            "category": (collection.get("category") or "").strip(),
            "region": (collection.get("region") or "").strip(),
            "difficulty": (collection.get("difficulty") or "").strip(),
            "collectionStatus": (collection.get("collectionStatus") or "").strip(),
            "proposedTradition": (collection.get("proposedTradition") or "").strip(),
            "interactionSummary": (collection.get("interactionSummary") or "").strip(),
        }
    if data.get("sharedFiles"):
        manifest["sharedFiles"] = [norm_rel(p) for p in data["sharedFiles"] if norm_rel(p)]
    manifest["links"] = {
        "include": norm_include,
        "exclude": norm_exclude,
    }
    manifest["notes"] = (data.get("notes") or "").strip()
    return manifest


def write_manifest(root: Path, manifest: dict[str, Any]) -> Path:
    norm = normalize_manifest(manifest)
    rdir = rituals_dir(root)
    rdir.mkdir(parents=True, exist_ok=True)
    out_path = rdir / f"{norm['id']}.json"
    content = json.dumps(norm, ensure_ascii=False, indent=2) + "\n"
    if not out_path.is_file() or out_path.read_text(encoding="utf-8") != content:
        out_path.write_text(content, encoding="utf-8")
    return out_path


def load_manifests(root: Path) -> list[dict[str, Any]]:
    rdir = rituals_dir(root)
    if not rdir.is_dir():
        return []
    manifests: list[dict[str, Any]] = []
    for path in sorted(rdir.glob("*.json")):
        raw = json.loads(path.read_text(encoding="utf-8"))
        norm = normalize_manifest(raw)
        norm["_manifestFile"] = path.relative_to(root).as_posix()
        norm["_filenameId"] = path.stem
        manifests.append(norm)
    manifests.sort(key=lambda m: (m["order"] if m["order"] > 0 else 10**9, m["id"]))
    return manifests


def sync_manifests_with_code(
    root: Path,
    manifests: list[dict[str, Any]],
    *,
    register_missing: bool = True,
    persist: bool = True,
) -> list[dict[str, Any]]:
    built_in = parse_built_in_scenes(root)
    registry = parse_registry_meta(root)
    if not built_in:
        return manifests

    by_id = {m["id"]: m for m in manifests}
    max_order = max((m["order"] for m in manifests), default=0)

    for sid, binfo in built_in.items():
        slug = binfo["slug"] or registry.get(sid, {}).get("slug", "") or "product-original"
        vis = "隐藏保留" if binfo["hidden"] else "可见"
        default_code_dir = f"packages/scenes/src/{sid}/" if (root / "packages/scenes/src" / sid).is_dir() else ""
        if sid == "woodfish" and not default_code_dir and (root / "packages/app/src/woodfish").is_dir():
            default_code_dir = "packages/app/src/woodfish/"

        if sid in by_id:
            m = by_id[sid]
            changed = False
            if m["status"] != "已实现":
                m["status"] = "已实现"
                changed = True
            if m["visibility"] != vis:
                m["visibility"] = vis
                changed = True
            if m["traditionSlug"] != slug:
                m["traditionSlug"] = slug
                changed = True
            if not m["sceneTitleZh"] or (m["cohort"] == "现有仪式" and m["sceneTitleZh"] != binfo["title"]):
                m["sceneTitleZh"] = binfo["title"]
                changed = True
            if m["cohort"] == "现有仪式" and m["nameZh"] != binfo["title"]:
                m["nameZh"] = binfo["title"]
                changed = True
            if not m["roots"]["codeDir"] and default_code_dir:
                m["roots"]["codeDir"] = default_code_dir
                changed = True
            default_icon = f"assets/scene-icons/soft3d/{sid}.webp"
            if not m["roots"]["icon"] and (root / default_icon).is_file():
                m["roots"]["icon"] = default_icon
                changed = True
            if changed and persist:
                write_manifest(root, m)
        elif register_missing:
            max_order += 1
            default_icon = f"assets/scene-icons/soft3d/{sid}.webp"
            ref_dirs = []
            if (root / "design/scene-references" / sid).is_dir():
                ref_dirs.append(f"design/scene-references/{sid}/")
            new_m = normalize_manifest(
                {
                    "schemaVersion": SCHEMA_VERSION,
                    "id": sid,
                    "order": max_order,
                    "nameZh": binfo["title"],
                    "sceneTitleZh": binfo["title"],
                    "cohort": "现有仪式",
                    "status": "已实现",
                    "visibility": vis,
                    "traditionSlug": slug,
                    "roots": {
                        "codeDir": default_code_dir,
                        "storyboardDir": "",
                        "referenceDirs": ref_dirs,
                        "icon": default_icon if (root / default_icon).is_file() else "",
                        "extraOwnedPrefixes": [],
                    },
                    "links": {"include": {}, "exclude": []},
                    "notes": "",
                }
            )
            if persist:
                p = write_manifest(root, new_m)
                new_m["_manifestFile"] = p.relative_to(root).as_posix()
                new_m["_filenameId"] = sid
            manifests.append(new_m)
            by_id[sid] = new_m

    manifests.sort(key=lambda m: (m["order"] if m["order"] > 0 else 10**9, m["id"]))
    return manifests


def bounded_ids(path: str, ids_longest: list[str]) -> set[str]:
    hits: list[tuple[int, int, str]] = []
    for scene_id in ids_longest:
        for match in re.finditer(re.escape(scene_id), path):
            start, end = match.start(), match.end()
            left = start == 0 or path[start - 1] in "/._-"
            right = end == len(path) or path[end] in "/._-"
            if left and right:
                hits.append((start, end, scene_id))
    keep: set[str] = set()
    for start, end, scene_id in hits:
        contained = any(
            other_start <= start and end <= other_end and (other_end - other_start) > (end - start)
            for other_start, other_end, _ in hits
        )
        if not contained:
            keep.add(scene_id)
    return keep


def classify_role(path: str, manifest: dict[str, Any]) -> str:
    scene_id = manifest["id"]
    roots = manifest["roots"]
    icon_path = roots.get("icon") or f"assets/scene-icons/soft3d/{scene_id}.webp"
    if path == icon_path or path == f"assets/scene-icons/soft3d/{scene_id}.webp":
        return "图标"
    if path.startswith("assets/scene-icons/soft3d/sources/") and Path(path).stem == scene_id:
        return "图标生成源"
    if path.startswith("assets/widgets/"):
        return "小组件封面"
    if "blessing_widget_" in path:
        return "小组件资源"
    if path.startswith("store/screenshots/"):
        return "商店截图"
    if path.startswith("content/traditions/") or path.startswith("content/display-notes/"):
        return "来源卡"
    if path.startswith("design/"):
        return "设计参考"

    code_dir = roots.get("codeDir") or f"packages/scenes/src/{scene_id}/"
    extra_prefixes = roots.get("extraOwnedPrefixes") or []
    in_code_tree = (code_dir and path.startswith(code_dir)) or any(
        path.startswith(pref) and pref.startswith("packages/") for pref in extra_prefixes
    )
    if in_code_tree:
        name = Path(path).name
        if name == "README.md":
            return "场景说明"
        if ".test." in name:
            return "场景测试"
        if name.endswith((".ts", ".tsx")):
            return "Three.js 实现"
        return "场景目录其他文件"

    if any(
        path.startswith(pref) and (pref.startswith("assets/") or pref.startswith("content/"))
        for pref in extra_prefixes
    ):
        name = Path(path).name
        if name == "README.md":
            return "场景说明"
        if ".test." in name:
            return "场景测试"
        if path.endswith((".ts", ".tsx")):
            return "Three.js 实现"
        return "木鱼模型与素材" if scene_id == "woodfish" else "场景目录其他文件"

    story_dir = roots.get("storyboardDir") or f"docs/research/ritual-craft-storyboards-2026-12-24/{scene_id}/"
    if story_dir and path.startswith(story_dir):
        rest = path[len(story_dir) :]
        if rest == "storyboard.md":
            return "分镜"
        if rest == "intro.md":
            return "介绍文案"
        if rest == "names.md":
            return "多语种名称"
        if rest.startswith("references/"):
            return "参考图"
        return "分镜目录其他文件"

    for ref_dir in roots.get("referenceDirs") or []:
        if ref_dir and path.startswith(ref_dir):
            return "参考图"

    if path.startswith("docs/") or path.startswith("specs/"):
        return "研究与计划文档"
    if path.startswith("scripts/"):
        return "相关脚本"
    return "其他相关文件"


def compose_note(manifest: dict[str, Any]) -> str:
    parts: list[str] = []
    manual = manifest.get("notes") or ""
    if manual:
        parts.append(manual)

    coll = manifest.get("collection")
    if coll and manifest["cohort"] == "新增搜集":
        seq = coll.get("seq", "")
        batch = coll.get("batch", "")
        group = coll.get("group", "")
        header_bits = []
        if seq != "":
            header_bits.append(f"搜集序号 {seq}")
        if batch:
            header_bits.append(str(batch))
        if group:
            header_bits.append(f"分组 {group}")
        status_sentence = "场景代码尚未开发。" if manifest["status"] == "未开发" else f"开发状态：{manifest['status']}。"
        if header_bits:
            parts.append("；".join(header_bits) + f"。{status_sentence}")
        else:
            parts.append(status_sentence)
        c_status = coll.get("collectionStatus", "")
        if c_status and c_status != "新":
            parts.append(f"搜集状态：{c_status}。")
        scene_title = manifest.get("sceneTitleZh", "")
        if scene_title and scene_title != manifest.get("nameZh", ""):
            parts.append(f"场景名：{scene_title}。")

    if manifest.get("traditionSlug") == "product-original" and "产品原创" not in " ".join(parts):
        parts.append("产品原创，没有单独的 content/traditions 来源卡。")

    return " ".join(p.strip() for p in parts if p.strip())


def join_paths(paths: list[str]) -> str:
    return "; ".join(paths)


def md_paths(paths: list[str]) -> str:
    if not paths:
        return "—"
    return "<br>".join(f"`{p}`" for p in paths)


def resolve_catalog(root: Path, manifests: list[dict[str, Any]]) -> dict[str, Any]:
    files = repo_files(root)
    files_set = set(files)
    built_in = parse_built_in_scenes(root)
    registry = parse_registry_meta(root)
    narratives_map = parse_narrative_files(root)
    i18n_scenes, i18n_narrs = load_i18n_catalogs(root)
    story_names_csv = load_storyboard_names_csv(
        root / "docs/research/ritual-craft-storyboards-2026-12-24/names.csv"
    )

    all_ids = [m["id"] for m in manifests]
    idset = set(all_ids)
    longest_ids = sorted(all_ids, key=len, reverse=True)

    # Map explicit roots / prefixes to ritual IDs (longest prefix wins)
    prefix_owners: list[tuple[str, str]] = []
    for m in manifests:
        sid = m["id"]
        r = m["roots"]
        for d in [r.get("codeDir"), r.get("storyboardDir"), *(r.get("referenceDirs") or []), *(r.get("extraOwnedPrefixes") or [])]:
            if d:
                prefix_owners.append((d, sid))
    prefix_owners.sort(key=lambda item: len(item[0]), reverse=True)

    assigned: dict[str, set[str]] = defaultdict(set)
    for path in files:
        if path.startswith("content/traditions/") or path.startswith("content/display-notes/"):
            continue
        matched_prefix_owner = None
        for pref, owner_id in prefix_owners:
            if path.startswith(pref):
                matched_prefix_owner = owner_id
                break
        if matched_prefix_owner:
            assigned[matched_prefix_owner].add(path)
            continue

        owners = [part for part in path.split("/")[:-1] if part in idset]
        if owners:
            assigned[owners[-1]].add(path)
            continue

        for sid in bounded_ids(path, longest_ids):
            assigned[sid].add(path)

    # Tradition & display-notes cards: strictly match explicit traditionSlug (never guess by scene ID)
    tradition_files = [
        p for p in files if p.startswith("content/traditions/") or p.startswith("content/display-notes/")
    ]
    tradition_by_stem: dict[str, list[str]] = defaultdict(list)
    for path in tradition_files:
        tradition_by_stem[Path(path).stem].append(path)

    for m in manifests:
        sid = m["id"]
        slug = m.get("traditionSlug") or ""
        if slug and slug != "product-original":
            for path in tradition_by_stem.get(slug, []):
                assigned[sid].add(path)

    records: list[dict[str, str]] = []
    file_rows: list[dict[str, str]] = []
    resolved_rituals: list[dict[str, Any]] = []
    all_assigned_paths: set[str] = set()
    all_shared_paths: set[str] = set()

    for m in manifests:
        sid = m["id"]
        excluded = set(m["links"].get("exclude") or [])
        auto_paths = sorted(p for p in assigned.get(sid, set()) if p not in excluded)

        grouped: dict[str, list[str]] = defaultdict(list)
        for path in auto_paths:
            role = classify_role(path, m)
            grouped[role].append(path)

        # Apply explicit manual links.include
        for cat, inc_paths in (m["links"].get("include") or {}).items():
            for p in inc_paths:
                if p in excluded:
                    continue
                # Remove from any auto-assigned category on the same ritual to avoid duplicate category entries
                for existing_cat, existing_list in grouped.items():
                    if existing_cat != cat and p in existing_list:
                        existing_list.remove(p)
                if p not in grouped[cat]:
                    grouped[cat].append(p)

        for cat in list(grouped.keys()):
            grouped[cat] = sorted(dict.fromkeys(grouped[cat]))

        # Directories & Icon
        code_dir = m["roots"].get("codeDir") or ""
        if not code_dir and (root / "packages/scenes/src" / sid).is_dir():
            code_dir = f"packages/scenes/src/{sid}/"

        story_dir = m["roots"].get("storyboardDir") or ""
        if not story_dir and (root / "docs/research/ritual-craft-storyboards-2026-12-24" / sid).is_dir():
            story_dir = f"docs/research/ritual-craft-storyboards-2026-12-24/{sid}/"

        ref_dirs = list(m["roots"].get("referenceDirs") or [])
        if not ref_dirs:
            if story_dir and (root / story_dir / "references").is_dir():
                ref_dirs.append(f"{story_dir}references/")
            if (root / "design/scene-references" / sid).is_dir():
                ref_dirs.append(f"design/scene-references/{sid}/")

        icon_candidate = m["roots"].get("icon") or f"assets/scene-icons/soft3d/{sid}.webp"
        icon = icon_candidate if (root / icon_candidate).is_file() else ""
        if icon and icon not in grouped["图标"]:
            grouped["图标"].insert(0, icon)

        # Intro copy & multilingual names pointers + resolved values
        resolved_names: dict[str, str] = {}
        narrative_preview_zh = ""
        concrete_i18n_files: list[str] = []

        is_implemented = m["status"] == "已实现" or sid in built_in
        if is_implemented:
            if sid in narratives_map and narratives_map[sid] not in grouped["介绍文案"]:
                grouped["介绍文案"].insert(0, narratives_map[sid])
            if (root / "packages/i18n/src/catalogs").is_dir():
                if "packages/i18n/src/catalogs/*/narratives.json" not in grouped["介绍文案"]:
                    grouped["介绍文案"].append("packages/i18n/src/catalogs/*/narratives.json")
            if (root / "packages/core/src/daily-scenes.ts").is_file():
                if "packages/core/src/daily-scenes.ts" not in grouped["多语种名称"]:
                    grouped["多语种名称"].append("packages/core/src/daily-scenes.ts")
            if (root / "packages/i18n/src/catalogs").is_dir():
                if "packages/i18n/src/catalogs/*/scenes.json" not in grouped["多语种名称"]:
                    grouped["多语种名称"].append("packages/i18n/src/catalogs/*/scenes.json")

            zh_scenes = i18n_scenes.get("zh-Hans", {})
            title_key = next((k for k in zh_scenes if k.startswith(f"scene.{sid}.title.")), "")
            if title_key:
                for loc in LOCALES:
                    val = i18n_scenes.get(loc, {}).get(title_key, "")
                    if val:
                        resolved_names[loc] = val
                        concrete_i18n_files.append(f"packages/i18n/src/catalogs/{loc}/scenes.json")

            zh_narrs = i18n_narrs.get("zh-Hans", {})
            narr_key = next((k for k in zh_narrs if k.startswith(f"scene.{sid}.narrative.")), "")
            if narr_key:
                full_narr = zh_narrs.get(narr_key, "").strip()
                narrative_preview_zh = full_narr.splitlines()[0].strip() if full_narr else ""
                for loc in LOCALES:
                    if narr_key in i18n_narrs.get(loc, {}):
                        concrete_i18n_files.append(f"packages/i18n/src/catalogs/{loc}/narratives.json")

        if story_dir:
            intro_md_rel = f"{story_dir}intro.md"
            names_md_rel = f"{story_dir}names.md"
            if (root / intro_md_rel).is_file():
                if intro_md_rel not in grouped["介绍文案"]:
                    grouped["介绍文案"].append(intro_md_rel)
                if not narrative_preview_zh:
                    txt = (root / intro_md_rel).read_text(encoding="utf-8").strip()
                    narrative_preview_zh = txt.splitlines()[0].strip() if txt else ""
            if (root / names_md_rel).is_file():
                if names_md_rel not in grouped["多语种名称"]:
                    grouped["多语种名称"].append(names_md_rel)
                if not resolved_names:
                    resolved_names.update(parse_markdown_names_table(root / names_md_rel))
            shared_names_csv = "docs/research/ritual-craft-storyboards-2026-12-24/names.csv"
            if (
                story_dir.startswith("docs/research/ritual-craft-storyboards-2026-12-24/")
                and (root / shared_names_csv).is_file()
            ):
                if shared_names_csv not in grouped["多语种名称"]:
                    grouped["多语种名称"].append(shared_names_csv)
                if not resolved_names and sid in story_names_csv:
                    for loc in LOCALES:
                        if story_names_csv[sid].get(loc):
                            resolved_names[loc] = story_names_csv[sid][loc]

        if not resolved_names.get("zh-Hans") and m.get("sceneTitleZh"):
            resolved_names["zh-Hans"] = m["sceneTitleZh"]

        # Shared summary files
        if m.get("sharedFiles"):
            shared = list(m["sharedFiles"])
        elif is_implemented:
            shared = [p for p in SHARED_EXISTING if (root / p).is_file()]
        elif story_dir.startswith("docs/research/ritual-craft-storyboards-2026-12-24/"):
            shared = [p for p in SHARED_NEW_DEFAULT if (root / p).is_file()]
        else:
            shared = []

        note = compose_note(m)
        slug = m.get("traditionSlug") or ""

        other_combined = (
            grouped["场景测试"]
            + grouped["场景目录其他文件"]
            + grouped["木鱼模型与素材"]
            + grouped["相关脚本"]
            + grouped["其他相关文件"]
            + grouped["分镜目录其他文件"]
        )

        record = {
            "场景 ID": sid,
            "中文名": m["nameZh"],
            "归属": m["cohort"],
            "开发状态": m["status"],
            "App 可见性": m["visibility"],
            "来源卡 slug": slug,
            "场景代码目录": code_dir,
            "Three.js 实现": join_paths(grouped["Three.js 实现"]),
            "场景说明": join_paths(grouped["场景说明"]),
            "图标": icon,
            "图标生成源": join_paths(grouped["图标生成源"]),
            "小组件封面": join_paths(grouped["小组件封面"] + grouped["小组件资源"]),
            "来源卡": join_paths(grouped["来源卡"]),
            "介绍文案": join_paths(grouped["介绍文案"]),
            "多语种名称": join_paths(grouped["多语种名称"]),
            "分镜": join_paths(grouped["分镜"]),
            "分镜文档目录": story_dir,
            "参考图": join_paths(grouped["参考图"] + grouped["设计参考"]),
            "研究与计划文档": join_paths(grouped["研究与计划文档"]),
            "商店截图": join_paths(grouped["商店截图"]),
            "其他相关文件": join_paths(other_combined),
            "共享汇总文件": join_paths(shared),
            "备注": note,
        }
        records.append(record)

        for role, role_paths in grouped.items():
            for path in role_paths:
                file_rows.append({"场景 ID": sid, "归属": m["cohort"], "类别": role, "路径": path})
                if "*" not in path:
                    all_assigned_paths.add(path)
        if code_dir:
            file_rows.append({"场景 ID": sid, "归属": m["cohort"], "类别": "场景代码目录", "路径": code_dir})
        if story_dir:
            file_rows.append({"场景 ID": sid, "归属": m["cohort"], "类别": "分镜文档目录", "路径": story_dir})
        for path in shared:
            file_rows.append({"场景 ID": sid, "归属": m["cohort"], "类别": "共享汇总文件", "路径": path})
            all_shared_paths.add(path)

        files_by_category = {cat: grouped[cat] for cat in VALID_FILE_CATEGORIES if grouped.get(cat)}
        resolved_rituals.append(
            {
                "id": sid,
                "order": m["order"],
                "manifestFile": m.get("_manifestFile") or f"docs/ritual-index/rituals/{sid}.json",
                "nameZh": m["nameZh"],
                "sceneTitleZh": m["sceneTitleZh"],
                "cohort": m["cohort"],
                "status": m["status"],
                "visibility": m["visibility"],
                "traditionSlug": slug,
                "poolKind": built_in.get(sid, {}).get("poolKind", ""),
                "engine": built_in.get(sid, {}).get("engine", ""),
                "collection": m.get("collection") or None,
                "names": resolved_names,
                "narrativePreviewZh": narrative_preview_zh,
                "directories": {
                    "codeDir": code_dir,
                    "storyboardDir": story_dir,
                    "referenceDirs": ref_dirs,
                },
                "files": {
                    "icon": icon,
                    "iconSources": grouped["图标生成源"],
                    "widgetCovers": grouped["小组件封面"] + grouped["小组件资源"],
                    "threeJs": grouped["Three.js 实现"],
                    "sceneReadme": grouped["场景说明"],
                    "sceneTests": grouped["场景测试"],
                    "sceneAssets": grouped["场景目录其他文件"] + grouped["木鱼模型与素材"],
                    "traditionCards": grouped["来源卡"],
                    "introCopy": grouped["介绍文案"],
                    "multilingualNames": grouped["多语种名称"],
                    "concreteI18nCatalogs": concrete_i18n_files,
                    "storyboard": grouped["分镜"] + grouped["分镜目录其他文件"],
                    "references": grouped["参考图"] + grouped["设计参考"],
                    "researchAndPlans": grouped["研究与计划文档"],
                    "storeScreenshots": grouped["商店截图"],
                    "scripts": grouped["相关脚本"],
                    "other": grouped["其他相关文件"],
                    "shared": shared,
                    "byCategory": files_by_category,
                },
                "manualLinks": m["links"],
                "notes": note,
                "manualNotes": m.get("notes") or "",
            }
        )

    # Unmatched shared/batch files in ritual-owned folders
    owned_prefixes = list(BASE_OWNED_PREFIXES)
    for m in manifests:
        sd = m["roots"].get("storyboardDir") or ""
        if sd and "/" in sd.strip("/"):
            parent_pref = sd.strip("/").rsplit("/", 1)[0] + "/"
            if parent_pref not in owned_prefixes:
                owned_prefixes.append(parent_pref)

    unmatched: list[dict[str, str]] = []
    for path in files:
        if not any(path.startswith(prefix) for prefix in owned_prefixes):
            continue
        if path in all_assigned_paths or path in all_shared_paths:
            continue
        unmatched.append({"路径": path, "说明": UNMATCHED_NOTE})

    existing_n = sum(1 for r in records if r["归属"] == "现有仪式")
    new_n = sum(1 for r in records if r["归属"] == "新增搜集")

    return {
        "schemaVersion": SCHEMA_VERSION,
        "summary": {
            "total": len(records),
            "existing": existing_n,
            "newCollection": new_n,
            "implemented": sum(1 for r in records if r["开发状态"] == "已实现"),
            "inProgress": sum(1 for r in records if r["开发状态"] == "开发中"),
            "unimplemented": sum(1 for r in records if r["开发状态"] == "未开发"),
            "visibleInApp": sum(1 for r in records if r["App 可见性"] == "可见"),
            "hiddenRetained": sum(1 for r in records if r["App 可见性"] == "隐藏保留"),
            "notConnected": sum(1 for r in records if r["App 可见性"] == "未接入"),
            "fileAssociations": len(file_rows),
            "unmatchedSharedFiles": len(unmatched),
        },
        "rituals": resolved_rituals,
        "records": records,
        "fileRows": file_rows,
        "unmatchedRows": unmatched,
        "repoFilesSet": files_set,
    }


def render_csv_string(fieldnames: list[str], rows: list[dict[str, str]]) -> str:
    buf = io.StringIO(newline="")
    writer = csv.DictWriter(buf, fieldnames=fieldnames, lineterminator="\r\n")
    writer.writeheader()
    writer.writerows(rows)
    return buf.getvalue()


def render_markdown(catalog: dict[str, Any]) -> str:
    records = catalog["records"]
    existing_n = catalog["summary"]["existing"]
    new_n = catalog["summary"]["newCollection"]
    lines = [
        "# 仪式文件索引",
        "",
        "按仪式汇总散落在仓库里的代码、图标、文案、分镜、参考图和来源卡。索引由仪式管理系统从 `docs/ritual-index/rituals/*.json` 与当前仓库路径自动生成，不移动文件。",
        "",
        f"- 行数：{len(records)}（现有仪式 {existing_n}，新增搜集 {new_n}）",
        "- 归属列区分「现有仪式」和「新增搜集」。新增搜集的 84 项尚未开发场景代码，也未接入 App。",
        "- 单仪式登记目录：`docs/ritual-index/rituals/<场景 ID>.json`；结构化汇总：[ritual-catalog.json](ritual-catalog.json)。",
        "- 表格文件：[ritual-index.csv](ritual-index.csv)（一行一个仪式）、[ritual-files.csv](ritual-files.csv)（一行一个文件）、[unmatched-files.csv](unmatched-files.csv)、[ritual-index.xlsx](ritual-index.xlsx)。",
        "- 维护与查询说明见 [README.md](README.md)。刷新命令：`python3 scripts/ritual-manager.py refresh`（兼容 `python3 scripts/build-ritual-index.py`）。",
        "",
        "| 场景 ID | 中文名 | 归属 | 开发状态 | App 可见性 | 代码 | 图标 | 文案与名称 | 分镜与参考 | 来源卡 | 其他 |",
        "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ]
    for rec in records:
        code: list[str] = []
        if rec["场景代码目录"]:
            code.append(rec["场景代码目录"])
        code += [p for p in rec["Three.js 实现"].split("; ") if p]
        code += [p for p in rec["场景说明"].split("; ") if p]
        copy = [p for p in rec["介绍文案"].split("; ") if p] + [
            p for p in rec["多语种名称"].split("; ") if p
        ]
        story: list[str] = []
        if rec["分镜文档目录"]:
            story.append(rec["分镜文档目录"])
        story += [p for p in rec["分镜"].split("; ") if p]
        refs = [p for p in rec["参考图"].split("; ") if p]
        if len(refs) > 4:
            dirs = sorted(set(str(Path(p).parent) + "/" for p in refs))
            refs = dirs + [f"共 {len(refs)} 个文件"]
        other: list[str] = []
        for key in ("图标生成源", "小组件封面", "研究与计划文档", "商店截图", "其他相关文件"):
            other += [p for p in rec[key].split("; ") if p]
        shots = [p for p in rec["商店截图"].split("; ") if p]
        if len(shots) > 3:
            other = [p for p in other if p not in shots]
            other.append(f"商店截图 {len(shots)} 张，见 ritual-files.csv")
        if len(other) > 8:
            other = other[:8] + [f"另有 {len(other) - 8} 项，见 ritual-files.csv"]
        icon = [rec["图标"]] if rec["图标"] else []
        source = [p for p in rec["来源卡"].split("; ") if p]
        lines.append(
            "| "
            + " | ".join(
                [
                    f"`{rec['场景 ID']}`",
                    rec["中文名"].replace("|", "\\|"),
                    rec["归属"],
                    rec["开发状态"],
                    rec["App 可见性"],
                    md_paths(code),
                    md_paths(icon),
                    md_paths(copy),
                    md_paths(story + refs),
                    md_paths(source),
                    md_paths(other),
                ]
            )
            + " |"
        )
    return "\n".join(lines) + "\n"


def render_catalog_json(catalog: dict[str, Any]) -> str:
    payload = {
        "schemaVersion": catalog["schemaVersion"],
        "summary": catalog["summary"],
        "rituals": catalog["rituals"],
        "unmatchedSharedFiles": catalog["unmatchedRows"],
    }
    return json.dumps(payload, ensure_ascii=False, indent=2) + "\n"


def expected_xlsx_sheets(catalog: dict[str, Any]) -> list[tuple[str, list[list[str]]]]:
    sheet1_rows = [CSV_COLUMNS] + [[rec[col] for col in CSV_COLUMNS] for rec in catalog["records"]]
    file_cols = ["场景 ID", "归属", "类别", "路径"]
    sheet2_rows = [file_cols] + [[row[col] for col in file_cols] for row in catalog["fileRows"]]
    unmatched_cols = ["路径", "说明"]
    sheet3_rows = [unmatched_cols] + [[row[col] for col in unmatched_cols] for row in catalog["unmatchedRows"]]
    return [
        ("按仪式", sheet1_rows),
        ("按文件", sheet2_rows),
        ("共享文件", sheet3_rows),
    ]


def xlsx_matches_expected(xlsx_path: Path, expected_sheets: list[tuple[str, list[list[str]]]]) -> bool:
    if not xlsx_path.is_file():
        return False
    try:
        import openpyxl
    except ImportError:
        return False
    try:
        wb = openpyxl.load_workbook(xlsx_path, read_only=True, data_only=True)
    except Exception:
        return False
    try:
        if wb.sheetnames != [name for name, _ in expected_sheets]:
            return False
        for name, exp_rows in expected_sheets:
            ws = wb[name]
            actual_rows = [
                [("" if cell is None else str(cell)) for cell in row]
                for row in ws.iter_rows(values_only=True)
            ]
            if actual_rows != exp_rows:
                return False
        return True
    finally:
        wb.close()


def write_xlsx(xlsx_path: Path, expected_sheets: list[tuple[str, list[list[str]]]], *, force: bool = False) -> bool:
    if not force and xlsx_matches_expected(xlsx_path, expected_sheets):
        return False
    import openpyxl
    from openpyxl.styles import Alignment, Font, PatternFill
    from openpyxl.utils import get_column_letter

    wb = openpyxl.Workbook()
    wb.remove(wb.active)

    header_font = Font(bold=True)
    header_fill = PatternFill("solid", fgColor="F3E6C8")
    cell_align = Alignment(wrap_text=True, vertical="top")

    for sheet_name, rows in expected_sheets:
        ws = wb.create_sheet(title=sheet_name)
        for row in rows:
            ws.append(row)
        ws.freeze_panes = "A2"
        max_col_letter = get_column_letter(len(rows[0]))
        ws.auto_filter.ref = f"A1:{max_col_letter}{len(rows)}"

        for col_idx in range(1, len(rows[0]) + 1):
            c = ws.cell(1, col_idx)
            c.font = header_font
            c.fill = header_fill
            c.alignment = cell_align

        for row_idx in range(2, len(rows) + 1):
            for col_idx in range(1, len(rows[0]) + 1):
                ws.cell(row_idx, col_idx).alignment = cell_align

        # Compute readable column widths (12..48) sampled across all rows
        for col_idx in range(1, len(rows[0]) + 1):
            col_letter = get_column_letter(col_idx)
            sample_max = 0
            for r in rows[:300]:
                val = r[col_idx - 1]
                # Estimate visual width with CJK characters counted as ~2
                vis_len = sum(2 if ord(ch) > 127 else 1 for ch in val.split("; ")[0][:60])
                if vis_len > sample_max:
                    sample_max = vis_len
            ws.column_dimensions[col_letter].width = float(min(48, max(12, sample_max + 2)))

    xlsx_path.parent.mkdir(parents=True, exist_ok=True)
    wb.save(xlsx_path)
    return True


def write_text_if_changed(path: Path, text: str, *, encoding: str) -> bool:
    path.parent.mkdir(parents=True, exist_ok=True)
    raw_bytes = text.encode(encoding)
    if path.is_file() and path.read_bytes() == raw_bytes:
        return False
    path.write_bytes(raw_bytes)
    return True


def write_generated_indexes(root: Path, catalog: dict[str, Any], *, force_xlsx: bool = False) -> dict[str, bool]:
    out = index_dir(root)
    out.mkdir(parents=True, exist_ok=True)

    changed: dict[str, bool] = {}
    changed["ritual-catalog.json"] = write_text_if_changed(
        out / "ritual-catalog.json", render_catalog_json(catalog), encoding="utf-8"
    )
    changed["ritual-index.csv"] = write_text_if_changed(
        out / "ritual-index.csv", render_csv_string(CSV_COLUMNS, catalog["records"]), encoding="utf-8-sig"
    )
    changed["ritual-files.csv"] = write_text_if_changed(
        out / "ritual-files.csv",
        render_csv_string(["场景 ID", "归属", "类别", "路径"], catalog["fileRows"]),
        encoding="utf-8-sig",
    )
    changed["unmatched-files.csv"] = write_text_if_changed(
        out / "unmatched-files.csv",
        render_csv_string(["路径", "说明"], catalog["unmatchedRows"]),
        encoding="utf-8-sig",
    )
    changed["ritual-index.md"] = write_text_if_changed(
        out / "ritual-index.md", render_markdown(catalog), encoding="utf-8"
    )
    changed["ritual-index.xlsx"] = write_xlsx(
        out / "ritual-index.xlsx", expected_xlsx_sheets(catalog), force=force_xlsx
    )
    return changed


def bootstrap_manifests_from_legacy_sources(root: Path) -> list[dict[str, Any]]:
    """One-time seed of docs/ritual-index/rituals/<id>.json from existing repo sources."""
    built_in = parse_built_in_scenes(root)
    registry = parse_registry_meta(root)

    # Verified explicit file links for single-ritual docs/scripts whose filenames omit full <scene-id>
    verified_manual_links: dict[str, dict[str, list[str]]] = {
        "crane": {"相关脚本": ["scripts/gen-orizuru-cp.py"]},
        "woodfish": {"研究与计划文档": ["specs/notes-mokugyo.md"]},
        "hongsheng-red-string": {
            "研究与计划文档": ["content/traditions/hongsheng-red-string.md"]
        },
        "minangkabau-spinning-top": {
            "研究与计划文档": ["docs/research/2026-10-19-yeondeunghoe-spinning-top.md"]
        },
        "korean-bojagi-wrap": {
            "研究与计划文档": ["docs/research/2026-10-19-bojagi-coverage.md"],
            "相关脚本": ["scripts/verify-bojagi-drop.mjs"],
        },
        "vietnamese-bamboo-dragonfly": {
            "研究与计划文档": ["docs/research/2026-10-19-dragonfly-balance.md"],
            "相关脚本": ["scripts/verify-dragonfly-balance.mjs"],
        },
        "turkish-ebru-paper": {
            "研究与计划文档": ["docs/research/2026-10-19-ebru-paper-pickup.md"],
            "相关脚本": ["scripts/verify-ebru-paper-pickup.mjs"],
        },
        "setsubun-mamemaki": {
            "研究与计划文档": ["docs/research/2026-10-19-setsubun-card-history.md"]
        },
        "indonesian-angklung": {
            "研究与计划文档": ["docs/research/2026-10-20-angklung-free-shake.md"],
            "相关脚本": ["scripts/verify-angklung-free-shake.mjs"],
        },
        "japanese-wagasa": {
            "研究与计划文档": ["docs/research/2026-10-28-wagasa-i18n.md"]
        },
        "furin-wind-chime": {
            "研究与计划文档": ["docs/research/2026-11-05-furin-handling-flow.md"]
        },
        "chinese-diabolo": {"相关脚本": ["scripts/verify-diabolo-feedback.mjs"]},
        "mongolian-felt-ger": {"相关脚本": ["scripts/verify-ger-drop.mjs"]},
        "malawi-sansi": {"相关脚本": ["scripts/verify-sansi-play.mjs"]},
        "korean-yutnori": {"相关脚本": ["scripts/verify-yutnori-play.mjs"]},
    }

    created: list[dict[str, Any]] = []
    order = 0

    for sid, binfo in sorted(built_in.items(), key=lambda item: item[1]["order"]):
        order += 1
        slug = binfo["slug"] or registry.get(sid, {}).get("slug", "") or "product-original"
        vis = "隐藏保留" if binfo["hidden"] else "可见"
        code_dir = f"packages/scenes/src/{sid}/" if (root / "packages/scenes/src" / sid).is_dir() else ""
        ref_dirs: list[str] = []
        if (root / "design/scene-references" / sid).is_dir():
            ref_dirs.append(f"design/scene-references/{sid}/")
        extra_prefixes: list[str] = []
        notes = ""
        if sid == "woodfish":
            code_dir = "packages/app/src/woodfish/"
            if (root / "design/woodfish").is_dir():
                ref_dirs.append("design/woodfish/")
            extra_prefixes = [
                "packages/app/src/woodfish",
                "assets/woodfish/",
                "content/woodfish/",
            ]
            notes = "木鱼不在 packages/scenes/src/，实现位于 packages/app/src/。"
        elif sid == "hongsheng-red-string":
            notes = "历史月老赤绳文学卡保留于研究文档，不作为本原创场景的来源卡绑定。"

        inc = {
            cat: [p for p in paths if (root / p).is_file()]
            for cat, paths in verified_manual_links.get(sid, {}).items()
        }
        inc = {k: v for k, v in inc.items() if v}

        icon_rel = f"assets/scene-icons/soft3d/{sid}.webp"
        m = normalize_manifest(
            {
                "schemaVersion": SCHEMA_VERSION,
                "id": sid,
                "order": order,
                "nameZh": binfo["title"],
                "sceneTitleZh": binfo["title"],
                "cohort": "现有仪式",
                "status": "已实现",
                "visibility": vis,
                "traditionSlug": slug,
                "roots": {
                    "codeDir": code_dir,
                    "storyboardDir": "",
                    "referenceDirs": ref_dirs,
                    "icon": icon_rel if (root / icon_rel).is_file() else "",
                    "extraOwnedPrefixes": extra_prefixes,
                },
                "links": {"include": inc, "exclude": []},
                "notes": notes,
            }
        )
        p = write_manifest(root, m)
        m["_manifestFile"] = p.relative_to(root).as_posix()
        m["_filenameId"] = sid
        created.append(m)

    collection_csv = root / "docs/research/ritual-craft-collection-2026-12-24/overall-table.csv"
    story_base = root / "docs/research/ritual-craft-storyboards-2026-12-24"
    names_map = load_storyboard_names_csv(story_base / "names.csv")

    if collection_csv.is_file():
        with collection_csv.open(encoding="utf-8-sig", newline="") as fh:
            for row in csv.DictReader(fh):
                if (row.get("是否开发") or "").strip() != "是":
                    continue
                sid = (row.get("场景 ID") or "").strip()
                if not sid or sid in built_in:
                    continue
                order += 1
                ninfo = names_map.get(sid, {})
                coll_name = ninfo.get("collection_name_zh") or (row.get("名称") or "").strip()
                scene_title = ninfo.get("zh-Hans") or coll_name
                seq_raw = (row.get("序号") or "").strip()
                seq_val: int | str = int(seq_raw) if seq_raw.isdigit() else seq_raw
                story_dir = f"docs/research/ritual-craft-storyboards-2026-12-24/{sid}/"
                ref_dir = f"{story_dir}references/"
                icon_rel = f"assets/scene-icons/soft3d/{sid}.webp"

                m = normalize_manifest(
                    {
                        "schemaVersion": SCHEMA_VERSION,
                        "id": sid,
                        "order": order,
                        "nameZh": coll_name,
                        "sceneTitleZh": scene_title,
                        "cohort": "新增搜集",
                        "status": "未开发",
                        "visibility": "未接入",
                        "traditionSlug": "",
                        "roots": {
                            "codeDir": "",
                            "storyboardDir": story_dir if (root / story_dir).is_dir() else "",
                            "referenceDirs": [ref_dir] if (root / ref_dir).is_dir() else [],
                            "icon": icon_rel if (root / icon_rel).is_file() else "",
                            "extraOwnedPrefixes": [],
                        },
                        "collection": {
                            "seq": seq_val,
                            "batch": (row.get("批次") or "").strip(),
                            "group": ninfo.get("group", ""),
                            "category": (row.get("分类") or "").strip(),
                            "region": (row.get("地区/文化") or "").strip(),
                            "difficulty": (row.get("难度") or "").strip(),
                            "collectionStatus": (row.get("Cyber Bless 状态") or "").strip(),
                            "proposedTradition": (row.get("来源建议") or "").strip(),
                            "interactionSummary": (row.get("核心触控交互") or "").strip(),
                        },
                        "links": {"include": {}, "exclude": []},
                        "notes": "",
                    }
                )
                p = write_manifest(root, m)
                m["_manifestFile"] = p.relative_to(root).as_posix()
                m["_filenameId"] = sid
                created.append(m)

    return created


def validate_system(
    root: Path,
    *,
    check_freshness: bool = True,
) -> dict[str, Any]:
    errors: list[str] = []
    warnings: list[str] = []

    manifests = load_manifests(root)
    if not manifests:
        errors.append("未找到任何仪式登记文件（docs/ritual-index/rituals/*.json）。请先运行 refresh 初始化。")
        return {"ok": False, "errors": errors, "warnings": warnings, "summary": {}}

    seen_ids: set[str] = set()
    for m in manifests:
        sid = m["id"]
        fname_id = m.get("_filenameId", sid)
        mfile = m.get("_manifestFile", f"docs/ritual-index/rituals/{fname_id}.json")
        if not SCENE_ID_RE.match(sid):
            errors.append(f"{mfile}: 非法场景 ID '{sid}'（须为小写字母、数字与连字符）")
        if sid != fname_id:
            errors.append(f"{mfile}: 文件名 '{fname_id}.json' 与内部 id '{sid}' 不一致")
        if sid in seen_ids:
            errors.append(f"{mfile}: 重复的场景 ID '{sid}'")
        seen_ids.add(sid)

        if m["cohort"] not in VALID_COHORTS:
            errors.append(f"{mfile}: 非法归属 '{m['cohort']}'，允许值：{VALID_COHORTS}")
        if m["status"] not in VALID_STATUSES:
            errors.append(f"{mfile}: 非法开发状态 '{m['status']}'，允许值：{VALID_STATUSES}")
        if m["visibility"] not in VALID_VISIBILITIES:
            errors.append(f"{mfile}: 非法 App 可见性 '{m['visibility']}'，允许值：{VALID_VISIBILITIES}")
        if not m["nameZh"]:
            errors.append(f"{mfile}: 缺少中文名 nameZh")

        for cat, paths in (m["links"].get("include") or {}).items():
            if cat not in VALID_FILE_CATEGORIES:
                errors.append(f"{mfile}: links.include 使用了未知类别 '{cat}'")
            for p in paths:
                if not (root / p).is_file():
                    errors.append(f"{mfile}: 手工关联文件不存在 '{p}'")

        for key in ("codeDir", "storyboardDir"):
            d = m["roots"].get(key) or ""
            if d and not (root / d).is_dir():
                errors.append(f"{mfile}: 登记目录 roots.{key} 不存在 '{d}'")
        for d in m["roots"].get("referenceDirs") or []:
            if d and not (root / d).is_dir():
                errors.append(f"{mfile}: 登记参考图目录不存在 '{d}'")
        icon_decl = m["roots"].get("icon") or ""
        if icon_decl and not (root / icon_decl).is_file():
            errors.append(f"{mfile}: 登记图标文件不存在 '{icon_decl}'")

    built_in = parse_built_in_scenes(root)
    registry = parse_registry_meta(root)
    scene_icon_ids = parse_scene_icon_ids(root)
    subjects_ids = parse_icon_subjects_ids(root)
    by_id = {m["id"]: m for m in manifests}

    # Check builtInScenes vs manifests
    if built_in:
        for sid, binfo in built_in.items():
            if sid not in by_id:
                errors.append(f"packages/core/src/daily-scenes.ts 中的场景 '{sid}' 尚未登记到 docs/ritual-index/rituals/")
                continue
            m = by_id[sid]
            expected_vis = "隐藏保留" if binfo["hidden"] else "可见"
            expected_slug = binfo["slug"] or registry.get(sid, {}).get("slug", "") or "product-original"
            if m["status"] != "已实现":
                errors.append(f"{sid}: 已在 builtInScenes 中，但登记状态为 '{m['status']}'（应为 '已实现'）")
            if m["visibility"] != expected_vis:
                errors.append(f"{sid}: 登记可见性 '{m['visibility']}' 与 daily-scenes.ts '{expected_vis}' 不一致")
            if m["traditionSlug"] != expected_slug:
                errors.append(f"{sid}: 登记 traditionSlug '{m['traditionSlug']}' 与代码 '{expected_slug}' 不一致")

    catalog = resolve_catalog(root, manifests)
    for r in catalog["rituals"]:
        sid = r["id"]
        if not r["files"]["icon"]:
            warnings.append(f"{sid}: 未找到图标 assets/scene-icons/soft3d/{sid}.webp")

        if r["status"] == "已实现":
            if built_in and sid not in built_in:
                errors.append(f"{sid}: 登记为 '已实现'，但不在 daily-scenes.ts builtInScenes 中")
            if not r["directories"]["codeDir"] or not (root / r["directories"]["codeDir"]).is_dir():
                errors.append(f"{sid}: 已实现仪式缺少场景代码目录")
            if not r["files"]["threeJs"]:
                errors.append(f"{sid}: 已实现仪式未关联任何 Three.js 实现文件")
            slug = r["traditionSlug"]
            if slug and slug != "product-original":
                if not r["files"]["traditionCards"]:
                    errors.append(f"{sid}: traditionSlug 为 '{slug}'，但未找到对应 content/traditions 来源卡")
            elif slug == "product-original" and r["files"]["traditionCards"]:
                errors.append(f"{sid}: product-original 仪式不应绑定活跃来源卡：{r['files']['traditionCards']}")
            missing_locs = [loc for loc in LOCALES if not r["names"].get(loc)]
            if missing_locs and (root / "packages/i18n/src/catalogs").is_dir():
                errors.append(f"{sid}: 缺少多语种标题翻译：{missing_locs}")
        else:
            # Unfinished / unintegrated ritual isolation check
            if sid in built_in:
                errors.append(f"{sid}: 状态为 '{r['status']}'，却已出现在 daily-scenes.ts builtInScenes 中")
            if sid in registry:
                errors.append(f"{sid}: 状态为 '{r['status']}'，却已出现在 packages/scenes/src/registry.ts 中")
            if sid in scene_icon_ids:
                errors.append(f"{sid}: 未接入仪式图标不得加入 SCENE_ICON_IDS")
            if sid in subjects_ids:
                errors.append(f"{sid}: 未接入仪式图标不得加入 assets/scene-icons/soft3d/subjects.json")
            if r["directories"]["storyboardDir"]:
                if not r["files"]["storyboard"]:
                    warnings.append(f"{sid}: 分镜目录存在，但缺少 storyboard.md")
                if not r["files"]["introCopy"]:
                    warnings.append(f"{sid}: 分镜目录存在，但缺少 intro.md")
                missing_locs = [loc for loc in LOCALES if not r["names"].get(loc)]
                if missing_locs:
                    warnings.append(f"{sid}: 分镜多语种名称缺少语种：{missing_locs}")

        # Verify every concrete linked file exists on disk
        for cat, paths in r["files"]["byCategory"].items():
            for p in paths:
                if "*" in p:
                    continue
                if not (root / p).exists():
                    errors.append(f"{sid}: 类别 '{cat}' 关联路径不存在 '{p}'")

    if check_freshness:
        out = index_dir(root)
        expected_texts = {
            "ritual-catalog.json": (render_catalog_json(catalog), "utf-8"),
            "ritual-index.csv": (render_csv_string(CSV_COLUMNS, catalog["records"]), "utf-8-sig"),
            "ritual-files.csv": (
                render_csv_string(["场景 ID", "归属", "类别", "路径"], catalog["fileRows"]),
                "utf-8-sig",
            ),
            "unmatched-files.csv": (
                render_csv_string(["路径", "说明"], catalog["unmatchedRows"]),
                "utf-8-sig",
            ),
            "ritual-index.md": (render_markdown(catalog), "utf-8"),
        }
        for fname, (text, enc) in expected_texts.items():
            fpath = out / fname
            if not fpath.is_file():
                errors.append(f"缺少生成索引文件 docs/ritual-index/{fname}，请运行 refresh")
            elif fpath.read_bytes() != text.encode(enc):
                errors.append(f"生成索引文件 docs/ritual-index/{fname} 已过期，请运行 refresh")

        xlsx_path = out / "ritual-index.xlsx"
        if not xlsx_path.is_file():
            errors.append("缺少生成索引文件 docs/ritual-index/ritual-index.xlsx，请运行 refresh")
        elif not xlsx_matches_expected(xlsx_path, expected_xlsx_sheets(catalog)):
            errors.append("生成索引文件 docs/ritual-index/ritual-index.xlsx 内容已过期，请运行 refresh")

    return {
        "ok": len(errors) == 0,
        "errors": errors,
        "warnings": warnings,
        "summary": catalog["summary"],
    }


def find_rituals(catalog: dict[str, Any], query: str) -> list[dict[str, Any]]:
    q = query.strip()
    q_low = q.lower()
    rituals = catalog["rituals"]

    # 1. Exact scene ID
    for r in rituals:
        if r["id"] == q_low:
            return [r]

    # 2. Exact match on nameZh, sceneTitleZh, or any localized name
    exact_name_hits = []
    for r in rituals:
        names_pool = {r["nameZh"], r["sceneTitleZh"], *r["names"].values()}
        if any(n and n.lower() == q_low for n in names_pool):
            exact_name_hits.append(r)
    if exact_name_hits:
        return exact_name_hits

    # 3. Substring match across ID and names
    sub_hits = []
    for r in rituals:
        hay = " | ".join([r["id"], r["nameZh"], r["sceneTitleZh"], *r["names"].values()]).lower()
        if q_low in hay:
            sub_hits.append(r)
    return sub_hits


def format_ritual_detail(
    root: Path,
    ritual: dict[str, Any],
    *,
    category_filter: str = "",
    files_only: bool = False,
) -> str:
    by_cat = ritual["files"]["byCategory"]
    if files_only:
        lines = []
        for cat, paths in by_cat.items():
            if category_filter and category_filter not in cat:
                continue
            for p in paths:
                lines.append(f"{cat}\t{p}")
        return "\n".join(lines)

    lines = [
        f"=== {ritual['id']} | {ritual['nameZh']} ===",
        f"登记文件: {ritual['manifestFile']}",
        f"归属: {ritual['cohort']} | 开发状态: {ritual['status']} | App 可见性: {ritual['visibility']}",
    ]
    if ritual["sceneTitleZh"] and ritual["sceneTitleZh"] != ritual["nameZh"]:
        lines.append(f"客户侧场景名 (zh-Hans): {ritual['sceneTitleZh']}")
    if ritual["traditionSlug"]:
        lines.append(f"来源卡 slug: {ritual['traditionSlug']}")
    if ritual.get("engine"):
        pool = f" | 场景池: {ritual['poolKind']}" if ritual.get("poolKind") else ""
        lines.append(f"引擎契约: {ritual['engine']}{pool}")

    coll = ritual.get("collection")
    if coll:
        meta_bits = []
        if coll.get("seq") != "":
            meta_bits.append(f"序号 {coll['seq']}")
        for label, key in [
            ("批次", "batch"),
            ("分组", "group"),
            ("分类", "category"),
            ("地区/文化", "region"),
            ("难度", "difficulty"),
        ]:
            if coll.get(key):
                meta_bits.append(f"{label}: {coll[key]}")
        if meta_bits:
            lines.append("搜集信息: " + " | ".join(meta_bits))
        if coll.get("proposedTradition"):
            lines.append(f"来源建议: {coll['proposedTradition']}")
        if coll.get("interactionSummary"):
            lines.append(f"核心触控交互: {coll['interactionSummary']}")

    if ritual["notes"]:
        lines.append(f"备注: {ritual['notes']}")

    if not category_filter:
        if ritual["names"]:
            lines.append("")
            lines.append("[多语种名称]")
            for loc in LOCALES:
                if ritual["names"].get(loc):
                    lines.append(f"  {loc:8s} {ritual['names'][loc]}")

        if ritual["narrativePreviewZh"]:
            preview = ritual["narrativePreviewZh"]
            if len(preview) > 110:
                preview = preview[:110] + "…"
            lines.append("")
            lines.append(f"[介绍文案预览] {preview}")

        dirs = ritual["directories"]
        if any([dirs["codeDir"], dirs["storyboardDir"], dirs["referenceDirs"]]):
            lines.append("")
            lines.append("[关联目录]")
            if dirs["codeDir"]:
                lines.append(f"  场景代码目录: {dirs['codeDir']}")
            if dirs["storyboardDir"]:
                lines.append(f"  分镜文档目录: {dirs['storyboardDir']}")
            for rd in dirs["referenceDirs"]:
                lines.append(f"  参考图目录:   {rd}")

    lines.append("")
    lines.append("[分散文件关联]")
    shown_any = False
    for cat in VALID_FILE_CATEGORIES:
        paths = by_cat.get(cat) or []
        if not paths:
            continue
        if category_filter and category_filter not in cat:
            continue
        shown_any = True
        lines.append(f"  {cat} ({len(paths)}):")
        for p in paths:
            status = ""
            if "*" not in p and not (root / p).exists():
                status = "  [缺失!]"
            lines.append(f"    - {p}{status}")

    shared = ritual["files"]["shared"]
    if shared and (not category_filter or "共享" in category_filter):
        shown_any = True
        lines.append(f"  共享汇总文件 ({len(shared)}):")
        for p in shared:
            lines.append(f"    - {p}")

    if not shown_any:
        lines.append("  （无匹配该类别的文件）")

    return "\n".join(lines)


def parse_link_arg(raw: str) -> tuple[str, str]:
    if ":" not in raw:
        raise ValueError(f"--link 参数格式应为 '<类别>:<仓库相对路径>'，实际收到: '{raw}'")
    cat, path = raw.split(":", 1)
    cat = cat.strip()
    path = norm_rel(path)
    if cat not in VALID_FILE_CATEGORIES:
        raise ValueError(f"未知文件类别 '{cat}'。可选类别：{', '.join(VALID_FILE_CATEGORIES)}")
    if not path:
        raise ValueError(f"--link 路径不能为空: '{raw}'")
    return cat, path


# --- CLI Subcommand Handlers ---


def cmd_show(args: argparse.Namespace, root: Path) -> int:
    manifests = load_manifests(root)
    if not manifests:
        print("未找到仪式登记目录，请先运行 refresh。", file=sys.stderr)
        return 1
    catalog = resolve_catalog(root, manifests)
    matches = find_rituals(catalog, args.query)
    if not matches:
        print(f"未找到匹配的仪式: '{args.query}'", file=sys.stderr)
        return 1
    if len(matches) > 1 and matches[0]["id"] != args.query.strip().lower():
        if args.json:
            print(json.dumps(matches, ensure_ascii=False, indent=2))
            return 0
        print(f"查询 '{args.query}' 匹配到 {len(matches)} 个仪式，请指定更精确的场景 ID：")
        for r in matches:
            print(f"  - {r['id']:30s} {r['nameZh']} ({r['cohort']} / {r['status']})")
        return 0

    ritual = matches[0]
    if args.json:
        print(json.dumps(ritual, ensure_ascii=False, indent=2))
        return 0
    print(
        format_ritual_detail(
            root,
            ritual,
            category_filter=args.category or "",
            files_only=args.files_only,
        )
    )
    return 0


def ritual_has_feature(r: dict[str, Any], feat: str) -> bool:
    f = feat.strip().lower()
    files = r["files"]
    mapping = {
        "icon": bool(files["icon"]),
        "图标": bool(files["icon"]),
        "code": bool(files["threeJs"]),
        "threejs": bool(files["threeJs"]),
        "readme": bool(files["sceneReadme"]),
        "tradition-card": bool(files["traditionCards"]),
        "来源卡": bool(files["traditionCards"]),
        "storyboard": bool(files["storyboard"]),
        "分镜": bool(files["storyboard"]),
        "references": bool(files["references"]),
        "参考图": bool(files["references"]),
        "screenshots": bool(files["storeScreenshots"]),
        "商店截图": bool(files["storeScreenshots"]),
        "research": bool(files["researchAndPlans"]),
        "widgets": bool(files["widgetCovers"]),
    }
    if f in mapping:
        return mapping[f]
    return bool(files["byCategory"].get(feat.strip()))


def cmd_list(args: argparse.Namespace, root: Path) -> int:
    manifests = load_manifests(root)
    catalog = resolve_catalog(root, manifests)
    items = catalog["rituals"]

    if args.cohort:
        items = [r for r in items if r["cohort"] == args.cohort]
    if args.status:
        items = [r for r in items if r["status"] == args.status]
    if args.visibility:
        items = [r for r in items if r["visibility"] == args.visibility]
    if args.batch:
        items = [
            r
            for r in items
            if (r.get("collection") or {}).get("batch", "").replace(" ", "")
            == args.batch.replace(" ", "")
            or (r.get("collection") or {}).get("batch") == f"批次 {args.batch}"
        ]
    if args.group:
        items = [
            r for r in items if (r.get("collection") or {}).get("group", "").upper() == args.group.upper()
        ]
    if args.slug:
        items = [r for r in items if r["traditionSlug"] == args.slug]
    if args.has:
        items = [r for r in items if ritual_has_feature(r, args.has)]
    if args.missing:
        items = [r for r in items if not ritual_has_feature(r, args.missing)]
    if args.keyword:
        kw = args.keyword.strip().lower()
        filtered = []
        for r in items:
            coll = r.get("collection") or {}
            blobs = [
                r["id"],
                r["nameZh"],
                r["sceneTitleZh"],
                r["traditionSlug"],
                r["notes"],
                *r["names"].values(),
                str(coll.get("category", "")),
                str(coll.get("region", "")),
                str(coll.get("interactionSummary", "")),
            ]
            if kw in " | ".join(blobs).lower():
                filtered.append(r)
        items = filtered

    total_matched = len(items)
    if args.limit and args.limit > 0:
        items = items[: args.limit]

    if args.json:
        print(json.dumps({"totalMatched": total_matched, "rituals": items}, ensure_ascii=False, indent=2))
        return 0

    print(
        f"共匹配 {total_matched} 个仪式（总库 {catalog['summary']['total']}："
        f"现有仪式 {catalog['summary']['existing']}，新增搜集 {catalog['summary']['newCollection']}）"
    )
    for r in items:
        extra = r["traditionSlug"] or ((r.get("collection") or {}).get("batch") or "—")
        title_note = (
            f"（{r['sceneTitleZh']}）"
            if r["sceneTitleZh"] and r["sceneTitleZh"] != r["nameZh"]
            else ""
        )
        print(
            f"  {r['id']:32s} {r['nameZh']}{title_note:<12s} | {r['cohort']} | {r['status']} | {r['visibility']} | {extra}"
        )
    return 0


def cmd_trace(args: argparse.Namespace, root: Path) -> int:
    target_raw = args.path.strip()
    target_path = Path(target_raw)
    if target_path.is_absolute():
        try:
            rel = target_path.resolve().relative_to(root.resolve()).as_posix()
        except ValueError:
            rel = norm_rel(target_raw)
    else:
        rel = norm_rel(target_raw)

    manifests = load_manifests(root)
    catalog = resolve_catalog(root, manifests)

    direct_hits = [
        row
        for row in catalog["fileRows"]
        if row["路径"].rstrip("/") == rel or row["路径"].startswith(f"{rel}/")
    ]
    unmatched_hits = [
        row for row in catalog["unmatchedRows"] if row["路径"] == rel or row["路径"].startswith(f"{rel}/")
    ]

    if args.json:
        print(
            json.dumps(
                {"query": rel, "ritualMatches": direct_hits, "unmatchedMatches": unmatched_hits},
                ensure_ascii=False,
                indent=2,
            )
        )
        return 0 if (direct_hits or unmatched_hits) else 1

    if not direct_hits and not unmatched_hits:
        print(f"路径 '{rel}' 未关联到任何仪式，也不在共享资料表 unmatched-files.csv 中。")
        return 1

    if direct_hits:
        print(f"路径 '{rel}' 关联到 {len(direct_hits)} 条仪式记录：")
        for row in direct_hits:
            print(f"  - {row['场景 ID']:30s} [{row['归属']} / {row['类别']}] -> {row['路径']}")
    if unmatched_hits:
        print(f"共享/批次文件匹配 ({len(unmatched_hits)})：")
        for row in unmatched_hits:
            print(f"  - [共享未单归属] {row['路径']} ({row['说明']})")
    return 0


def cmd_register(args: argparse.Namespace, root: Path) -> int:
    sid = args.scene_id.strip()
    if not SCENE_ID_RE.match(sid):
        print(f"错误：场景 ID '{sid}' 格式不合法（仅允许小写字母、数字和连字符）。", file=sys.stderr)
        return 1
    existing_path = rituals_dir(root) / f"{sid}.json"
    if existing_path.is_file():
        print(f"错误：仪式 '{sid}' 已存在于 {existing_path.relative_to(root).as_posix()}，请使用 update 命令。", file=sys.stderr)
        return 1

    manifests = load_manifests(root)
    next_order = max((m["order"] for m in manifests), default=0) + 1

    code_dir = args.code_dir or (f"packages/scenes/src/{sid}/" if (root / "packages/scenes/src" / sid).is_dir() else "")
    story_dir = args.storyboard_dir or (
        f"docs/research/ritual-craft-storyboards-2026-12-24/{sid}/"
        if (root / "docs/research/ritual-craft-storyboards-2026-12-24" / sid).is_dir()
        else ""
    )
    ref_dirs = list(args.reference_dir or [])
    if not ref_dirs:
        if story_dir and (root / story_dir / "references").is_dir():
            ref_dirs.append(f"{norm_rel(story_dir, keep_trailing_slash=True)}references/")
        if (root / "design/scene-references" / sid).is_dir():
            ref_dirs.append(f"design/scene-references/{sid}/")

    default_icon = f"assets/scene-icons/soft3d/{sid}.webp"
    icon = args.icon if args.icon is not None else (default_icon if (root / default_icon).is_file() else "")

    include_links: dict[str, list[str]] = defaultdict(list)
    try:
        for raw_link in args.link or []:
            cat, p = parse_link_arg(raw_link)
            include_links[cat].append(p)
    except ValueError as exc:
        print(f"错误：{exc}", file=sys.stderr)
        return 1

    collection: dict[str, Any] = {}
    if any(
        [
            args.seq is not None,
            args.batch,
            args.group,
            args.category,
            args.region,
            args.difficulty,
            args.collection_status,
            args.proposed_tradition,
            args.interaction,
        ]
    ):
        collection = {
            "seq": args.seq if args.seq is not None else "",
            "batch": args.batch or "",
            "group": args.group or "",
            "category": args.category or "",
            "region": args.region or "",
            "difficulty": args.difficulty or "",
            "collectionStatus": args.collection_status or "",
            "proposedTradition": args.proposed_tradition or "",
            "interactionSummary": args.interaction or "",
        }

    manifest = normalize_manifest(
        {
            "schemaVersion": SCHEMA_VERSION,
            "id": sid,
            "order": args.order if args.order is not None else next_order,
            "nameZh": args.name,
            "sceneTitleZh": args.scene_title or args.name,
            "cohort": args.cohort,
            "status": args.status,
            "visibility": args.visibility,
            "traditionSlug": args.tradition_slug or "",
            "roots": {
                "codeDir": code_dir,
                "storyboardDir": story_dir,
                "referenceDirs": ref_dirs,
                "icon": icon,
                "extraOwnedPrefixes": args.owned_prefix or [],
            },
            "collection": collection,
            "links": {"include": dict(include_links), "exclude": args.exclude or []},
            "notes": args.note or "",
        }
    )

    out_path = write_manifest(root, manifest)
    print(f"已登记仪式 '{sid}' -> {out_path.relative_to(root).as_posix()}")

    if args.refresh:
        all_manifests = sync_manifests_with_code(root, load_manifests(root), persist=True)
        cat = resolve_catalog(root, all_manifests)
        write_generated_indexes(root, cat)
        print(f"已同步刷新全部索引（共 {cat['summary']['total']} 个仪式）。")
    else:
        print("提示：运行 `python3 scripts/ritual-manager.py refresh` 可刷新汇总索引文件。")
    return 0


def cmd_update(args: argparse.Namespace, root: Path) -> int:
    sid = args.scene_id.strip()
    mpath = rituals_dir(root) / f"{sid}.json"
    if not mpath.is_file():
        print(f"错误：未找到仪式 '{sid}' 的登记文件 {mpath.relative_to(root).as_posix()}", file=sys.stderr)
        return 1

    m = normalize_manifest(json.loads(mpath.read_text(encoding="utf-8")))

    if args.name is not None:
        m["nameZh"] = args.name
    if args.scene_title is not None:
        m["sceneTitleZh"] = args.scene_title
    if args.cohort is not None:
        m["cohort"] = args.cohort
    if args.status is not None:
        m["status"] = args.status
    if args.visibility is not None:
        m["visibility"] = args.visibility
    if args.tradition_slug is not None:
        m["traditionSlug"] = args.tradition_slug
    if args.order is not None:
        m["order"] = args.order
    if args.code_dir is not None:
        m["roots"]["codeDir"] = args.code_dir
    if args.storyboard_dir is not None:
        m["roots"]["storyboardDir"] = args.storyboard_dir
    if args.icon is not None:
        m["roots"]["icon"] = args.icon
    for rd in args.add_reference_dir or []:
        m["roots"]["referenceDirs"].append(rd)
    if args.remove_reference_dir:
        rem = {norm_rel(d, keep_trailing_slash=True) for d in args.remove_reference_dir}
        m["roots"]["referenceDirs"] = [
            d for d in m["roots"]["referenceDirs"] if norm_rel(d, keep_trailing_slash=True) not in rem
        ]
    for pref in args.add_owned_prefix or []:
        m["roots"]["extraOwnedPrefixes"].append(pref)

    coll = dict(m.get("collection") or {})
    coll_updates = {
        "seq": args.seq,
        "batch": args.batch,
        "group": args.group,
        "category": args.category,
        "region": args.region,
        "difficulty": args.difficulty,
        "collectionStatus": args.collection_status,
        "proposedTradition": args.proposed_tradition,
        "interactionSummary": args.interaction,
    }
    if any(v is not None for v in coll_updates.values()):
        for k, v in coll_updates.items():
            if v is not None:
                coll[k] = v
        m["collection"] = coll

    inc = {k: list(v) for k, v in m["links"]["include"].items()}
    try:
        for raw_link in args.link or []:
            cat, p = parse_link_arg(raw_link)
            inc.setdefault(cat, []).append(p)
    except ValueError as exc:
        print(f"错误：{exc}", file=sys.stderr)
        return 1

    for unlink_p in args.unlink or []:
        target = norm_rel(unlink_p)
        for cat in list(inc.keys()):
            inc[cat] = [p for p in inc[cat] if p != target]
            if not inc[cat]:
                del inc[cat]
    m["links"]["include"] = inc

    exc_set = set(m["links"]["exclude"])
    for p in args.exclude or []:
        exc_set.add(norm_rel(p))
    for p in args.unexclude or []:
        exc_set.discard(norm_rel(p))
    m["links"]["exclude"] = sorted(exc_set)

    if args.note is not None:
        m["notes"] = args.note
    if args.append_note:
        m["notes"] = f"{m['notes']} {args.append_note}".strip()

    out_path = write_manifest(root, m)
    print(f"已更新仪式 '{sid}' -> {out_path.relative_to(root).as_posix()}")

    if args.refresh:
        all_manifests = sync_manifests_with_code(root, load_manifests(root), persist=True)
        cat = resolve_catalog(root, all_manifests)
        write_generated_indexes(root, cat)
        print(f"已同步刷新全部索引（共 {cat['summary']['total']} 个仪式）。")
    return 0


def cmd_refresh(args: argparse.Namespace, root: Path) -> int:
    manifests = load_manifests(root)
    if not manifests or getattr(args, "reseed", False):
        manifests = bootstrap_manifests_from_legacy_sources(root)
    elif not args.no_sync_code:
        manifests = sync_manifests_with_code(root, manifests, persist=True)

    catalog = resolve_catalog(root, manifests)
    changed = write_generated_indexes(root, catalog, force_xlsx=args.force_xlsx)
    s = catalog["summary"]
    changed_list = [k for k, v in changed.items() if v]
    changed_str = ", ".join(changed_list) if changed_list else "无文件变动（已是最新）"
    print(
        f"rows={s['total']} existing={s['existing']} new={s['newCollection']} "
        f"file_rows={s['fileAssociations']} unmatched={s['unmatchedSharedFiles']} "
        f"updated=[{changed_str}]"
    )
    return 0


def cmd_validate(args: argparse.Namespace, root: Path) -> int:
    report = validate_system(root, check_freshness=not args.skip_freshness)
    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
        return 0 if report["ok"] else 1

    s = report["summary"]
    if s:
        print(
            f"校验范围: 共 {s['total']} 个仪式（现有仪式 {s['existing']}，新增搜集 {s['newCollection']}；"
            f"已实现 {s['implemented']}，开发中 {s['inProgress']}，未开发 {s['unimplemented']}；"
            f"文件关联 {s['fileAssociations']} 条）"
        )
    if report["warnings"]:
        print(f"提示 ({len(report['warnings'])}):")
        for w in report["warnings"]:
            print(f"  [WARN] {w}")
    if report["errors"]:
        print(f"错误 ({len(report['errors'])}):", file=sys.stderr)
        for e in report["errors"]:
            print(f"  [ERR]  {e}", file=sys.stderr)
        return 1

    print("校验通过：所有仪式登记文件、代码状态、App 隔离边界、磁盘文件路径及生成索引（含 xlsx）均一致且有效。")
    return 0


def make_readonly_handler(root: Path):
    resolved_root = root.resolve()

    class RitualReadOnlyHandler(http.server.SimpleHTTPRequestHandler):
        def translate_path(self, path: str) -> str:
            parsed = urllib.parse.urlsplit(path).path
            if parsed in ("/", ""):
                parsed = "/docs/ritual-index/viewer.html"
            rel = posixpath.normpath(urllib.parse.unquote(parsed)).lstrip("/")
            candidate = (resolved_root / rel).resolve()
            if candidate != resolved_root and resolved_root not in candidate.parents:
                return str(resolved_root / "__forbidden__")
            return str(candidate)

        def end_headers(self) -> None:
            self.send_header("Cache-Control", "no-store")
            super().end_headers()

        def log_message(self, fmt: str, *args: Any) -> None:
            sys.stderr.write("[ritual-viewer] " + (fmt % args) + "\n")

    return RitualReadOnlyHandler


def cmd_serve(args: argparse.Namespace, root: Path) -> int:
    viewer_path = index_dir(root) / "viewer.html"
    catalog_path = index_dir(root) / "ritual-catalog.json"
    if not catalog_path.is_file():
        print("未找到 ritual-catalog.json，正在自动执行一次 refresh...")
        cmd_refresh(argparse.Namespace(no_sync_code=False, force_xlsx=False, reseed=False), root)
    if not viewer_path.is_file():
        print(f"未找到本地查看页 {viewer_path.relative_to(root).as_posix()}", file=sys.stderr)
        return 1

    handler = make_readonly_handler(root)
    with http.server.ThreadingHTTPServer(("127.0.0.1", args.port), handler) as httpd:
        url = f"http://127.0.0.1:{args.port}/docs/ritual-index/viewer.html"
        print(f"仪式管理本地只读视图已启动: {url}")
        print("按 Ctrl+C 停止服务。")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n已停止服务。")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="ritual-manager.py",
        description="Cyber Bless 仪式管理系统：以单个仪式为单位登记、查询、校验与刷新分散文件索引。",
    )
    parser.add_argument(
        "--root",
        type=Path,
        default=DEFAULT_ROOT,
        help="仓库根目录（默认自动定位当前仓库根目录）",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    # show / query
    p_show = sub.add_parser(
        "show",
        aliases=["query"],
        help="查询单个仪式及其全部关联文件（支持按场景 ID 或中/多语种名称查找）",
    )
    p_show.add_argument("query", help="场景 ID 或仪式名称，例如 japanese-karesansui、枯山水、crane、折一只纸鹤")
    p_show.add_argument("--category", help="仅显示包含该名称的文件类别（如 参考图、Three.js、分镜、来源卡）")
    p_show.add_argument("--files-only", action="store_true", help="仅按 <类别>\\t<路径> 输出关联文件列表")
    p_show.add_argument("--json", action="store_true", help="以 JSON 输出完整结构化记录")
    p_show.set_defaults(func=cmd_show)

    # list / search
    p_list = sub.add_parser("list", aliases=["search"], help="按条件筛选或全文检索全部仪式")
    p_list.add_argument("keyword", nargs="?", default="", help="可选关键词（检索 ID、8 语种名称、分类、地区、交互与备注）")
    p_list.add_argument("--cohort", choices=VALID_COHORTS, help="按归属筛选")
    p_list.add_argument("--status", choices=VALID_STATUSES, help="按开发状态筛选")
    p_list.add_argument("--visibility", choices=VALID_VISIBILITIES, help="按 App 可见性筛选")
    p_list.add_argument("--batch", help="按搜集批次筛选，例如 '1' 或 '批次 1'")
    p_list.add_argument("--group", help="按搜集分组筛选，例如 '1A'")
    p_list.add_argument("--slug", help="按来源卡 traditionSlug 筛选")
    p_list.add_argument("--has", help="筛选具备某类资源的仪式（如 storyboard, references, tradition-card, screenshots）")
    p_list.add_argument("--missing", help="筛选缺少某类资源的仪式（如 icon, tradition-card, readme）")
    p_list.add_argument("--limit", type=int, default=0, help="限制返回条数")
    p_list.add_argument("--json", action="store_true", help="以 JSON 输出结果")
    p_list.set_defaults(func=cmd_list)

    # trace / who-owns
    p_trace = sub.add_parser("trace", aliases=["who-owns"], help="按仓库文件路径反查所属仪式")
    p_trace.add_argument("path", help="仓库相对路径或绝对路径")
    p_trace.add_argument("--json", action="store_true", help="以 JSON 输出结果")
    p_trace.set_defaults(func=cmd_trace)

    # register
    p_reg = sub.add_parser("register", help="登记一个新仪式（创建 docs/ritual-index/rituals/<id>.json）")
    p_reg.add_argument("scene_id", help="新仪式的场景 ID（kebab-case，如 persian-carpet-knot）")
    p_reg.add_argument("--name", required=True, help="仪式中文名")
    p_reg.add_argument("--scene-title", help="面向用户的中文场景标题（默认同 --name）")
    p_reg.add_argument("--cohort", choices=VALID_COHORTS, default="新增搜集", help="归属（默认：新增搜集）")
    p_reg.add_argument("--status", choices=VALID_STATUSES, default="未开发", help="开发状态（默认：未开发）")
    p_reg.add_argument("--visibility", choices=VALID_VISIBILITIES, default="未接入", help="App 可见性（默认：未接入）")
    p_reg.add_argument("--tradition-slug", help="已确认的来源卡 slug（未确认请留空，改填 --proposed-tradition）")
    p_reg.add_argument("--order", type=int, help="可选排序序号（默认追加到末尾）")
    p_reg.add_argument("--code-dir", help="场景代码目录")
    p_reg.add_argument("--storyboard-dir", help="分镜与文案目录")
    p_reg.add_argument("--reference-dir", action="append", help="参考图目录（可多次传入）")
    p_reg.add_argument("--icon", help="图标路径（默认自动检测 assets/scene-icons/soft3d/<id>.webp）")
    p_reg.add_argument("--owned-prefix", action="append", help="额外归属该仪式的路径前缀（可多次传入）")
    p_reg.add_argument("--seq", type=int, help="搜集序号")
    p_reg.add_argument("--batch", help="搜集批次，如 '批次 5'")
    p_reg.add_argument("--group", help="并行分组，如 '5A'")
    p_reg.add_argument("--category", help="工艺/仪式分类")
    p_reg.add_argument("--region", help="地区/文化")
    p_reg.add_argument("--difficulty", help="难度")
    p_reg.add_argument("--collection-status", help="搜集对照状态")
    p_reg.add_argument("--proposed-tradition", help="来源建议")
    p_reg.add_argument("--interaction", help="核心触控交互简述")
    p_reg.add_argument("--link", action="append", help="手工关联额外文件，格式 '<类别>:<路径>'（可多次传入）")
    p_reg.add_argument("--exclude", action="append", help="排除自动匹配路径（可多次传入）")
    p_reg.add_argument("--note", help="备注")
    p_reg.add_argument("--refresh", action="store_true", help="登记后立即刷新全部索引文件")
    p_reg.set_defaults(func=cmd_register)

    # update
    p_upd = sub.add_parser("update", help="更新已有仪式的登记信息或手工文件关联")
    p_upd.add_argument("scene_id", help="要更新的场景 ID")
    p_upd.add_argument("--name", help="更新仪式中文名")
    p_upd.add_argument("--scene-title", help="更新面向用户的中文场景标题")
    p_upd.add_argument("--cohort", choices=VALID_COHORTS, help="更新归属")
    p_upd.add_argument("--status", choices=VALID_STATUSES, help="更新开发状态")
    p_upd.add_argument("--visibility", choices=VALID_VISIBILITIES, help="更新 App 可见性")
    p_upd.add_argument("--tradition-slug", help="更新来源卡 slug（传空字符串可清空）")
    p_upd.add_argument("--order", type=int, help="更新排序序号")
    p_upd.add_argument("--code-dir", help="更新场景代码目录")
    p_upd.add_argument("--storyboard-dir", help="更新分镜目录")
    p_upd.add_argument("--icon", help="更新图标路径")
    p_upd.add_argument("--add-reference-dir", action="append", help="新增参考图目录")
    p_upd.add_argument("--remove-reference-dir", action="append", help="移除参考图目录")
    p_upd.add_argument("--add-owned-prefix", action="append", help="新增额外归属路径前缀")
    p_upd.add_argument("--seq", type=int, help="更新搜集序号")
    p_upd.add_argument("--batch", help="更新批次")
    p_upd.add_argument("--group", help="更新分组")
    p_upd.add_argument("--category", help="更新分类")
    p_upd.add_argument("--region", help="更新地区/文化")
    p_upd.add_argument("--difficulty", help="更新难度")
    p_upd.add_argument("--collection-status", help="更新搜集对照状态")
    p_upd.add_argument("--proposed-tradition", help="更新来源建议")
    p_upd.add_argument("--interaction", help="更新核心触控交互简述")
    p_upd.add_argument("--link", action="append", help="新增手工文件关联，格式 '<类别>:<路径>'")
    p_upd.add_argument("--unlink", action="append", help="移除手工文件关联路径")
    p_upd.add_argument("--exclude", action="append", help="新增排除路径")
    p_upd.add_argument("--unexclude", action="append", help="取消排除路径")
    p_upd.add_argument("--note", help="覆盖备注")
    p_upd.add_argument("--append-note", help="追加备注")
    p_upd.add_argument("--refresh", action="store_true", help="更新后立即刷新全部索引文件")
    p_upd.set_defaults(func=cmd_update)

    # refresh / build
    p_ref = sub.add_parser(
        "refresh",
        aliases=["build"],
        help="根据 rituals/*.json 与仓库当前文件刷新 JSON、CSV、Markdown 和 XLSX 索引",
    )
    p_ref.add_argument("--no-sync-code", action="store_true", help="不从 daily-scenes.ts / registry.ts 同步已实现场景元数据")
    p_ref.add_argument("--force-xlsx", action="store_true", help="即使单元格数据未变化也强制重写 ritual-index.xlsx")
    p_ref.add_argument("--reseed", action="store_true", help="从代码与初始总体开发表重新初始化 242 份 rituals/*.json")
    p_ref.set_defaults(func=cmd_refresh)

    # validate / check
    p_val = sub.add_parser(
        "validate",
        aliases=["check"],
        help="校验登记文件、代码一致性、App 未接入隔离边界、文件路径存在性及生成索引是否最新",
    )
    p_val.add_argument("--skip-freshness", action="store_true", help="跳过生成文件（CSV/MD/JSON/XLSX）是否过期的比对")
    p_val.add_argument("--json", action="store_true", help="以 JSON 输出校验报告")
    p_val.set_defaults(func=cmd_validate)

    # serve
    p_srv = sub.add_parser("serve", help="启动本地只读管理视图（127.0.0.1）浏览 242 个仪式的图标、参考图与文件关联")
    p_srv.add_argument("--port", type=int, default=8765, help="本地监听端口（默认 8765）")
    p_srv.set_defaults(func=cmd_serve)

    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    root = args.root.resolve()
    return args.func(args, root)


if __name__ == "__main__":
    raise SystemExit(main())
