import { addDays, generateStages, parseRestDays, restDaysBetween } from './stage-generator';

describe('stage-generator', () => {
  it('telt dagen op over maandgrenzen en zomertijd heen', () => {
    expect(addDays('2027-07-31', 1)).toBe('2027-08-01');
    expect(addDays('2027-03-27', 2)).toBe('2027-03-29');
  });

  it('leest rustdagen uit vrije tekst', () => {
    expect(parseRestDays('15, 9')).toEqual([9, 15]);
    expect(parseRestDays('9 15 9')).toEqual([9, 15]);
    expect(parseRestDays('')).toEqual([]);
  });

  it('maakt 21 etappes met twee rustdagen', () => {
    const stages = generateStages('2027-07-03', 21, [9, 15]);
    expect(stages).toHaveLength(21);
    expect(stages[0]).toEqual({ etappeNumber: 1, date: '2027-07-03' });
    expect(stages[8].date).toBe('2027-07-11');
    expect(stages[9].date).toBe('2027-07-13');
    expect(stages[15].date).toBe('2027-07-20');
    expect(stages[20].date).toBe('2027-07-25');
  });

  it('vindt de rustdagen terug uit de datums', () => {
    const dates = generateStages('2027-07-03', 21, [9, 15]).map(s => s.date);
    expect([...restDaysBetween(dates)]).toEqual(['2027-07-12', '2027-07-19']);
  });
});
