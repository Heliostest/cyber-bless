import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { VILLA_COLLECTIBLE_PROFILES, villaCollectibleProfile, villaExhibition, type Collectible, type VillaRoomId } from '@wbr/core';
import { message, translate as tr } from '@wbr/i18n';
import { Icon } from './art';
import { CollectibleArt, collectibleRoute } from './collectible-art';
import { formatDate, useApp } from './context';
import { localizedTitle } from './localization';
import { PageHead } from './page-heading';
import { shouldReduceMotion } from './reward-flight';
import { VILLA_BEAM_DUST, VILLA_ICON_ANCHORS, villaRoomBeam, VILLA_ROOM_LIGHTS } from './villa-art';
import { CoveredExhibit, Lawn, Roof, RoomDrawing, RoomFloor } from './villa-illustrations';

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
type Room = ReturnType<typeof villaExhibition>[number];
const zoomMs = 560;

function useRooms() {
  const { state } = useApp();
  return useMemo(() => villaExhibition(state.collectibles), [state.collectibles]);
}

function VillaHouse({ rooms, destination, zoom, enter }: {
  rooms: Room[]; destination?: Collectible; zoom: boolean; enter?(id: VillaRoomId): void;
}) {
  const house = useRef<HTMLDivElement>(null);
  const target = useRef<HTMLButtonElement>(null);
  const roomId = destination && villaCollectibleProfile(destination).roomId;
  useLayoutEffect(() => {
    const frame = house.current, room = target.current;
    if (!room || !frame) return;
    // Measure the real bay. Translated names and larger type can change floor heights.
    const bounds = frame.getBoundingClientRect(), bay = room.getBoundingClientRect();
    frame.style.setProperty('--pan-x', `${(bounds.width - bay.width) / 2 + bounds.left - bay.left}px`);
    frame.style.setProperty('--pan-y', `${(bounds.height - bay.height) / 2 + bounds.top - bay.top}px`);
    if (enter && (bay.bottom > window.innerHeight - 108 || bay.top < 0)) {
      room.scrollIntoView?.({ block: 'center' });
    }
  }, [roomId]);
  return <div className="villa-cutaway" ref={house} data-zoom={zoom || undefined}
    style={{ '--zoom-ms': `${zoomMs}ms` } as CSSProperties}>
    <div className="villa-house">
      <Roof />
      <div className="villa-rooms">
        {rooms.map(({ id, found, total }) => {
          const selected = id === roomId;
          return <button type="button" className="villa-room-hotspot" key={id}
            ref={selected ? target : undefined} data-villa-room={id} data-destination={selected || undefined}
            tabIndex={enter ? undefined : -1} onClick={() => enter?.(id)}>
            <span className="villa-miniature">
              <RoomDrawing id={id} />
              {selected && <span className="villa-door" data-reward-collectible={destination?.id}>
                {(zoom || !enter) && destination && <CollectibleArt item={destination} small cutout />}
              </span>}
            </span>
            <strong>{villaRoomName(id)}</strong>
            <span className="villa-progress" data-found={found > 0 || undefined}>{found}/{total}</span>
          </button>;
        })}
      </div>
      <Lawn />
    </div>
  </div>;
}

