import { useState, type CSSProperties } from 'react';
import {
  VILLA_FLOORS, VILLA_SLOTS, villaCollectibleProfile, villaSlotFits,
  type Collectible, type VillaRoomId, type VillaSlot,
} from '@wbr/core';
import { message, translate as tr } from '@wbr/i18n';
import { assetUrl } from './assets';
import { Icon } from './art';
import { CollectibleArt, collectibleRoute } from './collectible-art';
import { formatDate, useApp } from './context';
import { localizedTitle } from './localization';
import { PageHead } from './page-heading';
import { VILLA_BAYS_ART, VILLA_ICON_ANCHORS, VILLA_ROOM_ART, VILLA_STOREYS_ART } from './villa-art';

const roomNames: Record<VillaRoomId, () => string> = {
  foyer: () => message('app.villa.room.foyer'),
  gallery: () => message('app.villa.room.gallery'),
  tea: () => message('app.villa.room.tea'),
  collection: () => message('app.villa.room.collection'),
  water: () => message('app.villa.room.water'),
  light: () => message('app.villa.room.light'),
  season: () => message('app.villa.room.season'),
  ceremony: () => message('app.villa.room.ceremony'),
  prayer: () => message('app.villa.room.prayer'),
  library: () => message('app.villa.room.library'),
  wishes: () => message('app.villa.room.wishes'),
  garden: () => message('app.villa.room.garden'),
};
export const villaRoomName = (id: VillaRoomId) => roomNames[id]();
const picture = (id: VillaRoomId | 'house') => assetUrl(`world-villa/${id}.webp`);

function slotName(id: string) {
  switch (id) {
    case 'case': return message('app.villa.slot.case');
    case 'left-niche': return message('app.villa.slot.leftNiche');
    case 'right-niche': return message('app.villa.slot.rightNiche');
    case 'table-left': return message('app.villa.slot.tableLeft');
    case 'table-right': return message('app.villa.slot.tableRight');
    case 'hook': return message('app.villa.slot.hook');
    case 'hook-right': return message('app.villa.slot.rightHook');
    case 'left': return message('app.villa.slot.left');
    case 'right': return message('app.villa.slot.right');
    default: return message('app.villa.slot.center');
  }
}

export function VillaOverview({ floor, onFloor }: { floor: number; onFloor(next: number): void }) {
  const { state, go, arrival } = useApp();
  const rooms = VILLA_FLOORS[floor - 1];
  const { top, height } = VILLA_STOREYS_ART[floor - 1];
  const counts = new Map<VillaRoomId, number>();
  for (const placement of state.villaLayout?.placements ?? []) {
    counts.set(placement.roomId, (counts.get(placement.roomId) ?? 0) + 1);
  }
  const enter = (id: VillaRoomId) => go({ page: 'villa-room', id }, { sound: 'navigate' });
  const landed = arrival?.phase === 'landed' && arrival.collectibleId;
  return <section className="villa-overview">
    <div className="villa-map">
      <div className="villa-cutaway">
        <img src={picture('house')} alt="" width={954} height={1431} />
        <div className="villa-floor-highlight" style={{ top: `${top}%`, height: `${height}%` }} />
        {rooms.map((id, index) => <button
          key={id} className="villa-room-hotspot" type="button" tabIndex={-1}
          aria-label={villaRoomName(id)}
          style={{ left: `${VILLA_BAYS_ART[index].left}%`, width: `${VILLA_BAYS_ART[index].width}%`, top: `${top}%`, height: `${height}%` }}
          onClick={() => enter(id)}
        />)}
      </div>
      <div className="villa-floor-buttons" role="group" aria-label={message('app.villa.floors')}>
        {[4, 3, 2, 1].map(n => {
          const row = VILLA_STOREYS_ART[n - 1];
          return <button type="button" data-villa-floor={n} data-audio-cue="select" key={n}
            aria-label={message('app.villa.floor', { n })} aria-pressed={n === floor}
            style={{ top: `${row.top + row.height / 2}%` }} onClick={() => onFloor(n)}>
            <span aria-hidden="true">{n}</span>
          </button>;
        })}
      </div>
    </div>
    <section className="villa-floor-directory" aria-labelledby="villa-floor-title">
      <h2 id="villa-floor-title">{message('app.villa.floor', { n: floor })}</h2>
      <div className="villa-room-links">
      {rooms.map(id => {
        const count = counts.get(id);
        return <button type="button" className="villa-room-link" data-villa-room-link={id} data-audio-cue="navigate"
          key={id} onClick={() => enter(id)}>
          <img src={picture(id)} alt="" width={1280} height={960} decoding="async" />
          <span className="villa-room-label">
            <strong>{villaRoomName(id)}</strong>
            <Icon name="arrow" />
            {!!count && <small>{message('app.collection.count', { n: count })}</small>}
          </span>
        </button>;
      })}
      </div>
    </section>
    <button type="button" className={`villa-album-link${landed ? ' reward-landed' : ''}`}
      data-reward-collectible={arrival?.collectibleId}
      data-audio-cue="navigate" onClick={() => document.getElementById('villa-archive')?.scrollIntoView?.({ block: 'start' })}>
      <strong>{message('app.villa.album')}</strong>
      <span className={`count-pill${landed ? ' pill-bump' : ''}`}>{message('app.collection.count', { n: state.collectibles.length })}</span>
      <Icon name="arrow" />
      {landed && <span className="reward-sparks" aria-hidden="true"><i /><i /><i /></span>}
    </button>
  </section>;
}

