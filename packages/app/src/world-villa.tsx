import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import {
  VILLA_COLLECTIBLE_PROFILES,
  VILLA_FLOORS,
  villaCollectibleProfile,
  villaExhibition,
  type Collectible,
  type VillaRoomId,
} from '@wbr/core';
import { message, translate as tr, type LocalizedText } from '@wbr/i18n';
import { Icon } from './art';
import { CollectibleArt, collectibleRoute } from './collectible-art';
import { formatDate, useApp } from './context';
import { localizedTitle } from './localization';
import { PageHead } from './page-heading';
import { shouldReduceMotion } from './reward-flight';
import { VILLA_BEAM_DUST, VILLA_ICON_ANCHORS, villaRoomBeam, VILLA_ROOM_LIGHTS } from './villa-art';
import { CoveredExhibit, RoomDrawing, RoomFloor } from './villa-illustrations';

const roomNames: Record<VillaRoomId, () => LocalizedText> = {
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
export const VILLA_ROOM_ORDER: readonly VillaRoomId[] = VILLA_FLOORS.flat();
export const FIRST_VILLA_ROOM: VillaRoomId = VILLA_ROOM_ORDER[0];
type Room = ReturnType<typeof villaExhibition>[number];

const SWIPE_LOCK_PX = 10;
const SWIPE_TRIGGER_PX = 42;
const DELIVERY_MS = 1350;

type SwipeDrag = {
  id: number;
  pointerType: string;
  startX: number;
  startY: number;
  axis: 'pending' | 'horizontal' | 'vertical';
};

export function stepVillaRoom(current: VillaRoomId, delta: -1 | 1): VillaRoomId {
  const index = VILLA_ROOM_ORDER.indexOf(current);
  const start = index >= 0 ? index : 0;
  return VILLA_ROOM_ORDER[(start + delta + VILLA_ROOM_ORDER.length) % VILLA_ROOM_ORDER.length];
}

function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT';
}

function useRooms() {
  const { state } = useApp();
  return useMemo(() => villaExhibition(state.collectibles), [state.collectibles]);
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

function VillaStage({ room, focusId, preview = false, slide }: {
  room: Room; focusId?: string; preview?: boolean; slide?: 'prev' | 'next';
}) {
  const { state, go, active, arrival } = useApp();
  const focus = useRef<HTMLButtonElement>(null);
  const flyingFocused = !preview && !!focusId && arrival?.collectibleId === focusId && arrival.phase === 'flying';
  useLayoutEffect(() => {
    if (!focus.current || preview || flyingFocused) return;
    const button = focus.current;
    const rect = button.getBoundingClientRect();
    if (rect.bottom > window.innerHeight - 24 || rect.top < 0) button.scrollIntoView?.({ block: 'center' });
    button.focus({ preventScroll: true });
  }, [focusId, preview, flyingFocused]);
  return <div className="villa-stage" data-villa-stage={room.id} data-villa-slide={slide}
    data-villa-motion-paused={active === false ? '' : undefined}>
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
          const arrivingHere = !preview && arrival?.collectibleId === item.id;
          const flyingHere = arrivingHere && arrival?.phase === 'flying';
          const isNew = preview ? focused : (arrivingHere && arrival?.phase === 'landed');
          return <button type="button" key={column} ref={focused ? focus : undefined}
            className="villa-target" aria-label={localizedTitle(item)} data-villa-placed={item.id}
            data-reward-collectible={arrivingHere ? item.id : undefined}
            data-hang={hang || undefined} data-focused={focused && !flyingHere ? '' : undefined}
            data-flying={flyingHere ? '' : undefined}
            tabIndex={preview ? -1 : undefined}
            style={style}
            onClick={() => go(collectibleRoute(item, state), { sound: 'navigate' })}>
            {items.length === 1 && (flyingHere || (focused && (preview || arrivingHere))) && <CoveredExhibit id={key} />}
            {(!flyingHere || items.length > 1) && <CollectibleArt item={item} small cutout />}
            {!flyingHere && items.length > 1 && <small>×{items.length}</small>}
            {focused && isNew && <span className="new-mark">{tr('新')}</span>}
            {focused && !flyingHere && <span className="reward-sparks" aria-hidden="true"><i /><i /><i /></span>}
          </button>;
        })}
      </div>)}
    </div>
    <RoomFloor />
  </div>;
}