export function VillaOverview() {
  const { state, go, arrival } = useApp();
  const rooms = useRooms();
  // Only the visit that received the flight can push a room. Back during the
  // lingering "new" mark must never send the player straight into it again.
  const [incoming, setIncoming] = useState(arrival?.phase === 'flying' ? arrival.collectibleId : undefined);
  const item = incoming && arrival?.collectibleId === incoming
    ? state.collectibles.find(entry => entry.id === incoming) : undefined;
  const zoom = !!item && arrival?.phase === 'landed';
  const reduced = shouldReduceMotion(state.settings.reducedMotion);
  const navigate = useRef(go);
  navigate.current = go;
  useEffect(() => {
    if (!zoom || !item) return;
    const enter = () => navigate.current({
      page: 'villa-room', id: villaCollectibleProfile(item).roomId, focusId: item.id,
    });
    if (reduced) { enter(); return; }
    const timer = window.setTimeout(enter, zoomMs);
    return () => window.clearTimeout(timer);
  }, [item, zoom, reduced]);
  return <section className="villa-overview">
    <VillaHouse rooms={rooms} destination={item} zoom={zoom}
      enter={id => go(item && villaCollectibleProfile(item).roomId === id
        ? { page: 'villa-room', id, focusId: item.id }
        : { page: 'villa-room', id }, { sound: 'navigate' })} />
    <button type="button" className="villa-album-link" data-audio-cue="navigate"
      onClick={() => {
        setIncoming(undefined);
        document.getElementById('villa-archive')?.scrollIntoView?.({ block: 'start' });
      }}>
      <Icon name="search" />
      <strong>{message('app.villa.album')}</strong>
      <span className="count-pill">{message('app.collection.count', { n: state.collectibles.length })}</span>
      <Icon name="arrow" />
    </button>
  </section>;
}

function RoomSunbeam({ id }: { id: VillaRoomId }) {
  const { from: [left, top], to: [endX, endY], width, strength } = villaRoomBeam(id);
  // Convert the endpoints to one unit before rotating inside the 4:3 artwork.
  const dx = endX - left;
  const dy = (endY - top) * .75;
  const beamStyle = {
    left: `${left}%`, top: `${top}%`, width: `${width}%`,
    height: `${Math.hypot(dx, dy) / .75}%`,
    '--villa-beam-angle': `${-Math.atan2(dx, dy) * 180 / Math.PI}deg`,
    '--villa-beam-strength': strength,
  } as CSSProperties;
  return <div className="villa-sunbeam" style={beamStyle}>
    <span className="villa-sunbeam-glow"><span className="villa-sunbeam-rays" /></span>
    {VILLA_BEAM_DUST.map(({ x, y, size, dx, dy, seconds, phase }) =>
      <span className="villa-dust-mote" key={y} style={{
        left: `${x}%`, top: `${y}%`, width: `${size}px`, height: `${size}px`,
        '--villa-dust-x': `${dx}px`, '--villa-dust-y': `${dy}px`,
        animationDuration: `${seconds}s`, animationDelay: `${phase}s`,
      } as CSSProperties} />
    )}
  </div>;
}

