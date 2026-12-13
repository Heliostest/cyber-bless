import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { interactionVariant, subscribeInteractionVariant } from "@wbr/shared/interaction-variant";
import { SceneBadge } from "./scene-icons";

type SceneStageCardProps = {
  children: ReactNode;
  intention?: ReactNode;
  sceneId?: string;
  stage?: "day" | "night";
  reducedMotion?: boolean;
};

export function SceneStageCard(props: SceneStageCardProps) {
  const variant = useSyncExternalStore(subscribeInteractionVariant, interactionVariant, interactionVariant);
  // Recreate the engine and its loading curtain without restarting the visit or losing its checkpoint.
  return <SceneStage key={variant} {...props} />;
}

/** Keep page copy inside the card without adding React children to an engine-owned host. */
function SceneStage({
  children,
  intention,
  sceneId,
  stage = "day",
  reducedMotion = false,
}: SceneStageCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [unveiled, setUnveiled] = useState(!sceneId);

  useEffect(() => {
    if (!sceneId) {
      setUnveiled(true);
      return;
    }
    setUnveiled(false);
    const card = cardRef.current;
    if (!card) return;
    let disposed = false;
    let fallbackTimer: ReturnType<typeof setTimeout> | undefined;
    const reveal = () => {
      if (disposed) return;
      if (fallbackTimer !== undefined) {
        clearTimeout(fallbackTimer);
        fallbackTimer = undefined;
      }
      setUnveiled(true);
    };
    const check = () => {
      if (disposed) return;
      const host = card.querySelector<HTMLElement>(":scope > .library-scene-stage");
      if (host?.dataset.ready !== "true") return;
      if (reducedMotion) {
        reveal();
        return;
      }
      const canvas = host.querySelector<HTMLElement>(".scene-canvas");
      const hasPendingEnvironment =
        !!canvas?.dataset.environment && canvas.dataset.environmentReady !== "true";
      if (!hasPendingEnvironment) {
        reveal();
        return;
      }
      if (fallbackTimer === undefined) {
        fallbackTimer = setTimeout(reveal, 130);
      }
    };
    check();
    const observer =
      typeof MutationObserver === "function" ? new MutationObserver(check) : undefined;
    observer?.observe(card, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-ready", "data-environment", "data-environment-ready"],
    });
    return () => {
      disposed = true;
      if (fallbackTimer !== undefined) clearTimeout(fallbackTimer);
      observer?.disconnect();
    };
  }, [sceneId, reducedMotion]);

  return (
    <div className="scene-stage-card" ref={cardRef}>
      {sceneId && (
        <div
          className="scene-stage-curtain"
          data-stage={stage}
          data-unveiled={unveiled ? "true" : "false"}
          data-reduced-motion={reducedMotion ? "true" : undefined}
          aria-hidden="true"
        >
          <div className="scene-stage-curtain-sky">
            <div className="scene-stage-curtain-emblem">
              <SceneBadge id={sceneId} />
            </div>
          </div>
          {sceneId !== "woodfish" && (
            <div className="scene-stage-curtain-tray">
              <div className="scene-stage-curtain-dots">
                <span />
                <span />
                <span />
              </div>
              <div className="scene-stage-curtain-lines">
                <span className="scene-stage-curtain-line scene-stage-curtain-line--title" />
                <span className="scene-stage-curtain-line scene-stage-curtain-line--body" />
              </div>
            </div>
          )}
        </div>
      )}
      {children}
      {intention ?? <aside className="scene-intention" aria-hidden="true" />}
    </div>
  );
}
