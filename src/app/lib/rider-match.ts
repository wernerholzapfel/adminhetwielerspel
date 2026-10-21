import { Rider, Team } from '../core/models';

/** Letters die NFD niet ontleedt, zoals in Wærenskjold, Kwiatkowski (ł) of Đurić. */
const SPECIAL: Record<string, string> = { ø: 'o', æ: 'ae', å: 'a', ß: 'ss', ł: 'l', đ: 'd', œ: 'oe', þ: 'th' };

/** Kleine letters, zonder accenten en leestekens, losse spaties. "VAN AERT Wout" → "van aert wout". */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[øæåßłđœþ]/g, ch => SPECIAL[ch])
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function tokens(text: string): string[] {
  return normalize(text).split(' ').filter(Boolean);
}

export function riderName(rider: Pick<Rider, 'firstName' | 'surName'>): string {
  return `${rider.firstName} ${rider.surName}`;
}

/**
 * Zoeken op naam: elk woord uit de zoekterm moet in een deel van de naam voorkomen.
 * Onder de 2 tekens geeft hij niets terug.
 */
export function searchRiders<T>(term: string, items: readonly T[], getRider: (item: T) => Rider, limit = 8): T[] {
  const words = tokens(term);
  if (normalize(term).length < 2) return [];
  return items
    .filter(item => {
      const name = tokens(riderName(getRider(item)));
      return words.every(w => name.some(n => n.includes(w)));
    })
    .slice(0, limit);
}

export type RiderMatch =
  | { kind: 'exact'; rider: Rider }
  | { kind: 'fuzzy'; candidates: Rider[] }
  | { kind: 'none' };

/**
 * Zoekt een renner bij een naam uit een startlijst, in welke volgorde dan ook ("POGAČAR Tadej" of "Tadej Pogačar").
 * Exact: precies dezelfde woorden. Twijfel: de achternaam klopt en de voornaam begint met dezelfde letter.
 */
export function matchRider(name: string, riders: readonly Rider[]): RiderMatch {
  const key = tokens(name).sort().join(' ');
  if (!key) return { kind: 'none' };

  const exact = riders.filter(r => tokens(riderName(r)).sort().join(' ') === key);
  if (exact.length === 1) return { kind: 'exact', rider: exact[0] };
  if (exact.length > 1) return { kind: 'fuzzy', candidates: exact };

  const words = new Set(tokens(name));
  const candidates = riders.filter(r => {
    const sur = tokens(r.surName);
    const first = tokens(r.firstName)[0] ?? '';
    const restWords = [...words].filter(w => !sur.includes(w));
    return (
      sur.length > 0 &&
      sur.every(w => words.has(w)) &&
      restWords.some(w => w[0] === first[0])
    );
  });
  return candidates.length ? { kind: 'fuzzy', candidates: candidates.slice(0, 5) } : { kind: 'none' };
}

const GENERIC = new Set(['team', 'pro', 'cycling', 'racing', 'the', 'de', 'and']);

/** Koppelt een ploegnaam uit een startlijst aan een ploeg van de ronde (naam, korte naam of afkorting). */
export function matchTeam(header: string, teams: readonly Team[]): Team | null {
  const target = normalize(header);
  if (!target) return null;
  const direct = teams.find(t =>
    [t.teamName, t.teamNameShort, t.teamAbbreviation].some(n => n && normalize(n) === target),
  );
  if (direct) return direct;

  const words = tokens(header).filter(w => !GENERIC.has(w));
  let best: Team | null = null;
  let bestScore = 0;
  for (const team of teams) {
    const teamWords = new Set(tokens(`${team.teamName} ${team.teamNameShort ?? ''}`).filter(w => !GENERIC.has(w)));
    const score = words.filter(w => teamWords.has(w)).length;
    if (score > bestScore) {
      best = team;
      bestScore = score;
    }
  }
  return bestScore > 0 ? best : null;
}
