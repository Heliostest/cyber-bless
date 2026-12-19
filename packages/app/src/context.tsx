import { createContext, useContext } from "react";
import type { Action, State, ReturnMethod } from "@wbr/core";
import type { CatalogEntry } from "@wbr/content/catalog";
import type { LocalizedText } from "@wbr/i18n";
import type { HapticStrength, Host, InternalUpdateHost, InternalUpdateState } from "@wbr/runtime";
import type { SoftSound } from "@wbr/shared";
import type { RewardFlight, RewardArrival } from "./reward-flight";
import type { UiSound, UiPlaybackResult } from './ui-sounds';
export type InspectableSound = UiSound | SoftSound;
export type AudioInspector = {
  prepare(): void;
  play(sound: InspectableSound): UiPlaybackResult | 'requested';
  stop(): void;
};
/** Old drafts may carry a ritual choice; only their text is used for new fulfillment. */
export type FulfillmentDraft = { method: ReturnMethod; text: string };
export type Route = {
  page:
    | "scenes" | "scene" | "cache" | "privacy" | "support"
    | "today"
    | "wishes"
    | "world"
    | "villa-room"
    | "me"
    | "new"
    | "wish"
    | "fulfill"
    | "note"
    | "ritual"
    | "complete"
    | "collection"
    | "history";
  id?: string;
  /** An owned instance to spotlight on this visit to its room. */
  focusId?: string;
  wishId?: string;
  entry?: CatalogEntry;
  /** A walk of 今日's daily set: the local day, so the keepsake lands once. */
  daily?: string;
  /** A wish-type keepsake being used (许愿 or 还愿): its collectible id. */
  vessel?: string;
  /** 小天地's 回看 or 仪式时光's 再次体验: a plain replay, collecting nothing. */
  replay?: boolean;
  /** A resumable first-play walk, collected in the persisted opening order. */
  opening?: boolean;
  /** Internal catalog provenance for this visit only; never stored in the game save. */
  feedbackSession?: true;
  /** Transient feedback for a session just finished here; never persisted. */
  revealReward?: boolean;
  /** This visit's local frame, never persisted in the save. */
  shareSnapshot?: string;
  /** Transient fresh-start counter for internal A/B scene review; never persisted. */
  run?: number;
};
export type AppContext = {
  state: State;
  /** Enabled by the host for development or TestFlight, never by a saved preference. */
  internalToolsEnabled?: boolean;
  internalUpdates?: InternalUpdateHost;
  applyInternalUpdate?(): Promise<InternalUpdateState>;
  go(route: Route, options?: { sound?: 'navigate' | 'back' | false }): void;
  dispatch(a: Action): boolean;
  back(options?: { sound?: boolean }): void;
  /** Optional UI feedback without adding haptics; absent in isolated previews. */
  uiSound?(sound: UiSound): void;
  /** Present only when the Web development host supplies its debug overlay. */
  audioInspector?: AudioInspector;
  feedback(sound?: AudioBuffer | SoftSound): void;
  /** Haptic tick or scene impact; respects the 震动 toggle. */
  haptic(strength?: HapticStrength): void;
  /** Whether the host can vibrate at all (not in iOS browsers); else no 震动 toggle. */
  canHaptic: boolean;
  shareImage?: Host['shareImage'];
  shareLink?: Host['shareLink'];
  publicShareBaseUrl?: string;
  decodeSound(bytes: ArrayBuffer): Promise<AudioBuffer>;
  prepareFeedback(): void;
  /** Cancels an owned interaction tail on local pause/exit without cutting result cues. */
  stopInteractionSound?(): void;
  active: boolean;
  fulfillmentDrafts: Record<string, FulfillmentDraft>;
  setFulfillmentDraft(id: string, draft?: FulfillmentDraft): void;
  /** Starts one reward's trip home; the next navigation skips page-in. */
  launchReward(flight: RewardFlight): void;
  /** The reward on its way (flying) or just landed (新 mark, tab badge). */
  arrival: RewardArrival | null;
  /** Speaks a localized message once through the App's single polite live region. */
  announce(status: LocalizedText): void;
};
export const Context = createContext<AppContext>(null!);
export const useApp = () => useContext(Context);
export const uid = () =>
  globalThis.crypto?.randomUUID?.() ??
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
export const now = () => new Date().toISOString();
export { formatDate } from '@wbr/i18n';
export const statusText = {
  active: "慢慢发生",
  realized: "已经实现",
  fulfilled: "已还愿",
};
