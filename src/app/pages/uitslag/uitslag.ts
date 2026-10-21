import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { firstValueFrom, of } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { ClassificationInput } from '../../core/models';
import { errorMessage, ToastService } from '../../core/toast.service';
import { TourStore } from '../../data/tour.store';
import { PublishError, publishStage, PublishStep } from '../../lib/publish';
import { riderName, searchRiders } from '../../lib/rider-match';
import { RankedRider, RankingEditor } from '../../shared/ranking-editor';
import { Icon } from '../../shared/ui/icon';

const TOP = 20;

const STEPS: { key: PublishStep; label: string }[] = [
  { key: 'save', label: 'Uitslag opslaan' },
  { key: 'wait', label: 'Wachten tot alles is weggeschreven' },
  { key: 'score', label: 'Punten berekenen' },
  { key: 'cache', label: 'Stand vernieuwen (cache legen)' },
  { key: 'notify', label: 'Pushnotificatie sturen' },
];

@Component({
  selector: 'app-uitslag',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RankingEditor, Icon],
  template: `
    <div class="adm-page">
      <header class="adm-head">
        <div>
          <div class="adm-eyebrow">Uitslag invoeren</div>
          @if (etappe(); as e) {
            <h1 class="adm-title">Etappe {{ e.etappeNumber }}{{ e.etappeName ? ' · ' + e.etappeName : '' }}</h1>
            <div class="adm-lead">
              {{ e.date | date: 'EEE d MMM' }}{{ e.type ? ' · ' + e.type : '' }} ·
              {{ e.isDriven ? 'uitslag staat erin' : 'nog niet gepubliceerd' }}
            </div>
          } @else {
            <h1 class="adm-title">Nog geen etappes</h1>
          }
        </div>
        <div class="adm-actions">
          <label>
            <span class="sr-only">Etappe</span>
            <select class="adm-select" [value]="etappe()?.id ?? ''" (change)="go($any($event.target).value)">
              @for (e of tours.etappes.value(); track e.id) {
                <option [value]="e.id">Etappe {{ e.etappeNumber }}{{ e.isDriven ? ' ✓' : '' }}</option>
              }
            </select>
          </label>
          <button class="hws-icon-btn hws-icon-btn--outline" type="button" aria-label="Vorige etappe" [disabled]="!neighbour(-1)" (click)="go(neighbour(-1)!)">
            <hws-icon name="chevron-left" [size]="18" />
          </button>
          <button class="hws-icon-btn hws-icon-btn--outline" type="button" aria-label="Volgende etappe" [disabled]="!neighbour(1)" (click)="go(neighbour(1)!)">
            <hws-icon name="chevron-right" [size]="18" />
          </button>
        </div>
      </header>

      @if (etappe()) {
        <div class="adm-split">
          <section class="main adm-card adm-card--flush" aria-label="Top 20">
            <div class="adm-card-head">
              <h2 class="adm-h2">Top {{ top }} · {{ entries().length }} ingevuld</h2>
              <span class="adm-muted">Enter = toevoegen · Alt + ↑/↓ = verplaatsen · getal = aantal deelnemers met deze renner</span>
            </div>
            @if (saved.isLoading()) {
              <p class="adm-muted pad">Uitslag laden…</p>
            } @else {
              <app-ranking-editor
                label="Uitslag etappe"
                [(entries)]="entries"
                [candidates]="candidates()"
                [max]="top"
                [pickCounts]="pickCounts()"
              />
            }
          </section>

          <aside class="side">
            <section class="adm-card adm-card--dark" aria-label="Publiceren">
              <h2 class="publish-title">Publiceren</h2>
              <ol class="steps">
                @for (step of steps; track step.key) {
                  @if (step.key !== 'notify' || notify()) {
                    <li [class.done]="isDone(step.key)" [class.now]="current() === step.key" [class.failed]="failedStep() === step.key">
                      <span class="dot">
                        @if (isDone(step.key)) {
                          <hws-icon name="check" [size]="14" [stroke]="3" />
                        }
                      </span>
                      {{ step.label }}
                    </li>
                  }
                }
              </ol>
              <label class="notify">
                <input type="checkbox" [checked]="notify()" (change)="notify.set($any($event.target).checked)" />
                Pushnotificatie sturen
              </label>
              <button class="adm-btn" [class.adm-btn--accent]="entries().length === top" type="button" [disabled]="busy() || entries().length !== top" (click)="publish()">
                @if (busy()) {
                  Bezig…
                } @else if (entries().length === top) {
                  Publiceer etappe {{ etappe()!.etappeNumber }}
                } @else {
                  Nog {{ top - entries().length }} plaatsen invullen
                }
              </button>
              <button class="link" type="button" [disabled]="busy() || !entries().length" (click)="saveOnly()">Alleen opslaan</button>
            </section>

            <section class="adm-card" aria-label="Uitgevallen">
              <h2 class="adm-h2">Uitgevallen renners</h2>
              <div class="chips">
                @for (tr of outRiders(); track tr.id) {
                  <span class="out">
                    {{ name(tr) }}
                    <button type="button" [attr.aria-label]="name(tr) + ' weer in koers'" (click)="setOut(tr, false)">
                      <hws-icon name="close" [size]="14" [stroke]="2.5" />
                    </button>
                  </span>
                } @empty {
                  <span class="adm-muted">Nog niemand uitgevallen</span>
                }
              </div>
              <label class="adm-label">
                Uitgevallen in deze etappe
                <input class="adm-input" type="search" autocomplete="off" placeholder="Typ een naam…" [value]="outQuery()" (input)="outQuery.set($any($event.target).value)" />
              </label>
              @if (outResults().length) {
                <div class="adm-dropdown">
                  @for (tr of outResults(); track tr.id) {
                    <button type="button" (click)="setOut(tr, true)">{{ name(tr) }} <span class="adm-muted">{{ tr.team?.teamAbbreviation }}</span></button>
                  }
                </div>
              }
            </section>
          </aside>
        </div>
      }
    </div>
  `,
  styles: `
    .pad {
      padding: 16px 20px;
    }
    .publish-title {
      font-family: var(--hws-font-display);
      font-weight: 700;
      font-size: 26px;
    }
    .steps {
      margin: 0;
      padding: 0;
      list-style: none;
      display: flex;
      flex-direction: column;
      gap: 10px;
      font-size: 15px;
      color: var(--hws-on-primary-muted);
    }
    .steps li {
      display: flex;
      gap: 10px;
      align-items: center;
    }
    .dot {
      width: 22px;
      height: 22px;
      border-radius: 50%;
      background: var(--hws-ink-2);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .steps li.done .dot {
      background: var(--hws-primary);
      color: #ffffff;
    }
    .steps li.now {
      color: #ffffff;
      font-weight: 600;
    }
    .steps li.now .dot {
      background: var(--hws-accent);
    }
    .steps li.failed {
      color: #ffb4ab;
    }
    .notify {
      display: flex;
      gap: 10px;
      align-items: center;
      min-height: 44px;
    }
    .notify input {
      width: 20px;
      height: 20px;
      accent-color: var(--hws-accent);
    }
    .link {
      background: none;
      border: 0;
      color: var(--hws-on-primary-muted);
      text-decoration: underline;
      font: inherit;
      cursor: pointer;
      min-height: 36px;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .out {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 4px 4px 4px 12px;
      border-radius: 999px;
      background: var(--hws-penalty-soft);
      color: var(--hws-penalty);
      font-size: 14px;
      font-weight: 600;
    }
    .out button {
      width: 28px;
      height: 28px;
      border: 0;
      border-radius: 50%;
      background: transparent;
      color: inherit;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
  `,
})
export class UitslagPage {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  protected readonly tours = inject(TourStore);

