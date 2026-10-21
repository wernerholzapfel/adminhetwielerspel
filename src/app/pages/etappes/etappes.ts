import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Etappe, STAGE_TYPES, StageType } from '../../core/models';
import { errorMessage, ToastService } from '../../core/toast.service';
import { STAGES_PER_TOUR } from '../../data/setup.store';
import { TourStore } from '../../data/tour.store';
import { runLimited } from '../../lib/batch';
import { addDays, generateStages, parseRestDays } from '../../lib/stage-generator';

interface Row {
  id?: string;
  etappeNumber: number;
  date: string;
  etappeName: string;
  type: StageType | null;
}

const TYPE_LABEL: Record<StageType, string> = { vlak: 'Vlak', heuvel: 'Heuvel', berg: 'Berg', tijdrit: 'Tijdrit' };

function toRow(e: Etappe): Row {
  return {
    id: e.id,
    etappeNumber: e.etappeNumber,
    date: e.date.slice(0, 10),
    etappeName: e.etappeName ?? '',
    type: (STAGE_TYPES as readonly string[]).includes(e.type ?? '') ? (e.type as StageType) : null,
  };
}

function sameRow(a: Row, b: Row): boolean {
  return a.etappeNumber === b.etappeNumber && a.date === b.date && a.etappeName === b.etappeName && a.type === b.type;
}

@Component({
  selector: 'app-etappes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, RouterLink],
  template: `
    <div class="adm-page">
      <header class="adm-head">
        <div>
          <div class="adm-eyebrow">Stap 4 van 5</div>
          <h1 class="adm-title">Etappes</h1>
          <div class="adm-lead">Maak alle etappes in één keer aan; daarna vul je de namen in.</div>
        </div>
      </header>

      @if (!tours.etappes.value().length) {
        <section class="adm-card generator" aria-label="Etappes maken">
          <label class="adm-label">
            Eerste etappe
            <input class="adm-input" type="date" [value]="start()" (change)="start.set($any($event.target).value)" />
          </label>
          <label class="adm-label">
            Aantal etappes
            <input class="adm-input count" type="number" min="1" max="30" [value]="count()" (change)="count.set(+$any($event.target).value)" />
          </label>
          <label class="adm-label rest">
            Rustdag na etappe
            <input class="adm-input" type="text" [value]="rest()" (change)="rest.set($any($event.target).value)" />
          </label>
          <button class="adm-btn adm-btn--primary" type="button" [disabled]="!start()" (click)="generate()">
            {{ count() }} etappes klaarzetten
          </button>
        </section>
      }

      @if (rows().length) {
        <section class="adm-card adm-card--flush" aria-label="Etappes">
          <div class="adm-card-head">
            <h2 class="adm-h2">{{ rows().length }} etappes · {{ named() }} met naam</h2>
            <span class="adm-muted">Plak meerdere regels in een naamveld om de kolom te vullen</span>
          </div>
          <div class="adm-table-wrap">
            <table class="adm-table">
              <thead>
                <tr><th class="nr">Nr</th><th class="date">Datum</th><th>Start – finish</th><th class="type">Type</th></tr>
              </thead>
              <tbody>
                @for (row of rows(); track $index; let i = $index) {
                  @if (restBefore()[i]; as restDay) {
                    <tr class="rest-row"><td colspan="4">Rustdag · {{ restDay | date: 'EEE d MMM' }}</td></tr>
                  }
                  <tr [class.is-warn]="!row.etappeName.trim()">
                    <td class="num nr">{{ row.etappeNumber }}</td>
                    <td class="date">
                      <input
                        class="adm-input small"
                        type="date"
                        [attr.aria-label]="'Datum etappe ' + row.etappeNumber"
                        [value]="row.date"
                        (change)="patch(i, { date: $any($event.target).value })"
                      />
                    </td>
                    <td>
                      <input
                        class="adm-input small name"
                        type="text"
                        placeholder="Start – finish"
                        [attr.aria-label]="'Naam etappe ' + row.etappeNumber"
                        [value]="row.etappeName"
                        (input)="patch(i, { etappeName: $any($event.target).value })"
                        (paste)="pasteNames($event, i)"
                      />
                    </td>
                    <td class="type">
                      <div class="adm-pills" role="group" [attr.aria-label]="'Type etappe ' + row.etappeNumber">
                        @for (t of types; track t) {
                          <button type="button" [attr.aria-pressed]="row.type === t" (click)="patch(i, { type: row.type === t ? null : t })">
                            {{ typeLabel[t] }}
                          </button>
                        }
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <div class="adm-card-foot">
            <span class="adm-muted dirty">
              @if (dirty().length) {
                {{ dirty().length }} niet opgeslagen
              }
            </span>
            <button class="adm-btn" type="button" [disabled]="!dirty().length || busy()" (click)="reset()">Ongedaan maken</button>
            <button class="adm-btn adm-btn--accent" type="button" [disabled]="!dirty().length || busy()" (click)="save()">
              {{ busy() ? 'Opslaan… ' + progress() : 'Opslaan' }}
            </button>
            <a class="adm-btn" routerLink="/overzicht">Naar overzicht</a>
          </div>
        </section>
      }
    </div>
  `,
  styles: `
    .generator {
      flex-direction: row;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: 16px;
    }
    .count {
      width: 96px;
    }
    .rest {
      flex: 1 1 200px;
    }
    .nr {
      width: 48px;
      font-size: 18px;
    }
    .date {
      width: 150px;
    }
    .type {
      width: 290px;
    }
    .small {
      min-height: 36px;
      width: 100%;
    }
    .name {
      min-width: 220px;
    }
    tr.is-warn .name {
      border-color: var(--hws-own-line);
    }
    .rest-row td {
      background: var(--hws-surface-3);
      font-size: 13px;
      font-weight: 600;
      color: var(--hws-muted);
      padding-top: 6px;
      padding-bottom: 6px;
    }
    .dirty {
      margin-right: auto;
      align-self: center;
    }
  `,
})
export class EtappesPage {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly tours = inject(TourStore);

