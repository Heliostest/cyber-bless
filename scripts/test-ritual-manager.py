#!/usr/bin/env python3
"""Unit and integration tests for the Cyber Bless Ritual Management System."""

from __future__ import annotations

import csv
import importlib.util
import io
import json
import subprocess
import sys
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path

import openpyxl

REPO_ROOT = Path(__file__).resolve().parents[1]
MANAGER_PATH = Path(__file__).resolve().with_name("ritual-manager.py")


def load_manager_module():
    spec = importlib.util.spec_from_file_location("ritual_manager", MANAGER_PATH)
    assert spec is not None and spec.loader is not None
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


rm = load_manager_module()


def run_cli(argv: list[str]) -> tuple[int, str, str]:
    out_buf = io.StringIO()
    err_buf = io.StringIO()
    with redirect_stdout(out_buf), redirect_stderr(err_buf):
        code = rm.main(argv)
    return code, out_buf.getvalue(), err_buf.getvalue()


class RealWorkspaceRitualTests(unittest.TestCase):
    def test_validate_passes_with_242_rituals(self) -> None:
        report = rm.validate_system(REPO_ROOT, check_freshness=True)
        self.assertTrue(report["ok"], f"Validation errors: {report['errors']}")
        s = report["summary"]
        self.assertEqual(s["total"], 242)
        self.assertEqual(s["existing"], 158)
        self.assertEqual(s["newCollection"], 84)
        self.assertEqual(s["implemented"], 158)
        self.assertEqual(s["unimplemented"], 84)

    def test_query_japanese_karesansui(self) -> None:
        code, out, err = run_cli(["--root", str(REPO_ROOT), "show", "japanese-karesansui", "--json"])
        self.assertEqual(code, 0, err)
        data = json.loads(out)
        self.assertEqual(data["id"], "japanese-karesansui")
        self.assertEqual(data["nameZh"], "枯山水")
        self.assertEqual(data["sceneTitleZh"], "白砂耙纹")
        self.assertEqual(data["cohort"], "新增搜集")
        self.assertEqual(data["status"], "未开发")
        self.assertEqual(data["visibility"], "未接入")
        self.assertEqual(data["files"]["icon"], "assets/scene-icons/soft3d/japanese-karesansui.webp")
        self.assertIn(
            "docs/research/ritual-craft-storyboards-2026-12-24/japanese-karesansui/storyboard.md",
            data["files"]["storyboard"],
        )
        self.assertIn(
            "docs/research/ritual-craft-storyboards-2026-12-24/japanese-karesansui/intro.md",
            data["files"]["introCopy"],
        )
        self.assertEqual(len(data["files"]["references"]), 5)
        self.assertEqual(data["names"]["en"], "Raking White Gravel")
        self.assertEqual(data["names"]["ja"], "白砂に砂紋を引く")

        # Also queryable by Chinese name
        code2, out2, _ = run_cli(["--root", str(REPO_ROOT), "query", "枯山水", "--json"])
        self.assertEqual(code2, 0)
        self.assertEqual(json.loads(out2)["id"], "japanese-karesansui")

    def test_query_crane(self) -> None:
        code, out, err = run_cli(["--root", str(REPO_ROOT), "show", "crane", "--json"])
        self.assertEqual(code, 0, err)
        data = json.loads(out)
        self.assertEqual(data["id"], "crane")
        self.assertEqual(data["nameZh"], "折一只纸鹤")
        self.assertEqual(data["cohort"], "现有仪式")
        self.assertEqual(data["status"], "已实现")
        self.assertEqual(data["visibility"], "可见")
        self.assertEqual(data["traditionSlug"], "origami-crane-senbazuru")
        self.assertEqual(data["directories"]["codeDir"], "packages/scenes/src/crane/")
        self.assertIn("packages/scenes/src/crane/scene.ts", data["files"]["threeJs"])
        self.assertIn("packages/scenes/src/crane/README.md", data["files"]["sceneReadme"])
        self.assertIn("content/traditions/origami-crane-senbazuru.md", data["files"]["traditionCards"])
        self.assertIn("design/scene-references/crane/folded-cranes.jpg", data["files"]["references"])
        self.assertIn("scripts/gen-orizuru-cp.py", data["files"]["scripts"])
        self.assertEqual(data["names"]["en"], "Fold a Paper Crane")

    def test_product_original_has_no_active_tradition_card(self) -> None:
        code, out, _ = run_cli(["--root", str(REPO_ROOT), "show", "hongsheng-red-string", "--json"])
        self.assertEqual(code, 0)
        data = json.loads(out)
        self.assertEqual(data["traditionSlug"], "product-original")
        self.assertEqual(data["files"]["traditionCards"], [])
        self.assertIn("content/traditions/hongsheng-red-string.md", data["files"]["researchAndPlans"])

    def test_trace_reverse_lookup(self) -> None:
        code, out, _ = run_cli(
            ["--root", str(REPO_ROOT), "trace", "packages/scenes/src/crane/scene.ts", "--json"]
        )
        self.assertEqual(code, 0)
        payload = json.loads(out)
        self.assertEqual(len(payload["ritualMatches"]), 1)
        self.assertEqual(payload["ritualMatches"][0]["场景 ID"], "crane")
        self.assertEqual(payload["ritualMatches"][0]["类别"], "Three.js 实现")

    def test_backward_compatible_build_script(self) -> None:
        proc = subprocess.run(
            [sys.executable, str(REPO_ROOT / "scripts/build-ritual-index.py")],
            cwd=REPO_ROOT,
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn("rows=242 existing=158 new=84", proc.stdout)


class SandboxLifecycleTests(unittest.TestCase):
    def _setup_sandbox(self, tmp: Path) -> None:
        (tmp / "packages/core/src/scene-narratives").mkdir(parents=True)
        (tmp / "packages/scenes/src/alpha-bell").mkdir(parents=True)
        (tmp / "packages/app/src").mkdir(parents=True)
        (tmp / "assets/scene-icons/soft3d").mkdir(parents=True)
        (tmp / "content/traditions").mkdir(parents=True)
        for loc in rm.LOCALES:
            loc_dir = tmp / "packages/i18n/src/catalogs" / loc
            loc_dir.mkdir(parents=True)
            (loc_dir / "scenes.json").write_text(
                json.dumps({"scene.alpha-bell.title.11111111": f"Alpha Bell ({loc})"}),
                encoding="utf-8",
            )
            (loc_dir / "narratives.json").write_text(
                json.dumps({"scene.alpha-bell.narrative.22222222": f"Narrative ({loc})"}),
                encoding="utf-8",
            )

        (tmp / "packages/core/src/daily-scenes.ts").write_text(
            'export const APP_HIDDEN_SCENE_IDS = [] as const;\n'
            'export const BLESSING_SCENE_IDS = ["alpha-bell"] as const;\n'
            'export const WISH_SCENE_IDS = [] as const;\n'
            'export const builtInScenes: BuiltInSceneEntry[] = [\n'
            '  { id: "alpha-bell", title: "轻敲铜铃", engine: "alpha-bell@1", revision: "bundled", manifestUrl: "", traditionSlug: "alpha-bell" },\n'
            '];\n',
            encoding="utf-8",
        )
        (tmp / "packages/scenes/src/registry.ts").write_text(
            'export const sceneRegistry: SceneMeta[] = [\n'
            '  { id: "alpha-bell", title: "轻敲铜铃", traditionSlug: "alpha-bell" },\n'
            '];\n',
            encoding="utf-8",
        )
        (tmp / "packages/core/src/scene-narratives/index.ts").write_text(
            'export const sceneNarratives = {\n  "alpha-bell": "铜铃轻响。",\n};\n',
            encoding="utf-8",
        )
        (tmp / "packages/app/src/scene-icon-assets.ts").write_text(
            'export const SCENE_ICON_IDS = ["alpha-bell"] as const;\n',
            encoding="utf-8",
        )
        (tmp / "packages/scenes/src/alpha-bell/scene.ts").write_text("export {};\n", encoding="utf-8")
        (tmp / "packages/scenes/src/alpha-bell/README.md").write_text("# Alpha Bell\n", encoding="utf-8")
        (tmp / "content/traditions/alpha-bell.md").write_text("# Alpha Bell Card\n", encoding="utf-8")
        (tmp / "assets/scene-icons/soft3d/alpha-bell.webp").write_bytes(b"RIFFxxxxWEBP")

    def test_register_update_refresh_xlsx_and_promotion(self) -> None:
        with tempfile.TemporaryDirectory() as td:
            tmp = Path(td)
            self._setup_sandbox(tmp)

            # 1. Initial refresh auto-registers alpha-bell from builtInScenes
            code, _, err = run_cli(["--root", str(tmp), "refresh"])
            self.assertEqual(code, 0, err)

            # 2. Register a new planned ritual (beta-sand) with storyboard + custom linked doc
            sb_dir = tmp / "docs/research/storyboards-2027/beta-sand"
            (sb_dir / "references").mkdir(parents=True)
            (sb_dir / "storyboard.md").write_text("# Beta Sand Storyboard\n", encoding="utf-8")
            (sb_dir / "intro.md").write_text("细沙铺陈的安静体验。\n", encoding="utf-8")
            (sb_dir / "names.md").write_text(
                "| 语言代码 | 场景名 |\n|---|---|\n"
                + "\n".join(f"| `{loc}` | Beta Sand {loc} |" for loc in rm.LOCALES)
                + "\n",
                encoding="utf-8",
            )
            (sb_dir / "references/01.jpg").write_bytes(b"JPGDATA")
            (tmp / "assets/scene-icons/soft3d/beta-sand.webp").write_bytes(b"RIFFxxxxWEBP")
            (tmp / "docs/custom-notes.md").write_text("# Custom Note\n", encoding="utf-8")

            code, _, err = run_cli(
                [
                    "--root",
                    str(tmp),
                    "register",
                    "beta-sand",
                    "--name",
                    "细沙试作",
                    "--scene-title",
                    "静盘推沙",
                    "--storyboard-dir",
                    "docs/research/storyboards-2027/beta-sand/",
                    "--batch",
                    "批次 5",
                    "--group",
                    "5A",
                    "--link",
                    "研究与计划文档:docs/custom-notes.md",
                    "--refresh",
                ]
            )
            self.assertEqual(code, 0, err)

            # Validate passes & xlsx contains both alpha-bell and beta-sand
            code, _, err = run_cli(["--root", str(tmp), "validate"])
            self.assertEqual(code, 0, err)

            wb = openpyxl.load_workbook(tmp / "docs/ritual-index/ritual-index.xlsx", read_only=True)
            ws = wb["按仪式"]
            ids_in_xlsx = [row[0] for row in list(ws.iter_rows(values_only=True))[1:]]
            wb.close()
            self.assertEqual(ids_in_xlsx, ["alpha-bell", "beta-sand"])

            # 3. Update beta-sand status to 开发中 and verify csv + xlsx stay synced
            code, _, err = run_cli(
                ["--root", str(tmp), "update", "beta-sand", "--status", "开发中", "--note", "原型验证中", "--refresh"]
            )
            self.assertEqual(code, 0, err)
            with (tmp / "docs/ritual-index/ritual-index.csv").open(encoding="utf-8-sig") as fh:
                by_id = {r["场景 ID"]: r for r in csv.DictReader(fh)}
            self.assertEqual(by_id["beta-sand"]["开发状态"], "开发中")
            self.assertIn("docs/custom-notes.md", by_id["beta-sand"]["研究与计划文档"])

            # 4. Guardrail test: accidentally adding unfinished beta-sand to SCENE_ICON_IDS fails validate
            (tmp / "packages/app/src/scene-icon-assets.ts").write_text(
                'export const SCENE_ICON_IDS = ["alpha-bell", "beta-sand"] as const;\n',
                encoding="utf-8",
            )
            report_bad = rm.validate_system(tmp, check_freshness=False)
            self.assertFalse(report_bad["ok"])
            self.assertTrue(any("SCENE_ICON_IDS" in e for e in report_bad["errors"]))

            # Restore clean SCENE_ICON_IDS, then promote beta-sand to implemented in builtInScenes
            (tmp / "packages/scenes/src/beta-sand").mkdir(parents=True)
            (tmp / "packages/scenes/src/beta-sand/scene.ts").write_text("export {};\n", encoding="utf-8")
            (tmp / "packages/core/src/daily-scenes.ts").write_text(
                'export const APP_HIDDEN_SCENE_IDS = [] as const;\n'
                'export const BLESSING_SCENE_IDS = ["alpha-bell", "beta-sand"] as const;\n'
                'export const WISH_SCENE_IDS = [] as const;\n'
                'export const builtInScenes: BuiltInSceneEntry[] = [\n'
                '  { id: "alpha-bell", title: "轻敲铜铃", engine: "alpha-bell@1", revision: "bundled", manifestUrl: "", traditionSlug: "alpha-bell" },\n'
                '  { id: "beta-sand", title: "静盘推沙", engine: "beta-sand@1", revision: "bundled", manifestUrl: "" },\n'
                '];\n',
                encoding="utf-8",
            )
            for loc in rm.LOCALES:
                sp = tmp / "packages/i18n/src/catalogs" / loc / "scenes.json"
                d = json.loads(sp.read_text(encoding="utf-8"))
                d["scene.beta-sand.title.33333333"] = f"Beta Sand ({loc})"
                sp.write_text(json.dumps(d), encoding="utf-8")

            # Refresh promotes beta-sand cleanly while keeping storyboard & manual links!
            code, _, err = run_cli(["--root", str(tmp), "refresh"])
            self.assertEqual(code, 0, err)
            code, out_beta, err = run_cli(["--root", str(tmp), "show", "beta-sand", "--json"])
            self.assertEqual(code, 0, err)
            beta_data = json.loads(out_beta)
            self.assertEqual(beta_data["status"], "已实现")
            self.assertEqual(beta_data["visibility"], "可见")
            self.assertEqual(beta_data["traditionSlug"], "product-original")
            self.assertIn("packages/scenes/src/beta-sand/scene.ts", beta_data["files"]["threeJs"])
            self.assertIn(
                "docs/research/storyboards-2027/beta-sand/storyboard.md",
                beta_data["files"]["storyboard"],
            )
            self.assertIn("docs/custom-notes.md", beta_data["files"]["researchAndPlans"])

            report_promoted = rm.validate_system(tmp, check_freshness=True)
            self.assertTrue(report_promoted["ok"], f"Errors after promotion: {report_promoted['errors']}")


if __name__ == "__main__":
    unittest.main()
