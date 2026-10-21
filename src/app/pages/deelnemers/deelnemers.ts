import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ApiService } from '../../core/api.service';
import { PredictionState } from '../../core/models';
import { TourStore } from '../../data/tour.store';
import { normalize } from '../../lib/rider-match';

/** Spelregels voor een compleet team (zoals in de app): 11 renners, 4 rollen, max. 800 punten. */
export function isComplete(p: PredictionState): boolean {
  const n = (v: string | null) => parseInt(v ?? '0', 10) || 0;
  return (
    n(p.renners) === 11 &&
    n(p.meesterknecht) === 1 &&
    n(p.beschermderenner) === 1 &&
    n(p.waterdrager) === 1 &&
    n(p.joker) === 1 &&
    n(p.waardeJoker) === 10 &&
    n(p.waardeBeschermderenner) === n(p.waardeMeesterknecht) &&
    n(p.totaalRenners) === 15 &&
    n(p.waardeRenners) <= 800
  );
}

@Component({
  selector: 'app-deelnemers',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="adm-page">
      <header class="adm-head">
        <div>
          <div class="adm-eyebrow">Inschrijvingen</div>
          <h1 class="adm-title">Deelnemers</h1>
          <div class="adm-lead">{{ rows().length }} deelnemers · {{ completeCount() }} compleet · {{ rows().length - completeCount() }} incompleet</div>
        </div>
        <div class="adm-actions">
          <input class="adm-input" type="search" placeholder="Zoek deelnemer…" aria-label="Zoek deelnemer" [value]="query()" (input)="query.set($any($event.target).value)" />
          <div class="hws-seg" role="group" aria-label="Filter">
            <button type="button" [attr.aria-pressed]="!onlyIncomplete()" (click)="onlyIncomplete.set(false)">Alle</button>
            <button type="button" [attr.aria-pressed]="onlyIncomplete()" (click)="onlyIncomplete.set(true)">Incompleet</button>
          </div>
        </div>
      </header>

      <section class="adm-card adm-card--flush">
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead>
              <tr>
                <th>Deelnemer</th><th>Team</th><th>Renners</th><th>Rollen</th><th>Waarde</th><th>Status</th>
              </tr>
            </thead>
            <tbody>
              @for (p of visible(); track p.id) {
                <tr [class.is-warn]="!p.complete">
                  <td><strong>{{ p.displayName }}</strong></td>
                  <td>{{ p.teamName }}</td>
                  <td>{{ p.renners }}/11</td>
                  <td>{{ p.roles }}/4</td>
                  <td>{{ p.waardeRenners ?? 0 }}/800</td>
                  <td>
                    <span class="adm-chip" [class.adm-chip--done]="p.complete" [class.adm-chip--busy]="!p.complete">
                      {{ p.complete ? 'Compleet' : 'Incompleet' }}
                    </span>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="6" class="adm-muted">{{ state.isLoading() ? 'Laden…' : 'Geen deelnemers' }}</td></tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `,
})
export class DeelnemersPage {
  private readonly api = inject(ApiService);
  private readonly tours = inject(TourStore);

  protected readonly query = signal('');
  protected readonly onlyIncomplete = signal(false);

  protected readonly state = rxResource({
    params: () => this.tours.tourId(),
    stream: ({ params }) => this.api.predictionState(params),
    defaultValue: [],
  });

  protected readonly rows = computed(() =>
    this.state.value().map(p => ({
      ...p,
      complete: isComplete(p),
      roles: ['meesterknecht', 'beschermderenner', 'waterdrager', 'joker'].filter(
        k => parseInt(p[k as keyof PredictionState] ?? '0', 10) >= 1,
      ).length,
    })),
  );
  protected readonly completeCount = computed(() => this.rows().filter(r => r.complete).length);

  protected readonly visible = computed(() => {
    const q = normalize(this.query());
    return this.rows()
      .filter(r => !this.onlyIncomplete() || !r.complete)
      .filter(r => !q || normalize(`${r.displayName} ${r.teamName}`).includes(q))
      .sort((a, b) => Number(a.complete) - Number(b.complete) || a.displayName.localeCompare(b.displayName));
  });
}
