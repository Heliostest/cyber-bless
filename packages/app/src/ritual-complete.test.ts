// @vitest-environment jsdom
import { act, createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createState, reduce, type State } from "@wbr/core";
import { configureLocale } from "@wbr/i18n";
import { BlessingApp } from "./App";
import { clickOn, renderUI, settle } from "./dom-test-utils";

// The 3D woodfish is not under test: a ready session whose mallet can be
// kept busy, or let rest, so the settle beat's whenIdle() wait is observable.
const scene = vi.hoisted(() => ({ idle: Promise.resolve() as Promise<void>, checkpoint: undefined as ((n: number) => void) | undefined }));
vi.mock("@wbr/scene-runtime", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@wbr/scene-runtime")>()),
  mountScene: (config: { ready(): void; context: { checkpoint?(n: number): void } }) => {
    scene.checkpoint = config.context.checkpoint;
    queueMicrotask(() => config.ready());
    const lifecycle = { setActive() {}, setReducedMotion() {}, dispose() {} };
    return {
      ...lifecycle,
      initialized: Promise.resolve(),
      controller: {
        ...lifecycle,
        strike: () => {},
        whenIdle: () => scene.idle,
        movePointer() {},
        stopFollowing() {},
        inspect() {},
      },
    };
  },
}));

const AT = "2026-10-05T08:00:00.000Z";
type Ritual = "woodfish" | "crane";

/** A save with one open session `progress` steps in, optionally for w1. */
function withSession(ritual: Ritual, progress: number, forWish = false) {
  const state = createState();
  return {
    ...state,
    activeSession: {
      id: "s1",
      ritual,
      progress,
      startedAt: AT,
      ...(forWish ? { wishId: "w1" } : {}),
    },
  };
}
/** A save holding one wish, plus the same open session linked to it. */
function withWishSession(
  status: "active" | "realized",
  ritual: Ritual,
  progress: number,
): State {
  let state = reduce(createState(), {
    type: "wish.create",
    id: "w1",
    title: "面试顺利",
    intention: "",
    at: AT,
  });
  if (status === "realized")
    state = reduce(state, { type: "wish.realize", id: "w1", at: AT });
  return {
    ...state,
    activeSession: withSession(ritual, progress, true).activeSession,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value: function (this: HTMLDialogElement) { this.setAttribute('open', ''); } });
  scene.idle = Promise.resolve();
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  document.body.replaceChildren();
  configureLocale("zh-Hans", ["zh-CN"]);
});

/** The App on a memory host, already loaded to 今日. */
async function openApp(state: State) {
  const storage = { read: async () => JSON.stringify(state), write: async () => {} };
  const ui = renderUI(createElement(BlessingApp, { host: storage, internalToolsEnabled: true }));
  await settle();
  return { ...ui, storage };
}
const pageOf = (ui: { host: HTMLElement }) =>
  ui.host.querySelector<HTMLElement>(".app-shell")!.dataset.page;

/** From 今日, through the resume banner, onto the ritual page. */
async function openRitual(ui: { host: HTMLElement }) {
  clickOn(ui.host.querySelector(".resume-banner")!);
  await settle();
  expect(pageOf(ui)).toBe("ritual");
}
/** Strike the remaining steps, then let the beat settle the session. */
async function settleRitual(ui: { host: HTMLElement }) {
  act(() => scene.checkpoint!(3));
  await settle();
  act(() => {
    vi.advanceTimersByTime(600);
  });
  expect(pageOf(ui)).toBe("complete");
}
/** The App's one polite live region. */
const spoken = (ui: { host: HTMLElement }) =>
  ui.host.querySelector("p[role='status']")?.textContent ?? "";

