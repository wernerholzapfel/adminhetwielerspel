import { computed, inject, Injectable } from '@angular/core';
import { TourStore } from './tour.store';

/** De waardes die een renner kan hebben, van hoog naar laag (toetsen 1–9, 0 en -). */
export const RIDER_VALUES = [200, 150, 120, 85, 65, 55, 40, 35, 25, 15, 10] as const;
export const RIDERS_PER_TEAM = 8;
export const STAGES_PER_TOUR = 21;

export type StepState = 'done' | 'current' | 'todo';

export interface SetupStep {
  key: 'ronde' | 'ploegen' | 'renners' | 'etappes' | 'inschrijving';
  title: string;
  detail: string;
  route: string;
  done: boolean;
  state: StepState;
}

export interface Blocker {
  text: string;
  count: string;
  route: string;
}

export function hasValue(waarde: number | null | undefined): boolean {
  return (RIDER_VALUES as readonly number[]).includes(waarde ?? 0);
}

/** Hoe ver de ronde klaargezet is: per stap klaar of niet, en wat er nog ontbreekt. */
@Injectable({ providedIn: 'root' })
export class SetupStore {
  private readonly tours = inject(TourStore);

  readonly loading = computed(
    () => this.tours.teams.isLoading() || this.tours.etappes.isLoading() || this.tours.headlines.isLoading(),
  );

  private readonly counts = computed(() => {
    const teams = this.tours.teams.value();
    const riders = this.tours.tourRiders();
    const etappes = this.tours.etappes.value();
    return {
      teams: teams.length,
      completeTeams: teams.filter(t => (t.tourRiders?.length ?? 0) >= RIDERS_PER_TEAM).length,
      incompleteTeams: teams.filter(t => (t.tourRiders?.length ?? 0) < RIDERS_PER_TEAM).length,
      riders: riders.length,
      withoutValue: riders.filter(r => !hasValue(r.waarde)).length,
      etappes: etappes.length,
      unnamedEtappes: etappes.filter(e => !e.etappeName?.trim()).length,
      activeHeadlines: this.tours.headlines.value().filter(h => h.isActive).length,
    };
  });

  readonly steps = computed<SetupStep[]>(() => {
    const tour = this.tours.tour();
    const c = this.counts();
    const raw: Omit<SetupStep, 'state'>[] = [
      {
        key: 'ronde',
        title: 'Ronde',
        route: '/ronde',
        done: !!tour?.deadline,
        detail: tour?.deadline ? 'Naam, data en deadline ingevuld' : 'Deadline voor de inschrijving ontbreekt',
      },
      {
        key: 'ploegen',
        title: 'Ploegen',
        route: '/ploegen',
        done: c.teams > 0,
        detail: c.teams ? `${c.teams} ploegen gekoppeld` : 'Nog geen ploegen gekoppeld',
      },
      {
        key: 'renners',
        title: 'Renners en waardes',
        route: '/renners',
        done: c.teams > 0 && c.incompleteTeams === 0 && c.withoutValue === 0,
        detail: `${c.riders} van ${c.teams * RIDERS_PER_TEAM} renners · ${c.completeTeams} van ${c.teams} ploegen compleet`,
      },
      {
        key: 'etappes',
        title: 'Etappes',
        route: '/etappes',
        done: c.etappes >= STAGES_PER_TOUR && c.unnamedEtappes === 0,
        detail: c.etappes ? `${c.etappes} etappes` : `Nog geen etappes. Maak er ${STAGES_PER_TOUR} in één keer aan.`,
      },
      {
        key: 'inschrijving',
        title: 'Inschrijving openen',
        route: '/ronde',
        done: !!tour?.isActive && c.activeHeadlines > 0,
        detail: tour?.isActive
          ? c.activeHeadlines
            ? 'Ronde staat open in de app'
            : 'Ronde staat open, maar zonder headline'
          : 'Headline plaatsen en de ronde actief zetten',
      },
    ];
    const current = raw.findIndex(s => !s.done);
    return raw.map((s, i) => ({ ...s, state: s.done ? 'done' : i === current ? 'current' : 'todo' }));
  });

  readonly doneCount = computed(() => this.steps().filter(s => s.done).length);

  /** Alles klaar behalve de laatste stap: dan mag de inschrijving open. */
  readonly readyToOpen = computed(() => this.steps().slice(0, 4).every(s => s.done));

  readonly blockers = computed<Blocker[]>(() => {
    const tour = this.tours.tour();
    const c = this.counts();
    const list: Blocker[] = [];
    if (!tour?.deadline) list.push({ text: 'Deadline inschrijving', count: 'ontbreekt', route: '/ronde' });
    if (!c.teams) list.push({ text: 'Ploegen', count: '0', route: '/ploegen' });
    if (c.incompleteTeams) {
      list.push({ text: `Ploegen met minder dan ${RIDERS_PER_TEAM} renners`, count: `${c.incompleteTeams}`, route: '/renners' });
    }
    if (c.withoutValue) list.push({ text: 'Renners zonder waarde', count: `${c.withoutValue}`, route: '/renners' });
    if (c.etappes < STAGES_PER_TOUR) {
      list.push({ text: 'Etappes', count: `${c.etappes} / ${STAGES_PER_TOUR}`, route: '/etappes' });
    }
    if (c.unnamedEtappes) list.push({ text: 'Etappes zonder naam', count: `${c.unnamedEtappes}`, route: '/etappes' });
    if (!c.activeHeadlines) list.push({ text: 'Headline voor de start', count: 'ontbreekt', route: '/headlines' });
    return list;
  });
}
