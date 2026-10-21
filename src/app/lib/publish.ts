export type PublishStep = 'save' | 'wait' | 'score' | 'cache' | 'notify';

export interface PublishActions {
  save: () => Promise<unknown>;
  /** Aantal opgeslagen uitslagregels voor de etappe. */
  count: () => Promise<number>;
  score: () => Promise<unknown>;
  cache: () => Promise<unknown>;
  notify?: () => Promise<unknown>;
}

export interface PublishOptions {
  expected: number;
  pollMs?: number;
  maxPolls?: number;
  sleep?: (ms: number) => Promise<void>;
}

export class PublishError extends Error {
  constructor(
    readonly step: PublishStep,
    override readonly cause: unknown,
  ) {
    super(`Publiceren mislukt bij stap "${step}"`);
  }
}

const defaultSleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

/**
 * Uitslag opslaan → wachten tot alle regels er zijn → punten berekenen → cache legen → (notificatie).
 * Het wachten is nodig omdat de API de uitslagregels op de achtergrond wegschrijft
 * (`forEach(async …)` in stageclassification.service) en al antwoordt voordat ze er zijn.
 */
export async function publishStage(
  actions: PublishActions,
  options: PublishOptions,
  onStep: (step: PublishStep) => void = () => undefined,
): Promise<void> {
  const { expected, pollMs = 1000, maxPolls = 20, sleep = defaultSleep } = options;

  const run = async <T>(step: PublishStep, fn: () => Promise<T>): Promise<T> => {
    onStep(step);
    try {
      return await fn();
    } catch (err) {
      throw new PublishError(step, err);
    }
  };

  await run('save', actions.save);
  await run('wait', async () => {
    for (let i = 0; i < maxPolls; i++) {
      if ((await actions.count()) >= expected) return;
      await sleep(pollMs);
    }
    throw new Error(`Na ${maxPolls} pogingen nog geen ${expected} uitslagregels`);
  });
  await run('score', actions.score);
  await run('cache', actions.cache);
  if (actions.notify) {
    await run('notify', actions.notify);
  }
}