function artworkStyle(roomId: VillaRoomId, slot: VillaSlot): CSSProperties {
  const point = VILLA_ROOM_ART[roomId][slot.id];
  return {
    '--villa-x': `${point.x}%`, '--villa-y': `${point.y}%`, '--villa-size': `${point.width}%`,
    '--villa-light': point.light, '--villa-cast': `${point.cast}%`,
  } as CSSProperties;
}

function Sprite({ item, preview, style, open }: {
  item: Collectible; preview: boolean; style: CSSProperties; open?: () => void;
}) {
  const { display } = villaCollectibleProfile(item);
  const key = item.kind === 'scene' ? item.sceneId ?? '' : item.kind;
  const anchor = VILLA_ICON_ANCHORS[key] ?? (display === 'hang' ? 7 : 93);
  const artStyle = { ...style, '--villa-anchor': `${anchor}%` } as CSSProperties;
  const className = `villa-sprite villa-sprite-${display}${preview ? ' villa-preview' : ''}`;
  return <>
    {display !== 'hang' && <span className="villa-shadow" style={style} aria-hidden="true" />}
    {open ? <button type="button" className={className} data-villa-placed={item.id} aria-label={localizedTitle(item)} style={artStyle}
      onClick={open}><CollectibleArt item={item} small cutout /></button>
      : <span className={className} data-villa-preview={preview ? '' : undefined} style={artStyle} aria-hidden="true">
        <CollectibleArt item={item} small cutout />
      </span>}
  </>;
}

