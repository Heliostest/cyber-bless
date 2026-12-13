import { useId, useSyncExternalStore } from 'react';
import { message } from '@wbr/i18n';
import { interactionVariant, setInteractionVariant, subscribeInteractionVariant } from '@wbr/shared/interaction-variant';

export function InteractionDebugControls() {
  const variant = useSyncExternalStore(subscribeInteractionVariant, interactionVariant, interactionVariant);
  const title = useId(), help = useId();
  return <section className="interaction-debug-controls">
    <strong id={title}>{message('developer.interaction.title')}</strong>
    <div role="group" aria-labelledby={title} aria-describedby={help}>
      <button type="button" aria-pressed={variant === 'A'} onClick={() => setInteractionVariant('A')}>
        {message('developer.interaction.current')}
      </button>
      <button type="button" aria-pressed={variant === 'B'} onClick={() => setInteractionVariant('B')}>
        {message('developer.interaction.improved')}
      </button>
    </div>
    <p id={help}>{message('developer.interaction.help')}</p>
  </section>;
}
