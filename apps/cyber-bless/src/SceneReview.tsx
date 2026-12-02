import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { BlessingApp } from '@wbr/app';
import { createState } from '@wbr/core';
import { builtInScenes } from '@wbr/core/daily-scenes';
import { browserHost } from '@wbr/runtime';
import './scene-review.css';
import {
  formatNumber,
  getFormatLocale,
  getLocalePreference,
  message,
  translate as tr,
  translateScene,
} from '@wbr/i18n';
import { getSceneVisualFeatures, type SceneVisualFeature } from '@wbr/scene-runtime/scene-visual-features';
import { useDeveloperLocale } from './locale';
import AudioDebugConsole from './AudioDebugConsole';
import {
  SCENE_VISUAL_FEATURE_LIST,
  SceneVisualFeatures,
  SceneVisualLegend,
  sceneVisualFeatureIcon,
  sceneVisualFeatureLabel,
  sceneVisualLabels,
  sceneVisualOptionSuffix,
} from '@wbr/app/scene-visual-features';

function indexFromURL() {
  const id = new URLSearchParams(window.location.search).get('scene');
  return Math.max(0, builtInScenes.findIndex(entry => entry.id === id));
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="8.5" cy="8.5" r="5.5" />
      <path d="M13 13l4 4" />
    </svg>
  );
}