  protected readonly types = STAGE_TYPES;
  protected readonly typeLabel = TYPE_LABEL;

  protected readonly start = linkedSignal(() => this.tours.tour()?.startDate?.slice(0, 10) ?? '');
  protected readonly count = signal(STAGES_PER_TOUR);
  protected readonly rest = signal('9, 15');

  private readonly saved = computed(() => this.tours.etappes.value().map(toRow));
  /** Opgeslagen etappes plus nieuwe die (nog) niet opgeslagen zijn, bijvoorbeeld na een mislukte poging. */
  protected readonly rows = linkedSignal<Row[], Row[]>({
    source: this.saved,
    computation: (saved, previous) => {
      const unsaved = (previous?.value ?? []).filter(
        r => !r.id && !saved.some(s => s.etappeNumber === r.etappeNumber),
      );
      return [...saved, ...unsaved].sort((a, b) => a.etappeNumber - b.etappeNumber);
    },
  });

  protected readonly busy = signal(false);
  protected readonly progress = signal('');

  protected readonly named = computed(() => this.rows().filter(r => r.etappeName.trim()).length);

  protected readonly dirty = computed(() => {
    const saved = new Map(this.saved().map(r => [r.id, r]));
    return this.rows().filter(r => !r.id || !sameRow(r, saved.get(r.id)!));
  });

  /** Per rij: de rustdag die ervoor valt (de dag na de vorige etappe, als er een gat is). */
  protected readonly restBefore = computed(() =>
    this.rows().map((row, i) => {
      const prev = this.rows()[i - 1];
      const dayAfter = prev ? addDays(prev.date, 1) : null;
      return dayAfter && dayAfter < row.date ? dayAfter : null;
    }),
  );

  protected generate() {
    const stages = generateStages(this.start(), this.count(), parseRestDays(this.rest()));
    this.rows.set(stages.map(s => ({ ...s, etappeName: '', type: null })));
  }

  protected patch(index: number, patch: Partial<Row>) {
    this.rows.update(rows => rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }

  /** Meerdere regels plakken vult de namen vanaf deze etappe naar beneden. */
  protected pasteNames(event: ClipboardEvent, index: number) {
    const lines = (event.clipboardData?.getData('text') ?? '')
      .split(/\r?\n/)
      .map(l => l.trim())
      .filter(Boolean);
    if (lines.length < 2) return;
    event.preventDefault();
    this.rows.update(rows =>
      rows.map((r, i) => (i >= index && i - index < lines.length ? { ...r, etappeName: lines[i - index] } : r)),
    );
  }

  protected reset() {
    this.rows.set(this.saved());
  }

  protected async save() {
    const tourId = this.tours.tourId();
    if (!tourId) return;
    const dirty = this.dirty();
    this.busy.set(true);
    const results = await runLimited(
      dirty,
      5,
      row => {
        const body = { etappeNumber: row.etappeNumber, etappeName: row.etappeName.trim(), date: row.date, type: row.type };
        return firstValueFrom(row.id ? this.api.updateEtappe(row.id, body) : this.api.createEtappe(tourId, body));
      },
      (done, total) => this.progress.set(`${done}/${total}`),
    );
    this.busy.set(false);
    const failed = results.filter(r => r.status === 'rejected');
    if (failed.length) {
      const first = (failed[0] as PromiseRejectedResult).reason;
      this.toast.show(`${failed.length} etappes niet opgeslagen: ${errorMessage(first)}`, 'error');
    } else {
      this.toast.show(`${dirty.length} etappes opgeslagen`, 'success');
    }
    this.tours.etappes.reload();
  }
}
