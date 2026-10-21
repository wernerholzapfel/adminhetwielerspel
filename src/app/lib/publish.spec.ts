import { publishStage, PublishError, PublishStep } from './publish';

const noSleep = () => Promise.resolve();

describe('publishStage', () => {
  it('doorloopt de stappen in volgorde en wacht op alle uitslagregels', async () => {
    const calls: string[] = [];
    const counts = [0, 12, 20];
    const steps: PublishStep[] = [];

    await publishStage(
      {
        save: async () => calls.push('save'),
        count: async () => {
          calls.push('count');
          return counts.shift() ?? 20;
        },
        score: async () => calls.push('score'),
        cache: async () => calls.push('cache'),
        notify: async () => calls.push('notify'),
      },
      { expected: 20, sleep: noSleep },
      step => steps.push(step),
    );

    expect(calls).toEqual(['save', 'count', 'count', 'count', 'score', 'cache', 'notify']);
    expect(steps).toEqual(['save', 'wait', 'score', 'cache', 'notify']);
  });

  it('slaat de notificatie over als die niet gevraagd is', async () => {
    const calls: string[] = [];
    await publishStage(
      {
        save: async () => calls.push('save'),
        count: async () => 20,
        score: async () => calls.push('score'),
        cache: async () => calls.push('cache'),
      },
      { expected: 20, sleep: noSleep },
    );
    expect(calls).toEqual(['save', 'score', 'cache']);
  });

  it('stopt met de stap waarop het misging', async () => {
    const score = vi.fn();
    const result = publishStage(
      {
        save: async () => undefined,
        count: async () => 5,
        score,
        cache: async () => undefined,
      },
      { expected: 20, maxPolls: 3, sleep: noSleep },
    );
    await expect(result).rejects.toBeInstanceOf(PublishError);
    await expect(result).rejects.toMatchObject({ step: 'wait' });
    expect(score).not.toHaveBeenCalled();
  });
});