  /** Route-parameter; zonder parameter de eerste etappe zonder uitslag. */
  readonly etappeId = input<string>();

  protected readonly top = TOP;
  protected readonly steps = STEPS;

  protected readonly etappe = computed(() => {
    const list = this.tours.etappes.value();
    return list.find(e => e.id === this.etappeId()) ?? list.find(e => !e.isDriven) ?? list.at(-1) ?? null;
  });

  protected readonly saved = rxResource({
    params: () => this.etappe()?.id,
    stream: ({ params }) => this.api.stageClassifications(params),
    defaultValue: [],
  });

  protected readonly candidates = computed<RankedRider[]>(() => this.tours.tourRiders().filter(tr => !tr.isOut));

  /** De uitslag zoals hij nu in het scherm staat; begint bij wat er al opgeslagen is. */
  protected readonly entries = linkedSignal<RankedRider[]>(() => {
    const byId = new Map(this.tours.tourRiders().map(tr => [tr.id, tr]));
    return [...this.saved.value()]
      .sort((a, b) => a.position - b.position)
      .map(c => byId.get(c.tourrider.id) ?? c.tourrider);
  });

  /** Hoe vaak elke renner gekozen is; pas na de deadline zinvol. */
  private readonly details = rxResource({
    params: () => this.tours.tourId(),
    stream: ({ params }) => (params ? this.api.tourRiderDetails(params) : of([])),
    defaultValue: [],
  });
  protected readonly pickCounts = computed(() =>
    this.details.value().length ? new Map(this.details.value().map(d => [d.id, d.predictions?.length ?? 0])) : null,
  );

