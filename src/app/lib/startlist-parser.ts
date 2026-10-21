export interface StartlistEntry {
  /** Ploegnaam zoals in de tekst (kop boven de renners, of een kolom). */
  teamName: string | null;
  bib: number | null;
  name: string;
}

const RIDER_LINE = /^(\d{1,3})[.)]?\s+(.+)$/;

function titleCase(word: string): string {
  return word
    .toLowerCase()
    .replace(/(^|[-'’])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase());
}

/**
 * Splitst een startlijstnaam in voor- en achternaam. Woorden in hoofdletters vormen de achternaam
 * ("VAN DER POEL Mathieu"); zonder hoofdletterwoorden is het laatste woord de achternaam.
 */
export function splitName(name: string): { firstName: string; surName: string } {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const isUpper = (w: string) => w === w.toUpperCase() && w !== w.toLowerCase();
  const upper = words.filter(isUpper);
  if (upper.length && upper.length < words.length) {
    const sur = upper.map(titleCase);
    // Tussenvoegsels klein, zoals in de database ("van Aert").
    const particles = new Set(['van', 'der', 'den', 'de', 'la', 'le', 'du', 'del', 'di', 'da', 'ten', 'ter']);
    return {
      firstName: words.filter(w => !isUpper(w)).join(' '),
      surName: sur.map((w, i) => (i < sur.length - 1 && particles.has(w.toLowerCase()) ? w.toLowerCase() : w)).join(' '),
    };
  }
  return { firstName: words.slice(0, -1).join(' '), surName: words.at(-1) ?? '' };
}

/** Haalt "(NED)", leeftijden en losse cijfers achter een naam weg. */
function cleanName(raw: string): string {
  return raw
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\d+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Leest een geplakte startlijst. Ondersteunt:
 * - ploegnaam op een eigen regel, daaronder "1 POGAČAR Tadej" (zoals op de meeste startlijsten);
 * - tabellen (tabs): rugnummer, naam en ploeg in kolommen.
 */
export function parseStartlist(text: string): StartlistEntry[] {
  const entries: StartlistEntry[] = [];
  let team: string | null = null;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    const cells = line.split('\t').map(c => c.trim()).filter(Boolean);
    if (cells.length >= 2) {
      const bibCell = cells.find(c => /^\d{1,3}$/.test(c));
      const textCells = cells.filter(c => /[a-zA-ZÀ-ɏ]/.test(c));
      if (bibCell && textCells.length) {
        entries.push({
          bib: Number(bibCell),
          name: cleanName(textCells[0]),
          teamName: textCells[1] ?? team,
        });
        continue;
      }
    }

    const rider = RIDER_LINE.exec(line);
    if (rider) {
      const name = cleanName(rider[2]);
      if (name) entries.push({ teamName: team, bib: Number(rider[1]), name });
      continue;
    }

    if (/[a-zA-Z]/.test(line)) {
      team = line;
    }
  }
  return entries;
}
