import { computed, inject, Injectable, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { ApiService } from '../core/api.service';
import { Team, TourRider } from '../core/models';

const STORAGE_KEY = 'hws-admin-tour';

function readStoredId(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/** De ronde waaraan gewerkt wordt, met ploegen, renners, etappes en headlines. */
@Injectable({ providedIn: 'root' })
export class TourStore {
  private readonly api = inject(ApiService);
  private readonly chosenId = signal<string | null>(readStoredId());

  /** Alle rondes, nieuwste eerst. */
  readonly tours = rxResource({
    stream: () => this.api.tours().pipe(map(list => [...list].sort((a, b) => b.startDate.localeCompare(a.startDate)))),
    defaultValue: [],
  });

  /** De gekozen ronde; zonder keuze de actieve, anders de nieuwste. */
  readonly tour = computed(() => {
    const list = this.tours.value();
    return list.find(t => t.id === this.chosenId()) ?? list.find(t => t.isActive) ?? list[0] ?? null;
  });
  readonly tourId = computed(() => this.tour()?.id);

  /** Eerdere rondes, om ploegen en renners van over te nemen. */
  readonly previousTours = computed(() => this.tours.value().filter(t => t.id !== this.tourId()));

  readonly teams = rxResource({
    params: () => this.tourId(),
    stream: ({ params }) => this.api.teamsForTour(params),
    defaultValue: [],
  });

  /** Alle renners van de ronde, met een verwijzing naar hun ploeg. */
  readonly tourRiders = computed<(TourRider & { team: Team })[]>(() =>
    this.teams.value().flatMap(team => (team.tourRiders ?? []).map(tr => ({ ...tr, team }))),
  );

  readonly etappes = rxResource({
    params: () => this.tourId(),
    stream: ({ params }) =>
      this.api.etappes(params).pipe(map(list => [...list].sort((a, b) => a.etappeNumber - b.etappeNumber))),
    defaultValue: [],
  });

  readonly headlines = rxResource({
    params: () => this.tourId(),
    stream: ({ params }) => this.api.headlines(params),
    defaultValue: [],
  });

  select(id: string) {
    this.chosenId.set(id);
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {
      // Zonder opslag onthoudt hij de keuze alleen deze sessie.
    }
  }
}
