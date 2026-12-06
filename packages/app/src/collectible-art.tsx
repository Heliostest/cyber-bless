import type { Collectible, State } from '@wbr/core';
import { Art, Icon } from './art';
import { type Route, useApp } from './context';
import { SceneArt, SceneIcon, hasSceneIcon } from './scene-icons';

/** Historical ritual kinds share their matching scene's current illustration. */
export function CollectibleArt({ item, small, lazy, cutout }: {
  item: Collectible; small?: boolean; lazy?: boolean; cutout?: boolean;
}) {
  const { state } = useApp();
  const id = item.kind === 'scene' ? item.sceneId ?? '' : item.kind;
  const wish = item.kind === 'badge' ? state.wishes.find(entry => entry.id === item.wishId) : undefined;
  const badge = item.kind === 'badge' && <Art kind="badge" sceneId={wish?.sourceSceneId} small={small} />;
  if (cutout) return <span className="collectible-cutout" aria-hidden="true">
    {badge || (hasSceneIcon(id) ? <SceneIcon id={id} lazy={lazy} /> : <Icon name="leaf" />)}
  </span>;
  return badge || <SceneArt id={id} lazy={lazy} />;
}

export function collectibleRoute(item: Collectible, state: State): Route {
  const wish = item.kind === 'badge' && state.wishes.find(entry => entry.id === item.wishId && entry.status === 'fulfilled');
  return wish ? { page: 'wish', id: wish.id } : { page: 'collection', id: item.id };
}
