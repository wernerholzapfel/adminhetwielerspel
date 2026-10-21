import { parseStartlist, splitName } from './startlist-parser';

describe('splitName', () => {
  it('neemt de woorden in hoofdletters als achternaam', () => {
    expect(splitName('PIGANZOLI Davide')).toEqual({ firstName: 'Davide', surName: 'Piganzoli' });
    expect(splitName('VAN DER POEL Mathieu')).toEqual({ firstName: 'Mathieu', surName: 'van der Poel' });
    expect(splitName("O'CONNOR Ben")).toEqual({ firstName: 'Ben', surName: "O'Connor" });
  });

  it('valt terug op het laatste woord', () => {
    expect(splitName('Tadej Pogačar')).toEqual({ firstName: 'Tadej', surName: 'Pogačar' });
  });
});

describe('parseStartlist', () => {
  it('leest ploegkoppen met genummerde renners eronder', () => {
    const text = `
UAE TEAM EMIRATES XRG
1 POGAČAR Tadej
2. ALMEIDA João (POR)

TEAM VISMA | LEASE A BIKE
11) VINGEGAARD Jonas
12 VAN AERT Wout 31
`;
    expect(parseStartlist(text)).toEqual([
      { teamName: 'UAE TEAM EMIRATES XRG', bib: 1, name: 'POGAČAR Tadej' },
      { teamName: 'UAE TEAM EMIRATES XRG', bib: 2, name: 'ALMEIDA João' },
      { teamName: 'TEAM VISMA | LEASE A BIKE', bib: 11, name: 'VINGEGAARD Jonas' },
      { teamName: 'TEAM VISMA | LEASE A BIKE', bib: 12, name: 'VAN AERT Wout' },
    ]);
  });

  it('leest tabellen met tabs', () => {
    const text = '1\tPOGAČAR Tadej\tUAE Team Emirates XRG\n11\tVINGEGAARD Jonas\tTeam Visma | Lease a Bike';
    expect(parseStartlist(text)).toEqual([
      { teamName: 'UAE Team Emirates XRG', bib: 1, name: 'POGAČAR Tadej' },
      { teamName: 'Team Visma | Lease a Bike', bib: 11, name: 'VINGEGAARD Jonas' },
    ]);
  });

  it('geeft een lege lijst bij lege invoer', () => {
    expect(parseStartlist('  \n ')).toEqual([]);
  });
});
