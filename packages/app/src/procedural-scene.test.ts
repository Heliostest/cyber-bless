// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { proceduralEngine } from "./procedural-scene";
import { createTilt } from "@wbr/gestures";
const fixture = vi.hoisted(() => ({
  progress: 0,
  context: undefined as any,
  instance: undefined as any,
}));
vi.mock("@wbr/scenes", () => ({
  localizeSceneOverlay: () => () => {},
  loadScene: async () => ({
    create: (context: any) => {
      fixture.context = context;
      const tilt = createTilt({
        pourAngleDeg: 40,
        holdMs: 280,
        onPour: () => {
          fixture.progress = 1;
        },
      });
      fixture.instance = {
        start() {
          tilt.mount(context.overlay, {});
        },
        update(dt: number) {
          tilt.update(dt);
        },
        dispose() {
          tilt.dispose();
        },
      };
      return fixture.instance;
    },
  }),
}));
afterEach(() => {
  vi.unstubAllGlobals();
  fixture.progress = 0;
});
it("only forwards display taps for an active completed object presentation", async () => {
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", () => {});
  const engine = await proceduralEngine("crane");
  const host = document.createElement("div");
  host.dataset.scenePresentation = "object";
  const controller = engine.create(host,
    { progress: 3, sceneId: "crane", checkpoint: () => {} },
    { active: true, reducedMotion: false, signal: new AbortController().signal, ready() {}, failed() {} });
  const tap = vi.fn(() => true);
  fixture.instance.tapPreview = tap;
  expect(controller.tapPreview?.()).toBe(true);
  controller.setActive(false);
  expect(controller.tapPreview?.()).toBe(false);
  controller.setActive(true);
  delete host.dataset.scenePresentation;
  expect(controller.tapPreview?.()).toBe(false);
  host.dataset.scenePresentation = "object";
  controller.dispose();
  expect(controller.tapPreview?.()).toBe(false);
  expect(tap).toHaveBeenCalledOnce();
});
it("keeps real gesture elapsed time when decorative motion is reduced", async () => {
  let callback: FrameRequestCallback = () => {};
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => {
    callback = fn;
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", () => {});
  const engine = await proceduralEngine("theravada-water");
  const host = document.createElement("div");
  const controller = engine.create(
    host,
    { progress: 0, sceneId: "water", checkpoint: () => {} },
    {
      active: true,
      reducedMotion: true,
      signal: new AbortController().signal,
      ready: () => {},
      failed: () => {},
    },
  );
  const overlay = fixture.context.overlay as HTMLElement;
  overlay.setPointerCapture = () => {};
  for (const [type, y] of [
    ["pointerdown", 200],
    ["pointermove", 100],
  ] as const) {
    const event = new Event(type);
    Object.assign(event, { clientY: y, pointerId: 1 });
    overlay.dispatchEvent(event);
  }
  const start = performance.now();
  for (let i = 1; i <= 10; i++) callback(start + i * 50);
  expect(fixture.progress).toBe(1);
  controller.dispose();
});
it("forwards App sound/haptics feedback to the scene context", async () => {
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", () => {});
  const engine = await proceduralEngine("furin-wind-chime");
  const prepareFeedback = vi.fn(),
    haptic = vi.fn();
  let sound = true;
  const controller = engine.create(
    document.createElement("div"),
    {
      progress: 0,
      sceneId: "furin",
      checkpoint: () => {},
      prepareFeedback,
      haptic,
      isSoundEnabled: () => sound,
    },
    {
      active: true,
      reducedMotion: false,
      signal: new AbortController().signal,
      ready: () => {},
      failed: () => {},
    },
  );
  fixture.context.prepareFeedback();
  fixture.context.haptic();
  fixture.context.haptic("light");
  fixture.context.haptic("medium");
  fixture.context.haptic("heavy");
  expect(prepareFeedback).toHaveBeenCalledOnce();
  expect(haptic.mock.calls).toEqual([[], ["light"], ["medium"], ["heavy"]]);
  expect(fixture.context.isSoundEnabled()).toBe(true);
  sound = false;
  expect(fixture.context.isSoundEnabled()).toBe(false);
  controller.dispose();
});
it("hands the scene the App's saveWish, so its wish box can keep a line", async () => {
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", () => {});
  const engine = await proceduralEngine("crane");
  const saveWish = vi.fn();
  const controller = engine.create(
    document.createElement("div"),
    { progress: 0, sceneId: "crane", checkpoint: () => {}, saveWish },
    {
      active: true,
      reducedMotion: false,
      signal: new AbortController().signal,
      ready: () => {},
      failed: () => {},
    },
  );
  fixture.context.saveWish("愿家人平安");
  expect(saveWish).toHaveBeenCalledWith("愿家人平安");
  controller.dispose();
});
it("defers scene-owned text boxes without skipping the ritual or saving a draft", async () => {
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", () => {});
  const saveWish = vi.fn();
  const engine = await proceduralEngine("crane");
  const controller = engine.create(document.createElement("div"),
    { progress: 0, sceneId: "crane", checkpoint: () => {}, saveWish, deferWishWriting: true },
    { active: true, reducedMotion: false, signal: new AbortController().signal, ready() {}, failed() {} });
  const slot = document.createElement("div");
  const writer = fixture.context.gestures.createWishWrite({ onSubmit: saveWish });
  writer.mount(slot, {});
  writer.setEnabled(true);
  writer.update(.05);
  expect(slot.querySelector("input, form, button")).toBeNull();
  expect(saveWish).not.toHaveBeenCalled();
  writer.dispose();
  controller.dispose();
});
it("tells the scene which stage the App paints behind its canvas", async () => {
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", () => {});
  const engine = await proceduralEngine("lantern");
  const controller = engine.create(
    document.createElement("div"),
    { progress: 0, sceneId: "lantern", checkpoint: () => {}, stage: "night" },
    {
      active: true,
      reducedMotion: false,
      signal: new AbortController().signal,
      ready: () => {},
      failed: () => {},
    },
  );
  expect(fixture.context.stage).toBe("night");
  controller.dispose();
});

it("passes an explicit returning visit to the scene without creating a second wish", async () => {
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", () => {});
  const engine = await proceduralEngine("daruma-eye-painting");
  const controller = engine.create(document.createElement("div"),
    { progress: 0, sceneId: "daruma-eye-painting", checkpoint: () => {}, returning: true },
    { active: true, reducedMotion: false, signal: new AbortController().signal, ready() {}, failed() {} });
  expect(fixture.context.returning).toBe(true);
  expect(fixture.context.saveWish).toBeUndefined();
  controller.dispose();
});

it("stages browser WebGL mounts across frames so the curtain paints first and aborts cleanly if closed early", async () => {
  vi.useFakeTimers();
  const rafQueue: FrameRequestCallback[] = [];
  vi.stubGlobal("WebGL2RenderingContext", class WebGL2RenderingContext {});
  vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)" });
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    rafQueue.push(cb);
    return rafQueue.length;
  });
  vi.stubGlobal("cancelAnimationFrame", () => {});

  const flushFrame = async () => {
    const batch = rafQueue.splice(0);
    batch.forEach(fn => fn(performance.now()));
    await vi.advanceTimersByTimeAsync(1);
  };

  fixture.instance = undefined;
  const ready = vi.fn();
  const engine = await proceduralEngine("daruma-eye-painting");
  const host = document.createElement("div");
  const controller = engine.create(
    host,
    { progress: 0, sceneId: "daruma-eye-painting", checkpoint: () => {} },
    { active: true, reducedMotion: false, signal: new AbortController().signal, ready, failed() {} },
  );

  // Immediately after create(): canvas + inert overlay are in DOM for curtain layout, but heavy create() hasn't blocked paint.
  expect(host.querySelector(".scene-canvas")).not.toBeNull();
  expect((host.querySelector(".scene-overlay-host") as HTMLElement).inert).toBe(true);
  expect(fixture.instance).toBeUndefined();
  expect(ready).not.toHaveBeenCalled();

  // Step through staged frames until ready.
  await flushFrame();
  expect(fixture.instance).toBeDefined();
  expect(ready).not.toHaveBeenCalled();

  await flushFrame();
  await flushFrame();
  expect(ready).toHaveBeenCalledOnce();
  expect((host.querySelector(".scene-overlay-host") as HTMLElement).inert).toBe(false);
  controller.dispose();

  // Early disposal before Frame 1 completes must skip scene construction entirely.
  fixture.instance = undefined;
  const earlyReady = vi.fn();
  const earlyHost = document.createElement("div");
  const earlyCtrl = engine.create(
    earlyHost,
    { progress: 0, sceneId: "daruma-eye-painting", checkpoint: () => {} },
    { active: true, reducedMotion: false, signal: new AbortController().signal, ready: earlyReady, failed() {} },
  );
  earlyCtrl.dispose();
  await flushFrame();
  await flushFrame();
  expect(fixture.instance).toBeUndefined();
  expect(earlyReady).not.toHaveBeenCalled();
  vi.useRealTimers();
});
