import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { ApiService, ScoreKind } from '../../core/api.service';
import { ClassificationEndpoint } from '../../core/models';
import { errorMessage, ToastService } from '../../core/toast.service';
import { TourStore } from '../../data/tour.store';
import { RankedRider, RankingEditor } from '../../shared/ranking-editor';

interface Kind {
  key: ScoreKind;
  label: string;
  endpoint: ClassificationEndpoint;
}

const KINDS: Kind[] = [
  { key: 'algemeen', label: 'Algemeen', endpoint: 'tourclassifications' },
  { key: 'punten', label: 'Punten', endpoint: 'pointsclassifications' },
  { key: 'berg', label: 'Berg', endpoint: 'mountainclassifications' },
  { key: 'jongeren', label: 'Jongeren', endpoint: 'youthclassifications' },
];

const TOP = 20;

/** De vier eindklassementen, na de laatste etappe. */
@Component({
  selector: 'app-klassementen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RankingEditor],
  template: `
    <div class="adm-page">
      <header class="adm-head">
        <div>
          <div class="adm-eyebrow">Na de laatste etappe</div>
          <h1 class="adm-title">Eindklassementen</h1>
          <div class="adm-lead">Vul per klassement de top {{ top }} in en bereken daarna de punten.</div>
        </div>
      </header>

      <div class="hws-seg tabs" role="group" aria-label="Klassement">
        @for (k of kinds; track k.key) {
          <button type="button" [attr.aria-pressed]="kind().key === k.key" (click)="kind.set(k)">{{ k.label }}</button>
        }
      </div>

      <div class="adm-split">
        <section class="main adm-card adm-card--flush" [attr.aria-label]="kind().label + 'klassement'">
          <div class="adm-card-head">
            <h2 class="adm-h2">{{ kind().label }} · {{ entries().length }} ingevuld</h2>
          </div>
          @if (saved.isLoading()) {
            <p class="adm-muted pad">Laden…</p>
          } @else {
            <app-ranking-editor [label]="kind().label + 'klassement'" [(entries)]="entries" [candidates]="candidates()" [max]="top" />
          }
        </section>
        <aside class="side">
          <section class="adm-card">
            <h2 class="adm-h2">Opslaan</h2>
            <p class="adm-muted">Opslaan, de punten van dit klassement berekenen en de stand vernieuwen.</p>
            <button class="adm-btn adm-btn--accent" type="button" [disabled]="busy() || !entries().length" (click)="save(true)">
              {{ busy() ? 'Bezig…' : 'Opslaan en punten berekenen' }}
            </button>
            <p class="adm-muted">Nog niet klaar? Sla het tussendoor op; de punten en de stand veranderen dan nog niet.</p>
            <button class="adm-btn" type="button" [disabled]="busy() || !entries().length" (click)="save(false)">Alleen opslaan</button>
          </section>
        </aside>
      </div>
    </div>
  `,
  styles: `
    .tabs {
      max-width: 520px;
    }
    .pad {
      padding: 16px 20px;
    }
  `,
})
export class KlassementenPage {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly tours = inject(TourStore);

  protected readonly kinds = KINDS;
  protected readonly top = TOP;
  protected readonly kind = signal<Kind>(KINDS[0]);
  protected readonly busy = signal(false);

  protected readonly saved = rxResource({
    params: () => {
      const tourId = this.tours.tourId();
      return tourId ? { tourId, endpoint: this.kind().endpoint } : undefined;
    },
    stream: ({ params }) => this.api.classifications(params.endpoint, params.tourId),
    defaultValue: [],
  });

  protected readonly candidates = computed<RankedRider[]>(() => this.tours.tourRiders().filter(tr => !tr.isOut));

  protected readonly entries = linkedSignal<RankedRider[]>(() => {
    const byId = new Map(this.tours.tourRiders().map(tr => [tr.id, tr]));
    return [...this.saved.value()]
      .sort((a, b) => a.position - b.position)
      .map(c => byId.get(c.tourrider.id) ?? c.tourrider);
  });

  /** Slaat het klassement op; met `calculate` ook de punten berekenen en de cache legen, anders alleen opslaan. */
  protected async save(calculate: boolean) {
    const tourId = this.tours.tourId();
    if (!tourId) return;
    const kind = this.kind();
    this.busy.set(true);
    try {
      await firstValueFrom(
        this.api.saveClassifications(
          kind.endpoint,
          this.entries().map((tr, i) => ({ position: i + 1, tour: { id: tourId }, tourrider: { id: tr.id } })),
        ),
      );
      if (calculate) {
        await firstValueFrom(this.api.updateScore(kind.key, tourId));
        await firstValueFrom(this.api.invalidateCache());
        this.toast.show(`${kind.label}klassement opgeslagen en punten berekend`, 'success');
      } else {
        this.toast.show(`${kind.label}klassement opgeslagen, punten nog niet berekend`, 'success');
      }
      this.saved.reload();
    } catch (err) {
      this.toast.show(errorMessage(err, 'Opslaan mislukt'), 'error');
    } finally {
      this.busy.set(false);
    }
  }
}