describe("the settle beat (P0)", () => {
  it("reveals a new legacy completion but not a restored completion page", async () => {
    const ui = await openApp(withSession("crane", 3));
    await openRitual(ui);
    await settleRitual(ui);
    expect(ui.host.querySelector(".scene-reward-reveal[data-scene='crane']")).not.toBeNull();
    expect(ui.host.querySelector(".ritual-narrative-toggle")?.getAttribute("aria-expanded")).toBe("true");
    expect(ui.host.querySelector(".completion .favorite-chip")?.getAttribute("aria-pressed")).toBe("false");
    clickOn(ui.host.querySelector(".completion .favorite-chip")!);
    await settle();
    expect(ui.host.querySelector(".completion .favorite-chip")?.getAttribute("aria-pressed")).toBe("true");
    ui.unmount();
    const completed = reduce(withSession("crane", 4), { type: "ritual.finish", id: "s1", at: AT });
    const restored = renderUI(createElement(BlessingApp, {
      host: { read: async () => JSON.stringify(completed), write: async () => {} },
      initialRoute: { page: "complete", id: "s1" },
    }));
    await settle();
    expect(restored.host.querySelector(".completion")).not.toBeNull();
    expect(restored.host.querySelector(".scene-reward-reveal")).toBeNull();
    expect(restored.host.querySelector(".ritual-narrative-toggle")?.getAttribute("aria-expanded")).toBe("false");
    restored.unmount();
  });
  it("settles the last 3D checkpoint once, with one reward card", async () => {
    const ui = await openApp(withSession("crane", 3));
    await openRitual(ui);
    // A duplicate checkpoint in the same turn must not duplicate old progress.
    act(() => { scene.checkpoint!(3); scene.checkpoint!(3); });
    await settle();
    expect(ui.host.textContent).not.toContain("完成仪式");
    expect(ui.host.querySelector('.library-scene-stage[data-scene="crane"]')).not.toBeNull();
    expect(ui.host.querySelector(".ritual-object, .ritual-page img")).toBeNull();

    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(pageOf(ui)).toBe("complete");

    // Exactly one primary confirm, and it names the item.
    const primary = [
      ...ui.host.querySelectorAll(".completion .button.primary"),
    ];
    expect(primary).toHaveLength(1);
    expect(primary[0].textContent).toBe("收下千纸鹤");
    expect(ui.host.querySelector(".reward-destination, [data-reward-sticker], .celebration, .page-heading")).toBeNull();
    expect(ui.host.querySelectorAll(".scene-reward-reveal")).toHaveLength(1);
    expect(ui.host.textContent).not.toContain('功德');
    const share = [...ui.host.querySelectorAll('.completion button')].find(button => button.textContent?.includes('分享仪式'));
    expect(share).toBeDefined();
    clickOn(share!);
    await settle();
    expect(ui.host.querySelector('dialog[open]')).not.toBeNull();
    expect(ui.host.querySelector('a[href="https://apps.apple.com/app/id6821271597"]')).not.toBeNull();
    clickOn(ui.host.querySelector('button[aria-label="关闭分享"]')!);
    await settle();

    clickOn(primary[0]);
    // On 小天地: the sticker flew (instantly, jsdom has no Web Animations)
    // and landed on its own slot, rung 新, with the count bumped to one.
    expect(pageOf(ui)).toBe("world");
    const slot = ui.host.querySelector('[data-collectible-id="ritual:s1"]')!;
    expect(slot).not.toBeNull();
    expect(slot.querySelector(".new-mark")?.textContent).toBe("新");
    expect(ui.host.querySelector(".count-pill")?.textContent).toContain(
      "1 件珍藏",
    );
    expect(spoken(ui)).toContain("千纸鹤已放进小天地");
    // The arrival navigation carries the motion; page-in stood down for it.
    expect(
      ui.host.querySelector<HTMLElement>(".app-content")!.style.animation,
    ).toBe("none");
    expect(ui.host.querySelector('[data-villa-room="gallery"] [data-reward-collectible="ritual:s1"]')).not.toBeNull();
    expect(ui.host.querySelector('.villa-cutaway[data-zoom]')).not.toBeNull();
    act(() => vi.advanceTimersByTime(600));
    expect(pageOf(ui)).toBe('villa-room');
    expect(ui.host.querySelector<HTMLElement>('.app-content')!.style.animation).toBe('none');
    const placed = ui.host.querySelector('[data-villa-stage="gallery"] [data-villa-placed="ritual:s1"]')!;
    expect(placed.hasAttribute('data-focused')).toBe(true);
    expect(placed.querySelector('.new-mark')?.textContent).toBe('新');
    expect(placed.querySelector('.villa-cover .villa-question')).not.toBeNull();
    expect(placed.querySelector('.villa-cover img')?.getAttribute('src'))
      .toBe(placed.querySelector(':scope > .collectible-cutout img')?.getAttribute('src'));
    clickOn(ui.host.querySelector('.back-button')!);
    act(() => vi.advanceTimersByTime(600));
    expect(pageOf(ui)).toBe('world');
    // …and only for it: a later dock visit to 小天地 gets its page-in back.
    clickOn(ui.host.querySelector('[data-tab="today"]')!);
    await settle();
    clickOn(ui.host.querySelector('[data-tab="world"]')!);
    await settle();
    expect(
      ui.host.querySelector<HTMLElement>(".app-content")!.style.animation,
    ).toBe("");
    ui.unmount();
  });

  it('skips the house animation for reduced motion and cancels a pending room visit on tab change', async () => {
    for (const reduced of [true, false]) {
      const state = withSession('crane', 3);
      state.settings.reducedMotion = reduced;
      const ui = await openApp(state);
      await openRitual(ui);
      await settleRitual(ui);
      clickOn(ui.host.querySelector('.completion .button.primary')!);
      if (reduced) {
        expect(pageOf(ui)).toBe('villa-room');
        expect(ui.host.querySelector('[data-villa-placed="ritual:s1"][data-focused]')).not.toBeNull();
      } else {
        clickOn(ui.host.querySelector('[data-tab="today"]')!);
        act(() => vi.advanceTimersByTime(900));
        expect(pageOf(ui)).toBe('today');
      }
      ui.unmount();
    }
  });

  it("keeps a 12/12 woodfish open until explicit finish, then waits for its mallet", async () => {
    let rest!: () => void;
    scene.idle = new Promise<void>((resolve) => {
      rest = resolve;
    });
    const ui = await openApp(withSession("woodfish", 12));
    await openRitual(ui);
    let object = ui.host.querySelector<HTMLButtonElement>('.woodfish-object')!;
    expect(object.disabled).toBe(false);
    clickOn(object); clickOn(object);
    act(() => { vi.advanceTimersByTime(10000); });
    expect(pageOf(ui)).toBe('ritual');
    clickOn(ui.host.querySelector('.back-button')!); await settle();
    await openRitual(ui);
    object = ui.host.querySelector<HTMLButtonElement>('.woodfish-object')!;
    expect(ui.host.querySelector('.woodfish-count')?.textContent).toBe('已敲 14 次');
    const finish = [...ui.host.querySelectorAll('button')].find(b => b.textContent === '结束仪式')!;
    clickOn(finish);
    expect(object.disabled).toBe(true);
    // Waiting for the mallet: nothing settles before it rests…
    act(() => {
      vi.advanceTimersByTime(2500);
    });
    expect(pageOf(ui)).toBe("ritual");
    // …then 400ms after it does.
    await act(async () => {
      rest();
    });
    await settle();
    act(() => {
      vi.advanceTimersByTime(399);
    });
    expect(pageOf(ui)).toBe("ritual");
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(pageOf(ui)).toBe("complete");
    // Settled exactly once: one collectible.
    clickOn(ui.host.querySelector(".completion .button.primary")!);
    expect(ui.host.querySelector(".count-pill")?.textContent).toContain(
      "1 件珍藏",
    );
    ui.unmount();
  });

  it("never lets a stuck mallet stall the beat past the 3s cap", async () => {
    scene.idle = new Promise(() => {});
    const ui = await openApp(withSession("woodfish", 12));
    await openRitual(ui);
    clickOn([...ui.host.querySelectorAll('button')].find(b => b.textContent === '结束仪式')!);
    act(() => {
      vi.advanceTimersByTime(2999);
    });
    expect(pageOf(ui)).toBe("ritual");
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(pageOf(ui)).toBe("complete");
    ui.unmount();
  });

  it("keeps the session when you leave during the beat, and settles it once on return", async () => {
    const ui = await openApp(withSession("crane", 3));
    await openRitual(ui);
    act(() => scene.checkpoint!(3));
    await settle();
    // Leave before the beat ends: no navigation, session still open.
    act(() => {
      vi.advanceTimersByTime(300);
    });
    clickOn(ui.host.querySelector(".back-button")!);
    await settle();
    expect(pageOf(ui)).toBe("today");
    expect(ui.host.querySelector(".resume-banner")).not.toBeNull();

    // Returning settles the same session exactly once.
    await openRitual(ui);
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(pageOf(ui)).toBe("complete");
    clickOn(ui.host.querySelector(".completion .button.primary")!);
    expect(ui.host.querySelector(".count-pill")?.textContent).toContain(
      "1 件珍藏",
    );

    // With the session settled, the 场景目录 opens that ritual's 3D scene
    // from its first step: not the 2D page, nor a hijacked woodfish.
    clickOn(ui.host.querySelector('[data-tab="me"]')!);
    await settle();
    clickOn(
      [...ui.host.querySelectorAll(".settings-row")].find((row) =>
        row.textContent?.includes("场景目录"),
      )!,
    );
    await settle();
    expect(pageOf(ui)).toBe("scenes");
    while (!ui.host.querySelector('.scene-card[data-scene="crane"]')) {
      clickOn(Array.from(ui.host.querySelectorAll('button')).find(b => b.textContent === '显示更多')!);
      await settle();
    }
    clickOn(ui.host.querySelector('.scene-card[data-scene="crane"]')!);
    await settle();
    expect(pageOf(ui)).toBe("scene");
    expect(
      ui.host.querySelector(".library-scene-stage")?.getAttribute("data-scene"),
    ).toBe("crane");
    expect(ui.host.querySelector(".scene-progress")?.textContent).toContain(
      "0 / 3",
    );
    ui.unmount();
  });
});