export default function SceneReview() {
  const locale = useDeveloperLocale();
  const [index, setIndex] = useState(indexFromURL);
  const [attempt, setAttempt] = useState(0);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedFeatures, setSelectedFeatures] = useState<SceneVisualFeature[]>([]);
  const [highlightedPos, setHighlightedPos] = useState(0);

  const pickerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const listboxId = useId();

  const entry = builtInScenes[index];

  // Every selection mounts the actual App against a fresh in-memory save.
  const host = useMemo(() => {
    const initial = createState();
    initial.settings.locale = getLocalePreference();
    let raw = JSON.stringify(initial);
    return {
      initialLocalePreference: initial.settings.locale,
      read: async () => raw,
      write: async (next: string) => { raw = next; },
      haptic: browserHost().haptic,
    };
  }, [index, attempt]);

  useEffect(() => {
    const onPopState = () => {
      setIndex(indexFromURL());
      setAttempt(n => n + 1);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const searchLocale = getFormatLocale();
  const indexedScenes = useMemo(() => {
    const normalize = (value: string) =>
      value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase(searchLocale);
    return builtInScenes.map((scene, sceneIndex) => {
      const featureList = getSceneVisualFeatures(scene.id);
      const featureSet = new Set<SceneVisualFeature>(featureList);
      const numPadded = formatNumber(sceneIndex + 1, { minimumIntegerDigits: 2 });
      const localized = translateScene(scene.title);
      const haystack = normalize(
        [
          numPadded,
          String(sceneIndex + 1),
          localized,
          scene.title,
          scene.id,
          ...sceneVisualLabels(scene.id),
        ].join(' '),
      );
      return {
        scene,
        sceneIndex,
        numPadded,
        localized,
        suffix: sceneVisualOptionSuffix(scene.id),
        featureSet,
        haystack,
      };
    });
  }, [locale, searchLocale]);

  const queryTokens = useMemo(() => {
    const normalize = (value: string) =>
      value.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase(searchLocale);
    const trimmed = normalize(query.trim());
    return trimmed ? trimmed.split(/\s+/).filter(Boolean) : [];
  }, [query, searchLocale]);

  const textMatches = useMemo(() => {
    if (!queryTokens.length) return indexedScenes;
    return indexedScenes.filter(item =>
      queryTokens.every(token => item.haystack.includes(token)),
    );
  }, [indexedScenes, queryTokens]);

  const filtered = useMemo(() => {
    if (!selectedFeatures.length) return textMatches;
    return textMatches.filter(item =>
      selectedFeatures.every(feature => item.featureSet.has(feature)),
    );
  }, [textMatches, selectedFeatures]);

  // Live facet counts: how many scenes match the current search + other checked features if this feature is included.
  const featureCounts = useMemo(() => {
    const counts = {} as Record<SceneVisualFeature, number>;
    for (const feature of SCENE_VISUAL_FEATURE_LIST) {
      counts[feature] = filtered.reduce(
        (acc, item) => acc + (item.featureSet.has(feature) ? 1 : 0),
        0,
      );
    }
    return counts;
  }, [filtered]);

  const hasFilter = queryTokens.length > 0 || selectedFeatures.length > 0;

  function select(next: number) {
    if (next < 0 || next >= builtInScenes.length) return;
    const url = new URL(window.location.href);
    url.searchParams.set('scene', builtInScenes[next].id);
    window.history.pushState(null, '', url);
    setIndex(next);
    setAttempt(n => n + 1);
  }

  function chooseFromDropdown(sceneIndex: number) {
    setOpen(false);
    select(sceneIndex);
    triggerRef.current?.focus();
  }

  function toggleFeature(feature: SceneVisualFeature) {
    setSelectedFeatures(prev =>
      prev.includes(feature) ? prev.filter(item => item !== feature) : [...prev, feature],
    );
    setHighlightedPos(0);
  }

  function clearFilters() {
    setQuery('');
    setSelectedFeatures([]);
    const currentPos = indexedScenes.findIndex(item => item.sceneIndex === index);
    setHighlightedPos(Math.max(0, currentPos));
    searchInputRef.current?.focus();
  }

  // Sync highlighted option & focus search input when opening the dropdown.
  useEffect(() => {
    if (!open) return;
    const currentPos = filtered.findIndex(item => item.sceneIndex === index);
    setHighlightedPos(currentPos >= 0 ? currentPos : 0);
    const frame = requestAnimationFrame(() => {
      searchInputRef.current?.focus();
      const selectedEl = listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]');
      selectedEl?.scrollIntoView({ block: 'nearest' });
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);

  // Keep highlightedPos within bounds when filter results change.
  useEffect(() => {
    setHighlightedPos(prev => {
      if (!filtered.length) return 0;
      const currentPos = filtered.findIndex(item => item.sceneIndex === index);
      if (prev >= filtered.length) return currentPos >= 0 ? currentPos : 0;
      return prev;
    });
  }, [filtered, index]);

  // Dismiss dropdown on outside pointerdown or Escape.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  function moveHighlight(delta: number) {
    if (!filtered.length) return;
    const next = (highlightedPos + delta + filtered.length) % filtered.length;
    setHighlightedPos(next);
    requestAnimationFrame(() => {
      const optionEl = listRef.current?.querySelectorAll<HTMLElement>('[role="option"]')[next];
      optionEl?.scrollIntoView({ block: 'nearest' });
    });
  }

  const prevTarget = useMemo(() => {
    for (let i = filtered.length - 1; i >= 0; i--) {
      if (filtered[i].sceneIndex < index) return filtered[i].sceneIndex;
    }
    return -1;
  }, [filtered, index]);

  const nextTarget = useMemo(() => {
    for (let i = 0; i < filtered.length; i++) {
      if (filtered[i].sceneIndex > index) return filtered[i].sceneIndex;
    }
    return -1;
  }, [filtered, index]);

  const firstTarget = filtered.length > 0 ? filtered[0].sceneIndex : -1;
  const lastTarget = filtered.length > 0 ? filtered[filtered.length - 1].sceneIndex : -1;
  const currentItem = indexedScenes[index];

  return (
    <div className="scene-review">
      <header className="scene-review-header">
        <div className="scene-review-heading">
          <strong>{tr('Three.js 场景手动检查')}</strong>
          <span role="status">
            {formatNumber(index + 1)} / {formatNumber(builtInScenes.length)} · {currentItem.localized}
          </span>
          <a href="/">{tr('回到 App')}</a>
        </div>
        <nav className="scene-review-controls" aria-label={tr('场景遍历')}>
          <button
            type="button"
            disabled={firstTarget < 0 || index === firstTarget}
            onClick={() => select(firstTarget)}
          >
            {tr('第一个')}
          </button>
          <button
            type="button"
            disabled={prevTarget < 0}
            onClick={() => select(prevTarget)}
          >
            {tr('上一个')}
          </button>

          <div className="scene-review-picker" ref={pickerRef}>
            <button
              ref={triggerRef}
              type="button"
              className="scene-review-picker-trigger"
              aria-label={tr('跳转场景')}
              aria-haspopup="listbox"
              aria-expanded={open}
              aria-controls={open ? panelId : undefined}
              onClick={() => setOpen(prev => !prev)}
            >
              <span className="scene-review-picker-label">
                {currentItem.numPadded} · {currentItem.localized} · {currentItem.suffix}
              </span>
              {hasFilter && (
                <span className="scene-review-filter-badge">
                  {formatNumber(filtered.length)}/{formatNumber(builtInScenes.length)}
                </span>
              )}
              <span className="scene-review-picker-caret" aria-hidden="true">
                {open ? '▴' : '▾'}
              </span>
            </button>

            {open && (
              <div
                id={panelId}
                className="scene-review-dropdown"
                onKeyDown={event => {
                  if (event.key === 'ArrowDown') {
                    event.preventDefault();
                    moveHighlight(1);
                  } else if (event.key === 'ArrowUp') {
                    event.preventDefault();
                    moveHighlight(-1);
                  }
                }}
              >
                <div className="scene-review-dropdown-top">
                  <div className="scene-review-search-row">
                    <label className="scene-review-search-box">
                      <SearchIcon />
                      <input
                        ref={searchInputRef}
                        type="search"
                        value={query}
                        aria-label={tr('搜索场景')}
                        placeholder={tr('搜索场景名')}
                        onChange={event => {
                          setQuery(event.target.value);
                          setHighlightedPos(0);
                        }}
                        onKeyDown={event => {
                          if (event.key === 'Enter' && filtered[highlightedPos]) {
                            event.preventDefault();
                            chooseFromDropdown(filtered[highlightedPos].sceneIndex);
                          }
                        }}
                      />
                    </label>
                    <span className="scene-review-match-count" aria-live="polite">
                      {formatNumber(filtered.length)} / {formatNumber(builtInScenes.length)}
                    </span>
                    {hasFilter && (
                      <button
                        type="button"
                        className="scene-review-clear-btn"
                        onClick={clearFilters}
                      >
                        {tr('清空搜索')}
                      </button>
                    )}
                  </div>

                  <div
                    className="scene-review-feature-filters"
                    role="group"
                    aria-label={message('app.sceneVisual.title')}
                  >
                    <span className="scene-review-feature-heading">
                      {message('app.sceneVisual.title')}
                    </span>
                    <div className="scene-review-feature-grid">
                      {SCENE_VISUAL_FEATURE_LIST.map(feature => {
                        const checked = selectedFeatures.includes(feature);
                        const count = featureCounts[feature];
                        return (
                          <label
                            key={feature}
                            className="scene-review-feature-chip"
                            data-visual-feature={feature}
                            data-checked={checked ? 'true' : undefined}
                            data-zero={!checked && count === 0 ? 'true' : undefined}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleFeature(feature)}
                            />
                            <span aria-hidden="true">{sceneVisualFeatureIcon(feature)}</span>
                            <span>{sceneVisualFeatureLabel(feature)}</span>
                            <small>({formatNumber(count)})</small>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div
                  ref={listRef}
                  id={listboxId}
                  role="listbox"
                  aria-label={tr('跳转场景')}
                  className="scene-review-options"
                >
                  {filtered.length > 0 ? (
                    filtered.map((item, pos) => {
                      const selected = item.sceneIndex === index;
                      const highlighted = pos === highlightedPos;
                      return (
                        <button
                          key={item.scene.id}
                          type="button"
                          role="option"
                          aria-selected={selected}
                          data-highlighted={highlighted ? 'true' : undefined}
                          className="scene-review-option"
                          onPointerEnter={() => setHighlightedPos(pos)}
                          onClick={() => chooseFromDropdown(item.sceneIndex)}
                        >
                          <span className="scene-review-option-main">
                            <span className="scene-review-option-num">{item.numPadded}</span>
                            <strong className="scene-review-option-title">{item.localized}</strong>
                            <code className="scene-review-option-id">{item.scene.id}</code>
                          </span>
                          <span className="scene-review-option-tags">{item.suffix}</span>
                        </button>
                      );
                    })
                  ) : (
                    <div className="scene-review-empty" role="status">
                      <strong>{tr('没有找到相符的场景')}</strong>
                      <span>{tr('换个字词试试，或清空搜索，看看全部场景。')}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={nextTarget < 0}
            onClick={() => select(nextTarget)}
          >
            {tr('下一个')}
          </button>
          <button
            type="button"
            disabled={lastTarget < 0 || index === lastTarget}
            onClick={() => select(lastTarget)}
          >
            {tr('最后一个')}
          </button>
          <button type="button" onClick={() => setAttempt(n => n + 1)}>
            {tr('重新开始')}
          </button>
        </nav>
        <p>
          <code>{entry.id}</code>
          <span>{tr('每次切换从头体验 · 独立测试记录')}</span>
        </p>
        <div className="scene-review-features">
          <SceneVisualFeatures id={entry.id} />
          <SceneVisualLegend />
        </div>
      </header>
      <BlessingApp
        key={`${entry.id}:${attempt}`}
        host={host}
        debugOverlay={<AudioDebugConsole />}
        initialRoute={{ page: 'scene', id: entry.id, entry, replay: true }}
      />
    </div>
  );
}