  protected readonly outRiders = computed(() => this.tours.tourRiders().filter(tr => tr.isOut));
  protected readonly outQuery = signal('');
  protected readonly outResults = computed(() => searchRiders(this.outQuery(), this.candidates(), tr => tr.rider, 6));

  protected readonly notify = signal(true);
  protected readonly busy = signal(false);
  protected readonly current = signal<PublishStep | null>(null);
  protected readonly completed = signal<PublishStep[]>([]);
  protected readonly failedStep = signal<PublishStep | null>(null);

  protected name(tr: RankedRider): string {
    return riderName(tr.rider);
  }

  protected isDone(step: PublishStep): boolean {
    return this.completed().includes(step);
  }

  protected neighbour(offset: number): string | null {
    const list = this.tours.etappes.value();
    const index = list.findIndex(e => e.id === this.etappe()?.id);
    return list[index + offset]?.id ?? null;
  }

  protected go(etappeId: string) {
    this.completed.set([]);
    this.failedStep.set(null);
    this.router.navigate(['/uitslag', etappeId]);
  }

  private body(): ClassificationInput[] {
    const tourId = this.tours.tourId()!;
    const etappeId = this.etappe()!.id;
    return this.entries().map((tr, i) => ({
      position: i + 1,
      tour: { id: tourId },
      etappe: { id: etappeId },
      tourrider: { id: tr.id },
    }));
  }

  protected async saveOnly() {
    this.busy.set(true);
    try {
      await firstValueFrom(this.api.saveStageClassifications(this.body()));
      this.toast.show('Uitslag opgeslagen (nog niet gepubliceerd)', 'success');
      this.tours.etappes.reload();
    } catch (err) {
      this.toast.show(errorMessage(err, 'Opslaan mislukt'), 'error');
    } finally {
      this.busy.set(false);
    }
  }

  protected async publish() {
    const tourId = this.tours.tourId();
    const etappe = this.etappe();
    if (!tourId || !etappe) return;
    this.busy.set(true);
    this.completed.set([]);
    this.failedStep.set(null);
    try {
      await publishStage(
        {
          save: () => firstValueFrom(this.api.saveStageClassifications(this.body())),
          count: async () => (await firstValueFrom(this.api.stageClassifications(etappe.id))).length,
          score: () => firstValueFrom(this.api.updateStageScore(tourId, etappe.id)),
          cache: () => firstValueFrom(this.api.invalidateCache()),
          notify: this.notify() ? () => firstValueFrom(this.api.sendNotification()) : undefined,
        },
        { expected: this.entries().length },
        step => {
          const previous = this.current();
          if (previous) this.completed.update(list => [...list, previous]);
          this.current.set(step);
        },
      );
      this.completed.update(list => [...list, this.current()!]);
      this.toast.show(`Etappe ${etappe.etappeNumber} gepubliceerd`, 'success');
      this.tours.etappes.reload();
    } catch (err) {
      const step = err instanceof PublishError ? err.step : null;
      this.failedStep.set(step);
      const cause = err instanceof PublishError ? err.cause : err;
      this.toast.show(`${err instanceof Error ? err.message : 'Publiceren mislukt'}: ${errorMessage(cause)}`, 'error');
    } finally {
      this.current.set(null);
      this.busy.set(false);
    }
  }

  protected async setOut(tr: RankedRider, isOut: boolean) {
    const etappe = this.etappe();
    this.outQuery.set('');
    try {
      await firstValueFrom(
        this.api.updateTourRider({ id: tr.id, isOut, latestEtappe: isOut && etappe ? { id: etappe.id } : null }),
      );
      this.tours.teams.reload();
      this.toast.show(isOut ? `${riderName(tr.rider)} staat als uitgevallen` : `${riderName(tr.rider)} weer in koers`, 'success');
    } catch (err) {
      this.toast.show(errorMessage(err, 'Opslaan mislukt'), 'error');
    }
  }
}
