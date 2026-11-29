// @vitest-environment jsdom
import { createElement as h } from "react";
import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { renderUI } from "./dom-test-utils";
import { SceneStageCard } from "./scene-stage-card";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it("displays the bundled scene illustration curtain before ready and unveils smoothly once ready", async () => {
  vi.useFakeTimers();
  const ui = renderUI(
    h(
      SceneStageCard,
      {
        sceneId: "tanzaku-tanabata",
        stage: "day",
        intention: h("aside", { className: "scene-intention" }, "Intention copy"),
      },
      h(
        "div",
        { className: "library-scene-stage", "data-scene": "tanzaku-tanabata" },
        h("canvas", { className: "scene-canvas", "data-environment": "garden" }),
      ),
    ),
  );

  const curtain = ui.host.querySelector<HTMLElement>(".scene-stage-curtain")!;
  const stage = ui.host.querySelector<HTMLElement>(".library-scene-stage")!;
  const canvas = stage.querySelector<HTMLElement>(".scene-canvas")!;
  const intention = ui.host.querySelector<HTMLElement>(".scene-intention")!;

  expect(curtain).not.toBeNull();
  expect(curtain.dataset.unveiled).toBe("false");
  expect(curtain.getAttribute("aria-hidden")).toBe("true");
  expect(curtain.querySelector(".scene-icon")).not.toBeNull();
  expect(curtain.querySelector(".scene-stage-curtain-tray")).not.toBeNull();
  // Preserve sibling contract: .library-scene-stage directly precedes .scene-intention.
  expect(intention.parentElement?.className).toBe("scene-stage-card");
  expect(intention.previousElementSibling).toBe(stage);

  // First frame ready while outdoor environment trees are still pending: briefly holds up to 130ms or until environmentReady.
  await act(async () => {
    stage.dataset.ready = "true";
    await Promise.resolve();
  });
  expect(curtain.dataset.unveiled).toBe("false");

  // As soon as environmentReady arrives, curtain unveils immediately without waiting out the fallback timer.
  await act(async () => {
    canvas.dataset.environmentReady = "true";
    await Promise.resolve();
  });
  expect(curtain.dataset.unveiled).toBe("true");
  ui.unmount();
});

it("unveils within the 130ms cap even if async environment assets take longer, and omits tray skeleton for woodfish", async () => {
  vi.useFakeTimers();
  const ui = renderUI(
    h(
      SceneStageCard,
      { sceneId: "woodfish", stage: "day" },
      h(
        "div",
        { className: "library-scene-stage", "data-ready": "true" },
        h("canvas", { className: "scene-canvas", "data-environment": "veranda" }),
      ),
    ),
  );

  const curtain = ui.host.querySelector<HTMLElement>(".scene-stage-curtain")!;
  expect(curtain.querySelector(".scene-stage-curtain-tray")).toBeNull();
  expect(curtain.dataset.unveiled).toBe("false");

  await act(async () => {
    vi.advanceTimersByTime(140);
  });
  expect(curtain.dataset.unveiled).toBe("true");
  ui.unmount();
});