describe("the reward card's exits (P0/P1)", () => {
  it("✕ goes to 今日 and badges the 小天地 tab with +1", async () => {
    const ui = await openApp(withSession("crane", 3));
    await openRitual(ui);
    await settleRitual(ui);
    clickOn(ui.host.querySelector('button[aria-label="关闭完成页"]')!);
    await settle();
    expect(pageOf(ui)).toBe("today");
    expect(
      ui.host.querySelector('.bottom-nav [data-tab="world"] i')?.textContent,
    ).toBe("+1");
    expect(spoken(ui)).toContain("千纸鹤已放进小天地");
    // Nothing landed in the room itself on this exit: no shelf marks.
    expect(ui.host.querySelectorAll(".new-mark")).toHaveLength(0);
    ui.unmount();
  });

  it("Android back leaves the card the same way ✕ does", async () => {
    const ui = await openApp(withSession("crane", 3));
    await openRitual(ui);
    await settleRitual(ui);
    ui.rerender(
      createElement(BlessingApp, { host: ui.storage, backRequest: 1 }),
    );
    await settle();
    expect(pageOf(ui)).toBe("today");
    expect(
      ui.host.querySelector('.bottom-nav [data-tab="world"] i')?.textContent,
    ).toBe("+1");
    expect(ui.host.querySelector(".reward-flight-layer")).toBeNull();
    ui.unmount();
  });

  it("names a linked active wish on the card and badges 心愿", async () => {
    const ui = await openApp(withWishSession("active", "crane", 3));
    await openRitual(ui);
    await settleRitual(ui);
    expect(ui.host.textContent).toContain("也为「面试顺利」记了一笔");
    clickOn(ui.host.querySelector(".completion .button.primary")!);
    expect(pageOf(ui)).toBe("world");
    expect(
      ui.host.querySelector('.bottom-nav [data-tab="wishes"] i')?.textContent,
    ).toBe("+1");
    ui.unmount();
  });

  it("returns a legacy realized-wish session to its wish without treating the ritual as fulfillment", async () => {
    const ui = await openApp(withWishSession("realized", "crane", 4));
    await openRitual(ui);
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(pageOf(ui)).toBe("complete");
    const primary = ui.host.querySelector(".completion .button.primary")!;
    expect(primary.textContent).toBe("去心愿看看");
    expect(ui.host.querySelector("[data-reward-sticker]")).toBeNull();
    clickOn(primary);
    expect(pageOf(ui)).toBe("wish");
    expect(ui.host.querySelector(".reward-flight-layer")).toBeNull();
    ui.unmount();
  });

  it("formats legacy completion stats as complete ICU messages in English", async () => {
    const state = reduce(withSession("crane", 4), { type: "ritual.finish", id: "s1", at: AT });
    state.settings.locale = "en";
    const ui = renderUI(createElement(BlessingApp, {
      host: { read: async () => JSON.stringify(state), write: async () => {} },
      initialRoute: { page: "complete", id: "s1" },
    }));
    await settle();
    const text = ui.host.querySelector(".completion-stats")?.textContent ?? "";
    expect(text).toContain("Today's interactions");
    expect(text).toContain("4 times");
    expect(text).toContain("Streak");
    expect(text).toContain("1 day");
    expect(text).not.toContain("Streak: ");
    expect(text).not.toMatch(/\p{Script=Han}/u);
    ui.unmount();
  });
});
