import { runLimited } from './batch';

describe('runLimited', () => {
  it('houdt de volgorde aan en vangt fouten per item af', async () => {
    const results = await runLimited([1, 2, 3], 2, async n => {
      if (n === 2) throw new Error('mis');
      return n * 10;
    });
    expect(results.map(r => r.status)).toEqual(['fulfilled', 'rejected', 'fulfilled']);
    expect(results[0]).toEqual({ status: 'fulfilled', value: 10 });
  });

  it('draait nooit meer dan het maximum tegelijk', async () => {
    let running = 0;
    let max = 0;
    const progress: number[] = [];
    await runLimited(
      [1, 2, 3, 4, 5, 6],
      2,
      async () => {
        running++;
        max = Math.max(max, running);
        await new Promise(r => setTimeout(r, 5));
        running--;
      },
      done => progress.push(done),
    );
    expect(max).toBe(2);
    expect(progress).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('werkt met een lege lijst', async () => {
    expect(await runLimited([], 5, async () => 1)).toEqual([]);
  });
});