export function VillaRoom({ id, editing }: { id: VillaRoomId; editing: boolean }) {
  const { state, dispatch, go, back, announce } = useApp();
  const [choice, setChoice] = useState<{ collectibleId: string; slotId: string }>();
  const [search, setSearch] = useState('');
  const slots = VILLA_SLOTS[id];
  const placements = state.villaLayout?.placements ?? [];
  const owned = new Map(state.collectibles.map(item => [item.id, item]));
  const occupants = new Map(placements.filter(p => p.roomId === id).map(p => [p.slotId, owned.get(p.collectibleId)]));
  const item = choice ? owned.get(choice.collectibleId) : undefined;
  const allowed = item ? slots.filter(slot => villaSlotFits(id, slot, item)) : [];
  const selectedSlot = allowed.find(slot => slot.id === choice?.slotId);
  const occupant = selectedSlot ? occupants.get(selectedSlot.id) : undefined;
  const replacing = occupant && occupant.id !== item?.id ? occupant : undefined;
  const isPlaced = item && [...occupants.values()].some(placed => placed?.id === item.id);
  const inPlace = occupant?.id === item?.id && !!occupant;
  const match = search.trim().toLocaleLowerCase();
  const candidates = [...state.collectibles].reverse()
    .filter(entry => slots.some(slot => villaSlotFits(id, slot, entry)) && localizedTitle(entry).toLocaleLowerCase().includes(match));

  function select(next: Collectible) {
    const suitable = slots.filter(slot => villaSlotFits(id, slot, next));
    const slot = suitable.find(option => occupants.get(option.id)?.id === next.id)
      ?? suitable.find(option => !occupants.has(option.id)) ?? suitable[0];
    if (slot) setChoice({ collectibleId: next.id, slotId: slot.id });
  }

  function confirm() {
    if (!item || !selectedSlot) return;
    if (dispatch({ type: 'villa.place', roomId: id, slotId: selectedSlot.id, collectibleId: item.id, replaces: replacing?.id })) {
      announce(message('app.villa.placed', { name: localizedTitle(item), slot: slotName(selectedSlot.id) }));
      back({ sound: true });
    }
  }

  return <div className={`villa-room-view${editing ? ' villa-editing' : ''}`}>
    <PageHead title={villaRoomName(id)} />
    <div className="villa-room-workspace">
      <div className="villa-stage" data-villa-stage={id}>
        <img className="villa-background" src={picture(id)} width={1280} height={960} alt="" />
        {slots.map(slot => {
          const placed = occupants.get(slot.id);
          const preview = !!item && editing && selectedSlot === slot;
          const shown = preview ? item : placed && (!selectedSlot || placed.id !== item?.id) ? placed : undefined;
          if (!shown) return null;
          return <Sprite key={slot.id} item={shown} style={artworkStyle(id, slot)} preview={preview}
            open={!editing ? () => go(collectibleRoute(shown, state), { sound: 'navigate' }) : undefined} />;
        })}
        {(id === 'gallery' || id === 'collection' || id === 'prayer') && <img className="villa-case-front" src={picture(id)} alt="" />}
        {id === 'gallery' && <span className="villa-case-reflection" aria-hidden="true" />}
        {editing && item && allowed.map(slot => {
          const style = artworkStyle(id, slot);
          const active = selectedSlot === slot;
          return <button type="button" className={`villa-target${slot.kind === 'hook' ? ' villa-target-hook' : ''}`} key={slot.id}
            style={style} tabIndex={-1} aria-label={slotName(slot.id)} aria-pressed={active}
            onClick={() => setChoice({ collectibleId: item.id, slotId: slot.id })} />;
        })}
      </div>
      {editing ? <section className="villa-tray" aria-label={message('app.villa.album')}>
        <h2>{message('app.villa.album')}</h2>
        <input type="search" aria-label={message('app.villa.search')} placeholder={message('app.villa.search')}
          value={search} onChange={event => setSearch(event.target.value)} />
        {candidates.length ? <div className="villa-picker">
          {candidates.map(entry => <button type="button" key={entry.id} data-villa-select={entry.id}
            aria-pressed={choice?.collectibleId === entry.id} onClick={() => select(entry)}>
            <CollectibleArt item={entry} small lazy cutout />
            <strong>{localizedTitle(entry)}</strong>
            <small>{formatDate(entry.at)}</small>
          </button>)}
        </div> : <p>{message(match ? 'app.villa.noMatches' : 'app.villa.empty')}</p>}
        {item && selectedSlot && <>
          <div className="villa-position-links" role="group" aria-label={message('app.villa.position')}>
            {allowed.map(slot => <button type="button" key={slot.id} aria-pressed={selectedSlot === slot}
              onClick={() => setChoice({ collectibleId: item.id, slotId: slot.id })}>{slotName(slot.id)}</button>)}
          </div>
          {replacing && <p className="villa-preview-status" role="status">
            {message('app.villa.replaces', { name: localizedTitle(replacing) })}
          </p>}
        </>}
        <div className="villa-room-actions">
          <button type="button" className="button primary" disabled={!selectedSlot || inPlace} data-villa-confirm onClick={confirm}>
            {replacing ? message('app.villa.replace') : message('app.villa.place')}
          </button>
          {item && isPlaced && <button type="button" className="button secondary" onClick={() => {
            if (dispatch({ type: 'villa.remove', collectibleId: item.id })) setChoice(undefined);
          }}>{message('app.villa.remove')}</button>}
          <button type="button" className="button secondary" onClick={() => back({ sound: true })}>{tr('完成')}</button>
        </div>
      </section> : <button className="button primary villa-edit-button" data-villa-edit type="button"
        onClick={() => go({ page: 'villa-edit', id }, { sound: 'navigate' })}>{message('app.villa.edit')}</button>}
    </div>
  </div>;
}