function RoomAmbience({ id }: { id: VillaRoomId }) {
  return <div className="villa-ambience" aria-hidden="true">
    {VILLA_ROOM_LIGHTS[id].map(({ kind, bounds: [left, top, width, height], angle = 0, phase = 0 }, index) =>
      <span key={index} className={`villa-ambient-layer villa-ambient-${kind}`} style={{
        left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%`,
        '--villa-effect-angle': `${angle}deg`,
        animationDelay: `${phase}s`,
      } as CSSProperties} />
    )}
    <RoomSunbeam id={id} />
  </div>;
}

function VillaStage({ room, focusId, preview = false }: { room: Room; focusId?: string; preview?: boolean }) {
  const { state, go, active, arrival } = useApp();
  const focus = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (!focus.current || preview) return;
    const button = focus.current;
    const rect = button.getBoundingClientRect();
    if (rect.bottom > window.innerHeight - 24 || rect.top < 0) button.scrollIntoView?.({ block: 'center' });
    button.focus({ preventScroll: true });
  }, [focusId, preview]);
  return <div className="villa-stage" data-villa-stage={room.id} data-villa-motion-paused={active === false ? '' : undefined}>
    <RoomDrawing id={room.id} wide />
    <RoomAmbience id={room.id} />
    <div className="villa-cabinet">
      {room.rows.map((row, index) => <div className="villa-shelf" key={index}>
        {row.map(({ key, items }, column) => {
          const hang = VILLA_COLLECTIBLE_PROFILES.get(key)?.display === 'hang';
          const anchor = VILLA_ICON_ANCHORS[key] ?? (hang ? 7 : 93);
          const style = { '--villa-offset': `${(hang ? 6 : 94) - anchor}%` } as CSSProperties;
          if (!items.length) return <span className="villa-locked" key={column} aria-hidden="true"
            data-hang={hang || undefined} style={style}>
            <CoveredExhibit id={key} />
          </span>;
          const item = items.find(entry => entry.id === focusId) ?? items[items.length - 1];
          const focused = item.id === focusId;
          return <button type="button" key={column} ref={focused ? focus : undefined}
            className="villa-target" aria-label={localizedTitle(item)} data-villa-placed={item.id}
            data-hang={hang || undefined} data-focused={focused || undefined} tabIndex={preview ? -1 : undefined}
            style={style}
            onClick={() => go(collectibleRoute(item, state), { sound: 'navigate' })}>
            {focused && items.length === 1 && (preview || arrival?.collectibleId === item.id) && <CoveredExhibit id={key} />}
            <CollectibleArt item={item} small cutout />
            {items.length > 1 && <small>×{items.length}</small>}
            {focused && !preview && arrival?.collectibleId === item.id && <span className="new-mark">{tr('新')}</span>}
            {focused && <span className="reward-sparks" aria-hidden="true"><i /><i /><i /></span>}
          </button>;
        })}
      </div>)}
    </div>
    <RoomFloor />
  </div>;
}

export function VillaRoom({ id, focusId }: { id: VillaRoomId; focusId?: string }) {
  const { state, go } = useApp();
  const room = useRooms().find(room => room.id === id)!;
  const focused = focusId && state.collectibles.find(item => item.id === focusId && villaCollectibleProfile(item).roomId === id);
  return <div className="villa-room-view">
    <PageHead title={villaRoomName(id)} eyebrow={message('app.villa.progress', { found: room.found, total: room.total })} />
    <VillaStage room={room} focusId={focusId}/>
    {focused ? <button type="button" className="villa-record" data-audio-cue="navigate"
      onClick={() => go(collectibleRoute(focused, state), { sound: 'navigate' })}>
      <strong>{localizedTitle(focused)}</strong>
      <small>{formatDate(focused.at)}</small>
      <Icon name="arrow" />
    </button> : <p className="villa-hint">{message(room.found < room.total ? 'app.villa.hint' : 'app.villa.revisit')}</p>}
  </div>;
}

// Opening and wish fulfillment have their own next page. Show the same journey
// briefly over it, without adding a detour to the player's back stack.
export function VillaDelivery({ item, dismiss }: { item: Collectible; dismiss(): void }) {
  const rooms = useRooms();
  const id = villaCollectibleProfile(item).roomId;
  const { state, active, announce } = useApp();
  const caption = message('app.villa.deliveryCaption', { room: villaRoomName(id), title: localizedTitle(item) });
  useEffect(() => { announce(caption); }, [announce, caption]);
  const reduced = shouldReduceMotion(state.settings.reducedMotion);
  const [step, setStep] = useState<'house' | 'zoom' | 'room'>(reduced ? 'room' : 'house');
  useEffect(() => {
    if (!active) return;
    const next = window.setTimeout(() => {
      if (step === 'house') setStep('zoom');
      else if (step === 'zoom') setStep('room');
      else dismiss();
    }, step === 'house' ? 440 : step === 'zoom' ? zoomMs : 1350);
    const skip = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss();
    };
    window.addEventListener('keydown', skip);
    return () => {
      window.clearTimeout(next);
      window.removeEventListener('keydown', skip);
    };
  }, [active, step, dismiss]);
  return <div className="villa-delivery" onClick={dismiss} aria-hidden="true">
    <div inert>
      <strong>{caption}</strong>
      {step === 'room'
        ? <VillaStage room={rooms.find(room => room.id === id)!} focusId={item.id} preview />
        : <VillaHouse rooms={rooms} destination={item} zoom={step === 'zoom'} />}
    </div>
  </div>;
}
