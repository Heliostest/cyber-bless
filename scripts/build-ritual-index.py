#!/usr/bin/env python3
"""Backward-compatible entry point that refreshes all ritual index files.

Delegates to the Ritual Management System (`scripts/ritual-manager.py refresh`),
which reads `docs/ritual-index/rituals/*.json` and current repository paths to
regenerate `ritual-catalog.json`, `ritual-index.csv`, `ritual-index.md`,
`ritual-files.csv`, `unmatched-files.csv`, and `ritual-index.xlsx`.

For querying, registering, updating, or validating rituals, use:
    python3 scripts/ritual-manager.py --help
"""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path


def _load_manager():
    manager_path = Path(__file__).resolve().with_name("ritual-manager.py")
    spec = importlib.util.spec_from_file_location("ritual_manager", manager_path)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Unable to load {manager_path}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def main() -> int:
    manager = _load_manager()
    argv = sys.argv[1:] if sys.argv[1:] else ["refresh"]
    return manager.main(argv)


if __name__ == "__main__":
    raise SystemExit(main())
