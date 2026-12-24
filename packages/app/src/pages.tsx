import { localizedTitle } from './localization';
import { translate as tr, message } from '@wbr/i18n';
import { LanguageSetting } from './language-setting';
import { InternalUpdatesPanel } from './internal-updates-panel';
import { useState } from "react";
import { collectibleSceneId, isSceneFavorite, rituals, villaCollectibleProfile, type VillaRoomId } from "@wbr/core";
import { isSceneVisibleInApp } from '@wbr/core/daily-scenes';
import { Icon } from "./art";
import { formatDate, statusText, useApp } from "./context";
import { ritualTitle } from "./home";
import { FavoriteChip } from "./scene-experience";
import { preloadSceneById } from "./scene-engines";
import { SceneCard, useOpenRitual, useOpenScene, useSceneLibrary, } from "./scene-library";
import { SceneArt, hasSceneIcon } from "./scene-icons";
import { PageHead } from "./page-heading";
import { WishRitualRack } from "./wish-ritual-rack";
import { WishDetail } from "./wishes";
import { CollectibleArt, collectibleRoute } from "./collectible-art";
import { VillaRoomDeck, villaRoomName } from "./world-villa";
export function Empty({ title, body, action, onClick, soundCue, }: {
    title: string;
    body: string;
    action?: string;
    onClick?: () => void;
    soundCue?: 'navigate';
}) {
    return (<div className="empty">
      <Icon name="leaf"/>
      <h3>{title}</h3>
      <p>{body}</p>
      {action && (<button data-audio-cue={soundCue} className="button secondary" onClick={onClick}>
          {action}
        </button>)}
    </div>);
}
export function Wishes() {
    const { state, go, arrival, uiSound } = useApp();
    const [filter, setFilter] = useState("active");
    const wishes = state.wishes.filter(w => filter === "archived"
        ? w.archived
        : !w.archived && (filter === "active" ? w.status !== "fulfilled" : w.status === "fulfilled"));
    return (<div className="wishes-page">
      <PageHead title={tr("\u6211\u7684\u5FC3\u613F")}/>
      <WishRitualRack />
      <div className="filter-row" role="group" aria-label={tr("\u5FC3\u613F\u7B5B\u9009")}>
        {[["active", tr("\u8FDB\u884C\u4E2D")], ["fulfilled", tr("\u5DF2\u5982\u613F")], ["archived", tr("\u5148\u653E\u4E0B")]].map(([id, label]) => (<button data-audio-cue={filter === id ? undefined : "select"} key={id} aria-pressed={filter === id} className={filter === id ? "selected" : ""} onClick={() => {
            if (filter === id) return;
            setFilter(id);
            uiSound?.('select');
        }}>{label}</button>))}
      </div>
      {wishes.length ? (<div className="wish-list">
          {wishes.map(w => {
                const flying = arrival?.wishId === w.id && arrival.phase === "flying";
                const isNew = arrival?.wishId === w.id && arrival.phase === "landed";
                return <button data-audio-cue="navigate" key={w.id} className={`wish-card${isNew ? " reward-landed" : ""}`} data-wish-id={w.id} data-arriving={flying ? "" : undefined} onClick={() => go({ page: "wish", id: w.id }, { sound: 'navigate' })}>
              {w.sourceSceneId && hasSceneIcon(w.sourceSceneId) && <SceneArt id={w.sourceSceneId}/>}
              <span className="wish-card-copy">
                <span className="tag soft wish-row-status">{w.archived ? tr("\u6682\u65F6\u653E\u4E0B") : tr(statusText[w.status])}</span>
                <strong>{w.title}</strong>
                <small>{message('app.wish.created', { date: formatDate(w.createdAt) })}{message('app.wish.noteCount', { n: w.notes.length })}</small>
              </span>
              <Icon name="arrow"/>
              {isNew && <span className="new-mark">{tr("\u65B0")}</span>}
            </button>;
            })}
        </div>) : (<div className="wish-empty">
          <h2>{filter === "active" ? tr("\u8FD8\u6CA1\u6709\u8BB0\u4E0B\u5FC3\u613F") : filter === "fulfilled" ? tr("\u8FD8\u6CA1\u6709\u5982\u613F\u7684\u8BB0\u5F55") : tr("\u8FD8\u6CA1\u6709\u653E\u4E0B\u7684\u5FC3\u613F")}</h2>
          <p>{filter === "active" ? tr("\u5148\u5B8C\u6210\u4E00\u573A\u5C0F\u4EEA\u5F0F\uFF0C\u518D\u7559\u4E0B\u4E00\u53E5\u8BDD\u3002") : tr("\u6BCF\u4E2A\u5FC3\u613F\uFF0C\u90FD\u6709\u81EA\u5DF1\u7684\u65F6\u95F4\u3002")}</p>
        </div>)}
      <button data-audio-cue="navigate" className="button primary full pray-button" onClick={() => go({ page: "new" }, { sound: 'navigate' })}>{tr("\u53BB\u8BB8\u613F")}</button>
      <p className="privacy-note">{tr("\u5FC3\u613F\u4EC5\u4FDD\u5B58\u5728\u8FD9\u53F0\u8BBE\u5907\u4E0A\u3002")}</p>
    </div>);
}
export function World({ roomId, focusId, onRoomChange }: {
    roomId?: VillaRoomId;
    focusId?: string;
    onRoomChange?: (id: VillaRoomId, focusId?: string) => void;
} = {}) {
    const [search, setSearch] = useState('');
    const { state, dispatch, go, arrival } = useApp();
    const { entries } = useSceneLibrary();
    const slotState = (id: string) => arrival?.collectibleId === id
        ? arrival.phase === "flying"
            ? "flying"
            : "landed"
        : null;
    const query = search.trim().toLocaleLowerCase();
    const items = [...state.collectibles].reverse().filter(item => localizedTitle(item).toLocaleLowerCase().includes(query));
    return (<>
      <PageHead eyebrow={tr("\u628A\u6BCF\u4E00\u4EFD\u5C0F\u7F8E\u597D\uFF0C\u90FD\u7559\u5728\u8FD9\u91CC")} title={tr("\u6211\u7684\u5C0F\u5929\u5730")}/>
      <VillaRoomDeck
        roomId={roomId}
        focusId={focusId}
        onRoomChange={onRoomChange}
        footer={<button type="button" className="villa-album-link" data-audio-cue="navigate"
          onClick={() => document.getElementById('villa-archive')?.scrollIntoView?.({ block: 'start' })}>
          <Icon name="search" />
          <strong>{message('app.villa.album')}</strong>
          <span className="count-pill">{message('app.collection.count', { n: state.collectibles.length })}</span>
          <Icon name="arrow" />
        </button>}
      />
      <section id="villa-archive" className="villa-archive">
      <div className="section-heading">
        <h2>{tr("\u65F6\u5149\u91CC\u7684\u5C0F\u6536\u85CF")}</h2>
      </div>
      {state.collectibles.length > 0 && <input className="villa-search" type="search" aria-label={message('app.villa.search')}
        placeholder={message('app.villa.search')} value={search} onChange={event => setSearch(event.target.value)} />}
      {items.length ? (<div className="collection-grid">
          {items.map((c) => {
                const slot = slotState(c.id);
                const room = villaCollectibleProfile(c).roomId;
                const sceneId = collectibleSceneId(c);
                const sceneEntry = sceneId ? entries.find((e) => e.id === sceneId) : undefined;
                const favorite = sceneEntry ? isSceneFavorite(state, sceneEntry.id) : false;
                return (<div key={c.id} className="collection-slot" data-arriving={slot === "flying" ? "" : undefined}>
                <button data-audio-cue="navigate" type="button" className={`collection-card${slot === "landed" ? " reward-landed" : ""}`} data-collectible-id={c.id} onClick={() => go(collectibleRoute(c, state), { sound: 'navigate' })}>
                  <CollectibleArt item={c} small lazy/>
                  <strong>{localizedTitle(c)}</strong>
                  <small>{formatDate(c.at)}</small>
                  {slot === 'landed' && <span className="new-mark">{tr("新")}</span>}
                </button>
                <button type="button" data-audio-cue="navigate" className="villa-collection-room"
                  aria-label={message('app.villa.locate', { name: localizedTitle(c), room: villaRoomName(room) })}
                  onClick={() => go({ page: 'world', id: room, focusId: c.id }, { sound: 'navigate' })}>
                  {villaRoomName(room)}<Icon name="arrow" />
                </button>
                {sceneEntry && (<button data-audio-cue={favorite ? "toggleOff" : "toggleOn"} type="button" className="collection-favorite" aria-label={tr("\u6536\u85CF{p0}", { p0: localizedTitle(sceneEntry) })} aria-pressed={favorite} onClick={() => dispatch({ type: "scene.favorite", id: sceneEntry.id, favorite: !favorite })}>
                  <span aria-hidden="true"><Icon name="heart"/></span>
                </button>)}
              </div>);
            })}
        </div>) : query ? <p className="quiet">{message('app.villa.noMatches')}</p> : (<Empty soundCue="navigate" title={tr("\u5C0F\u5929\u5730\uFF0C\u7B49\u4F60\u6162\u6162\u586B\u6EE1")} body={tr("\u5B8C\u6210\u4E00\u4E2A\u5C0F\u4EEA\u5F0F\uFF0C\u628A\u7B2C\u4E00\u4EF6\u6536\u85CF\u5E26\u56DE\u5BB6\u3002")} action={tr("\u53BB\u505A\u4E2A\u5C0F\u4EEA\u5F0F")} onClick={() => go({ page: "today" }, { sound: 'navigate' })}/>)}
      </section>
    </>);
}
export function CollectionDetail({ id }: {
    id: string;
}) {
    const { state, go } = useApp();
    const { entries } = useSceneLibrary();
    const openScene = useOpenScene();
    const item = state.collectibles.find((c) => c.id === id);
    if (!item)
        return <Empty title={tr("\u8FD9\u4EF6\u6536\u85CF\u8FD8\u6CA1\u5230\u5BB6")} body={tr("\u5148\u53BB\u5B8C\u6210\u4E00\u4E2A\u5C0F\u4EEA\u5F0F\u5427\u3002")}/>;
    const wish = state.wishes.find((w) => w.id === item.wishId);
    const sceneId = collectibleSceneId(item);
    const sceneEntry = sceneId
        ? entries.find((e) => e.id === sceneId)
        : undefined;
    // A spent vessel remembers the wish it 还愿-ed for through its note.
    const spentFor = item.spentAt
        ? state.wishes.find((w) => w.notes.some((n) => n.id === `vessel:${item.id}`))
        : undefined;
    // Historical badge links share the same complete wish record, without a second badge page.
    if (item.kind === "badge" && wish?.status === "fulfilled")
        return <WishDetail id={wish.id}/>;
    const room = villaCollectibleProfile(item).roomId;
    return (<>
      <PageHead eyebrow={tr("\u5C5E\u4E8E\u4F60\u7684\u72EC\u4E00\u4EFD\u8BB0\u5FC6")} title={localizedTitle(item)}/>
      <CollectibleArt item={item}/>
      <div className="form-card">
        <span className="tag">
          {item.kind === "badge"
            ? tr("\u8FD8\u613F\u7EAA\u5FF5") : item.kind === "scene"
            ? item.wishScene
                ? tr("\u8BB8\u613F\u5C0F\u7269") : tr("\u7948\u798F\u5C0F\u7269")
            : tr("\u4EEA\u5F0F\u6536\u85CF")}
        </span>
        <h2>{formatDate(item.at)}{tr("\uFF0C\u7559\u4F4F\u4E00\u70B9\u7F8E\u597D\u3002")}</h2>
        <p className="quiet">
          {item.kind === "badge"
            ? tr("\u66FE\u7ECF\u8BA4\u771F\u8BB8\u4E0B\u7684\u613F\u671B\uFF0C\u5982\u4ECA\u6210\u4E3A\u4E86\u751F\u6D3B\u7684\u4E00\u90E8\u5206\u3002") : item.kind === "scene"
            ? tr("\u8FD9\u679A\u5C0F\u7269\uFF0C\u6765\u81EA\u4F60\u5B8C\u6210\u7684\u300C{p0}\u300D\u4EEA\u5F0F\u3002", { p0: localizedTitle(item) }) : tr("\u8FD9\u4EF6{p0}\uFF0C\u6765\u81EA\u4F60\u4E3A\u81EA\u5DF1\u7559\u4E0B\u7684\u4E00\u6BB5\u5B89\u9759\u65F6\u5149\u3002", { p0: localizedTitle(item) })}
        </p>
        {item.kind === "scene" && item.wishScene && item.spentAt && (<p className="quiet vessel-spent-line">
            {spentFor ? tr("\u5DF2\u66FF\u300C{p0}\u300D\u8FD8\u8FC7\u613F", { p0: spentFor.title }) : tr("\u5DF2\u62FF\u53BB\u8BB8\u8FC7\u613F")}
          </p>)}
        {sceneEntry && (<div className="collection-detail-actions">
            <FavoriteChip id={sceneEntry.id} favorite={isSceneFavorite(state, sceneEntry.id)}/>
            <button data-audio-cue="navigate" className="button secondary" onPointerEnter={() => preloadSceneById(sceneEntry.id)} onPointerDown={() => preloadSceneById(sceneEntry.id)} onFocus={() => preloadSceneById(sceneEntry.id)} onClick={() => openScene(sceneEntry, { replay: true, sound: 'navigate' })}>{tr("\u56DE\u770B\u8FD9\u573A\u4EEA\u5F0F")}<Icon name="arrow"/>
            </button>
          </div>)}
        <button data-audio-cue="navigate" type="button" className="button secondary villa-detail-locate"
          onClick={() => go({ page: 'world', id: room, focusId: item.id }, { sound: 'navigate' })}>
          {message('app.villa.locate', { name: localizedTitle(item), room: villaRoomName(room) })}<Icon name="arrow"/>
        </button>
        {wish && (<button data-audio-cue="navigate" className="button secondary" onClick={() => go({ page: "wish", id: wish.id }, { sound: 'navigate' })}>{tr("\u770B\u770B\u5173\u8054\u7684\u5FC3\u613F")}<Icon name="arrow"/>
          </button>)}
      </div>
    </>);
}
export function Me() {
    const { state, dispatch, go, canHaptic, internalToolsEnabled, internalUpdates, applyInternalUpdate } = useApp();
    return (<>
      <PageHead title={tr("\u6211\u7684")}/>
      <div className="settings-card">
        {([
            ["sound", tr("\u97F3\u6548"), tr("\u7ED9\u5B89\u9759\u7684\u65F6\u523B\u4E00\u70B9\u56DE\u54CD")],
            ["haptics", tr("\u8F7B\u89E6\u53CD\u9988"), tr("\u6BCF\u4E00\u6B65\uFF0C\u90FD\u6709\u6E29\u67D4\u56DE\u5E94")],
            ["reducedMotion", tr("\u51CF\u5C11\u52A8\u6001\u6548\u679C"), tr("\u8BA9\u753B\u9762\u66F4\u5B89\u9759")],
        ] as const)
            // No 轻触反馈 where the host cannot vibrate (iOS browsers).
            .filter(([key]) => key !== "haptics" || canHaptic)
            .map(([key, title, sub]) => (<label data-audio-cue={key === "sound" && state.settings.sound ? undefined : state.settings[key] ? "toggleOff" : "toggleOn"} className="settings-row" key={key}>
              <span>
                {title}
                <small>{sub}</small>
              </span>
              <input type="checkbox" className="switch" checked={state.settings[key]} onChange={(e) => dispatch({ type: "settings", key, value: e.target.checked })}/>
            </label>))}
        <LanguageSetting />
        <button data-audio-cue="navigate" className="settings-row" onClick={() => go({ page: 'privacy' }, { sound: 'navigate' })}><span>{tr("\u9690\u79C1\u653F\u7B56")}</span><Icon name="arrow"/></button>
        <button data-audio-cue="navigate" className="settings-row" onClick={() => go({ page: 'support' }, { sound: 'navigate' })}><span>{tr("\u6280\u672F\u652F\u6301")}</span><Icon name="arrow"/></button>
        {internalToolsEnabled && <button data-audio-cue="navigate" className="settings-row" onClick={() => go({ page: "scenes" }, { sound: 'navigate' })}><span>{tr("\u573A\u666F\u76EE\u5F55")}</span><Icon name="arrow"/></button>}
      </div>
      {internalToolsEnabled&&internalUpdates&&applyInternalUpdate&&<InternalUpdatesPanel host={internalUpdates} apply={applyInternalUpdate}/>}
    </>);
}
/**
 * 仪式时光's line for a ritual walked as its scene: it left a note on its
 * wish, without an extra keepsake.
 */
