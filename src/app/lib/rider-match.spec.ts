import { Rider, Team } from '../core/models';
import { matchRider, matchTeam, normalize, searchRiders } from './rider-match';

const rider = (id: string, firstName: string, surName: string): Rider => ({
  id,
  firstName,
  surName,
  firstNameShort: firstName,
  surNameShort: surName,
  initials: firstName[0],
  nationality: 'nl',
  dateOfBirth: '2000-01-01',
  isActive: true,
});

const riders = [
  rider('1', 'Tadej', 'Pogačar'),
  rider('2', 'Wout', 'van Aert'),
  rider('3', 'Søren', 'Wærenskjold'),
  rider('4', 'João', 'Almeida'),
  rider('5', 'Mathieu', 'van der Poel'),
];

describe('normalize', () => {
  it('haalt accenten en speciale letters weg', () => {
    expect(normalize('POGAČAR Tadej')).toBe('pogacar tadej');
    expect(normalize('Wærenskjold, Søren')).toBe('waerenskjold soren');
  });
});

describe('searchRiders', () => {
  it('vindt op deel van de naam, zonder accenten', () => {
    expect(searchRiders('pogac', riders, r => r).map(r => r.id)).toEqual(['1']);
    expect(searchRiders('van', riders, r => r).map(r => r.id)).toEqual(['2', '5']);
    expect(searchRiders('van aert', riders, r => r).map(r => r.id)).toEqual(['2']);
  });

  it('geeft niets onder de twee tekens', () => {
    expect(searchRiders('v', riders, r => r)).toEqual([]);
  });
});

describe('matchRider', () => {
  it('herkent de startlijstvorm ACHTERNAAM Voornaam', () => {
    expect(matchRider('POGAČAR Tadej', riders)).toEqual({ kind: 'exact', rider: riders[0] });
    expect(matchRider('VAN AERT Wout', riders)).toEqual({ kind: 'exact', rider: riders[1] });
    expect(matchRider('VAN DER POEL Mathieu', riders)).toEqual({ kind: 'exact', rider: riders[4] });
  });

  it('herkent ook Voornaam Achternaam', () => {
    expect(matchRider('Søren Wærenskjold', riders)).toEqual({ kind: 'exact', rider: riders[2] });
  });

  it('twijfelt bij een andere schrijfwijze van de voornaam', () => {
    expect(matchRider('ALMEIDA Joao Pedro', riders)).toEqual({ kind: 'fuzzy', candidates: [riders[3]] });
  });

  it('geeft niets bij een onbekende renner', () => {
    expect(matchRider('PIGANZOLI Davide', riders)).toEqual({ kind: 'none' });
  });
});

describe('matchTeam', () => {
  const team = (id: string, teamName: string, teamAbbreviation: string): Team => ({
    id,
    teamName,
    teamNameShort: teamName,
    teamAbbreviation,
    country: 'NED',
  });
  const teams = [
    team('a', 'Team Visma | Lease a Bike', 'TVL'),
    team('b', 'UAE Team Emirates XRG', 'UAD'),
    team('c', 'Lidl - Trek', 'LTK'),
  ];

  it('koppelt op naam, ook in hoofdletters', () => {
    expect(matchTeam('TEAM VISMA | LEASE A BIKE', teams)?.id).toBe('a');
    expect(matchTeam('Lidl-Trek', teams)?.id).toBe('c');
  });

  it('koppelt op afkorting en op een deel van de naam', () => {
    expect(matchTeam('UAD', teams)?.id).toBe('b');
    expect(matchTeam('UAE Team Emirates', teams)?.id).toBe('b');
  });

  it('geeft null als niets lijkt', () => {
    expect(matchTeam('Cofidis', teams)).toBeNull();
  });
});