export function VillaRoomDeck({
  roomId,
  focusId,
  onRoomChange,
  standalone = false,
  footer,
}: {
  roomId?: VillaRoomId;
  focusId?: string;
  onRoomChange?: (id: VillaRoomId, focusId?: string) => void;
  standalone?: boolean;
  footer?: ReactNode;
}) {
  const { state, go, active, arrival, announce, uiSound } = useApp();
  const rooms = useRooms();
  // Only the visit that received a flying reward opens directly to that item's room.
  const [arrivingId, setArrivingId] = useState(() =>
    !standalone && arrival?.phase === 'flying' ? arrival.collectibleId : undefined
  );
  const arrivingItem = arrivingId
    ? state.collectibles.find(entry => entry.id === arrivingId)
    : undefined;
  const arrivingRoomId = arrivingItem ? villaCollectibleProfile(arrivingItem).roomId : undefined;

  const [uncontrolledRoom, setUncontrolledRoom] = useState<VillaRoomId>(
    () => roomId ?? arrivingRoomId ?? FIRST_VILLA_ROOM
  );
  const [uncontrolledFocus, setUncontrolledFocus] = useState<string | undefined>(
    () => focusId ?? arrivingItem?.id
  );
  useEffect(() => {
    if (onRoomChange) return;
    if (roomId) setUncontrolledRoom(roomId);
    setUncontrolledFocus(focusId);
  }, [onRoomChange, roomId, focusId]);

  useEffect(() => {
    if (!onRoomChange || !arrivingId || !arrivingRoomId) return;
    if (!roomId) onRoomChange(arrivingRoomId, arrivingId);
    setArrivingId(undefined);
  }, [onRoomChange, arrivingId, arrivingRoomId, roomId]);

  const currentRoomId: VillaRoomId = onRoomChange
    ? (roomId ?? arrivingRoomId ?? FIRST_VILLA_ROOM)
    : uncontrolledRoom;
  const currentFocusId = onRoomChange
    ? (focusId ?? (!roomId ? arrivingId : undefined))
    : uncontrolledFocus;

  const roomIndex = Math.max(0, rooms.findIndex(entry => entry.id === currentRoomId));
  const room = rooms[roomIndex] ?? rooms[0];
  const prevRoom = rooms[(roomIndex - 1 + rooms.length) % rooms.length];
  const nextRoom = rooms[(roomIndex + 1) % rooms.length];
  const focused = currentFocusId
    ? state.collectibles.find(item => item.id === currentFocusId && villaCollectibleProfile(item).roomId === room.id)
    : undefined;

  const [transition, setTransition] = useState<{ roomId: VillaRoomId; dir: 'prev' | 'next'; seq: number } | null>(null);
  const currentRoomRef = useRef(room.id);
  currentRoomRef.current = room.id;
  const reduced = shouldReduceMotion(state.settings.reducedMotion);

  const stepRoom = useCallback((delta: -1 | 1) => {
    const nextId = stepVillaRoom(currentRoomRef.current, delta);
    setTransition(old => ({ roomId: nextId, dir: delta < 0 ? 'prev' : 'next', seq: (old?.seq ?? 0) + 1 }));
    if (onRoomChange) onRoomChange(nextId, undefined);
    else {
      setUncontrolledRoom(nextId);
      setUncontrolledFocus(undefined);
    }
    uiSound?.('navigate');
    announce?.(villaRoomName(nextId));
  }, [onRoomChange, uiSound, announce]);

  const dragRef = useRef<SwipeDrag | null>(null);
  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef<number | undefined>(undefined);
  const [dragOffset, setDragOffset] = useState(0);
  const [dragging, setDragging] = useState(false);

  useEffect(() => () => window.clearTimeout(suppressTimerRef.current), []);

  const clearSuppressionSoon = () => {
    window.clearTimeout(suppressTimerRef.current);
    suppressTimerRef.current = window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 0);
  };

  const releaseDrag = (el: HTMLElement, pointerId: number) => {
    dragRef.current = null;
    setDragging(false);
    setDragOffset(0);
    try {
      if (el.hasPointerCapture?.(pointerId)) el.releasePointerCapture(pointerId);
    } catch { /* Pointer already released. */ }
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.isPrimary === false) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    window.clearTimeout(suppressTimerRef.current);
    suppressClickRef.current = false;
    dragRef.current = {
      id: event.pointerId,
      pointerType: event.pointerType,
      startX: event.clientX,
      startY: event.clientY,
      axis: 'pending',
    };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    if (event.pointerType === 'mouse' && event.buttons === 0) {
      releaseDrag(event.currentTarget, event.pointerId);
      return;
    }
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (drag.axis === 'pending') {
      if (absX < SWIPE_LOCK_PX && absY < SWIPE_LOCK_PX) return;
      if (absX > absY * 1.15) {
        drag.axis = 'horizontal';
        suppressClickRef.current = true;
        setDragging(true);
        if (event.pointerType === 'mouse') {
          try { event.currentTarget.setPointerCapture?.(event.pointerId); } catch { /* Unsupported. */ }
        }
      } else {
        drag.axis = 'vertical';
        setDragOffset(0);
        return;
      }
    }
    if (drag.axis === 'horizontal' && !reduced) {
      setDragOffset(Math.max(-96, Math.min(96, dx * 0.55)));
    }
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    const horizontal = drag.axis === 'horizontal'
      || (drag.axis === 'pending' && absX >= SWIPE_TRIGGER_PX && absX > absY * 1.15);
    releaseDrag(event.currentTarget, event.pointerId);
    if (horizontal) {
      suppressClickRef.current = true;
      clearSuppressionSoon();
      if (absX >= SWIPE_TRIGGER_PX) {
        // Swipe left (dx < 0) goes to the previous room (1st wraps to last);
        // swipe right (dx > 0) goes to the next room (last wraps to 1st).
        stepRoom(dx < 0 ? -1 : 1);
      }
    }
  };

  const onPointerCancel = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.id !== event.pointerId) return;
    releaseDrag(event.currentTarget, event.pointerId);
    clearSuppressionSoon();
  };

  const onLostPointerCapture = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    onPointerCancel(event);
  };

  const onClickCapture = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current && event.detail !== 0) {
      suppressClickRef.current = false;
      event.preventDefault();
      event.stopPropagation();
    }
  };

  const handleArrowKey = useCallback((key: string, target: EventTarget | null) => {
    if (isEditableTarget(target)) return false;
    if (key === 'ArrowLeft') { stepRoom(-1); return true; }
    if (key === 'ArrowRight') { stepRoom(1); return true; }
    return false;
  }, [stepRoom]);

  const onKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (handleArrowKey(event.key, event.target)) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  useEffect(() => {
    if (active === false) return;
    const onWindowKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (document.querySelector('dialog[open]')) return;
      if (handleArrowKey(event.key, event.target)) event.preventDefault();
    };
    window.addEventListener('keydown', onWindowKeyDown);
    return () => window.removeEventListener('keydown', onWindowKeyDown);
  }, [active, handleArrowKey]);

  const slide = transition && transition.roomId === room.id ? transition.dir : undefined;
  const stageKey = `${room.id}:${slide ? transition!.seq : 0}`;

  return <section className="villa-deck" aria-label={villaRoomName(room.id)} onKeyDown={onKeyDown}>
    {standalone && (
      <PageHead title={villaRoomName(room.id)} eyebrow={message('app.villa.progress', { found: room.found, total: room.total })} />
    )}
    <div className="villa-room-bar">
      <button type="button" className="villa-room-nav" data-villa-nav="prev" data-audio-cue="navigate"
        aria-label={tr('查看{p0}', { p0: villaRoomName(prevRoom.id) })}
        onClick={() => stepRoom(-1)}>
        <Icon name="back" />
      </button>
      <div className="villa-room-meta">
        <div className="villa-room-title-row">
          {!standalone && <h2 className="villa-room-name">{villaRoomName(room.id)}</h2>}
          <span className="villa-room-counter">{roomIndex + 1} / {rooms.length}</span>
        </div>
        {!standalone && <p className="villa-room-progress">{message('app.villa.progress', { found: room.found, total: room.total })}</p>}
      </div>
      <button type="button" className="villa-room-nav" data-villa-nav="next" data-audio-cue="navigate"
        aria-label={tr('查看{p0}', { p0: villaRoomName(nextRoom.id) })}
        onClick={() => stepRoom(1)}>
        <Icon name="arrow" />
      </button>
    </div>
    <div className={`villa-stage-viewport${dragging ? ' is-dragging' : ''}`}
      role="region" tabIndex={0} aria-label={villaRoomName(room.id)}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove}
      onPointerUp={onPointerUp} onPointerCancel={onPointerCancel}
      onLostPointerCapture={onLostPointerCapture} onClickCapture={onClickCapture}>
      <div className="villa-stage-track" style={dragOffset ? { transform: `translateX(${dragOffset}px)` } : undefined}>
        <VillaStage key={stageKey} room={room} focusId={focused?.id} slide={slide} />
      </div>
    </div>
    <div className="villa-room-dots" aria-hidden="true">
      {rooms.map((entry, index) => (
        <span key={entry.id} className="villa-room-dot"
          data-active={index === roomIndex || undefined}
          data-found={entry.found > 0 || undefined} />
      ))}
    </div>
    {focused ? <button type="button" className="villa-record" data-audio-cue="navigate"
      onClick={() => go(collectibleRoute(focused, state), { sound: 'navigate' })}>
      <strong>{localizedTitle(focused)}</strong>
      <small>{formatDate(focused.at)}</small>
      <Icon name="arrow" />
    </button> : <p className="villa-hint">{message(room.found < room.total ? 'app.villa.hint' : 'app.villa.revisit')}</p>}
    {footer}
  </section>;
}