export const HISTORY_SCENE_LINE = "场景体验";
export function History() {
    const { state } = useApp();
    const openRitual = useOpenRitual();
    const openScene = useOpenScene();
    const records = state.sceneRecords.filter(isSceneVisibleInApp);
    return (<>
      <PageHead eyebrow={tr("\u4F60\u7559\u7ED9\u81EA\u5DF1\u7684\u6BCF\u4E00\u5206\u949F")} title={tr("\u4EEA\u5F0F\u65F6\u5149")}/>
      <div className="scene-catalog">
        {records.map((record) => (<SceneCard soundCue="navigate" key={record.id} id={record.id} title={`${localizedTitle(record)}${record.favorite ? tr(" \u00B7 \u5DF2\u6536\u85CF") : ""}`} onClick={() => openScene(record, { sound: 'navigate' })}>
            <small>{message('app.history.progress', { n: record.progress })}</small>
          </SceneCard>))}
      </div>
      {state.sessions.length ? (<ol className="timeline">
          {[...state.sessions].reverse().map((s) => {
                const collected = state.collectibles.some(c => c.id === `ritual:${s.id}`);
                const wish = state.wishes.find((w) => w.id === s.wishId);
                return (<li key={s.id}>
                <small>{formatDate(s.completedAt!)}</small>
                {/* The title the ritual has everywhere else, not the core
                            name, which a 3D scene in the list above may share. */}
                <h3>{tr(ritualTitle[s.ritual])}</h3>
                <p>
                  {collected
                        ? tr("\u6536\u85CF\u4E86{p0}", { p0: tr(rituals[s.ritual].object) }) : wish
                        ? tr("{p0} \u00B7 \u4E3A\u300C{p1}\u300D\u8BB0\u4E86\u4E00\u7B14", { p0: tr(HISTORY_SCENE_LINE), p1: wish.title }) : tr(HISTORY_SCENE_LINE)}
                </p>
                {isSceneVisibleInApp({ id: s.ritual }) && <button data-audio-cue="navigate" className="text-button" onPointerEnter={() => preloadSceneById(s.ritual)} onPointerDown={() => preloadSceneById(s.ritual)} onFocus={() => preloadSceneById(s.ritual)} onClick={() => openRitual(s.ritual, undefined, { sound: 'navigate' })}>{tr("\u518D\u6B21\u4F53\u9A8C")}</button>}
              </li>);
            })}
        </ol>) : records.length ? null : (<Empty title={state.sceneRecords.length ? tr("\u6682\u65E0\u53EF\u56DE\u770B\u7684\u573A\u666F") : tr("\u6545\u4E8B\u624D\u521A\u521A\u5F00\u59CB")} body={tr("\u5B8C\u6210\u7684\u5C0F\u4EEA\u5F0F\uFF0C\u4F1A\u4E00\u4E00\u8BB0\u5728\u8FD9\u91CC\u3002")}/>)}
    </>);
}