export function VillaRoom({ id, focusId, onRoomChange }: {
  id: VillaRoomId;
  focusId?: string;
  onRoomChange?: (id: VillaRoomId, focusId?: string) => void;
}) {
  return <div className="villa-room-view">
    <VillaRoomDeck roomId={id} focusId={focusId} onRoomChange={onRoomChange} standalone />
  </div>;
}

// Opening and wish fulfillment have their own next page. Show the target room
// and shelf spot directly over it, without adding a detour to the back stack.
export function VillaDelivery({ item, dismiss }: { item: Collectible; dismiss(): void }) {
  const rooms = useRooms();
  const id = villaCollectibleProfile(item).roomId;
  const { active, announce } = useApp();
  const caption = message('app.villa.deliveryCaption', { room: villaRoomName(id), title: localizedTitle(item) });
  useEffect(() => { announce(caption); }, [announce, caption]);
  useEffect(() => {
    if (!active) return;
    const next = window.setTimeout(dismiss, DELIVERY_MS);
    const skip = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss();
    };
    window.addEventListener('keydown', skip);
    return () => {
      window.clearTimeout(next);
      window.removeEventListener('keydown', skip);
    };
  }, [active, dismiss]);
  return <div className="villa-delivery" onClick={dismiss} aria-hidden="true">
    <div inert>
      <strong>{caption}</strong>
      <VillaStage room={rooms.find(room => room.id === id)!} focusId={item.id} preview />
    </div>
  </div>;
}
