import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Tour, TourInput } from '../../core/models';
import { errorMessage, ToastService } from '../../core/toast.service';
import { SetupStore } from '../../data/setup.store';
import { TourStore } from '../../data/tour.store';

interface TourForm {
  tourName: string;
  startDate: string;
  endDate: string;
  /** `YYYY-MM-DDTHH:mm`, lokale tijd (input type=datetime-local). */
  deadline: string;
}

const EMPTY: TourForm = { tourName: '', startDate: '', endDate: '', deadline: '' };

function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

@Component({
  selector: 'app-ronde',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, DatePipe, RouterLink],
  template: `
    <div class="adm-page">
      <header class="adm-head">
        <div>
          <div class="adm-eyebrow">Stap 1 en 5</div>
          <h1 class="adm-title">Ronde</h1>
          <div class="adm-lead">Naam, data en deadline. Hier zet je ook de inschrijving open.</div>
        </div>
        <button class="adm-btn" type="button" (click)="startNew()">Nieuwe ronde</button>
      </header>

      <div class="adm-split">
        <form class="main adm-card" (ngSubmit)="save()">
          <h2 class="adm-h2">{{ editingId() ? 'Ronde bewerken' : 'Nieuwe ronde' }}</h2>
          <label class="adm-label">
            Naam
            <input class="adm-input" name="tourName" required placeholder="Tour de France 2027" [(ngModel)]="form().tourName" />
          </label>
          <div class="row">
            <label class="adm-label">
              Eerste etappe
              <input class="adm-input" type="date" name="startDate" required [(ngModel)]="form().startDate" />
            </label>
            <label class="adm-label">
              Laatste etappe
              <input class="adm-input" type="date" name="endDate" required [(ngModel)]="form().endDate" />
            </label>
            <label class="adm-label">
              Deadline inschrijving
              <input class="adm-input" type="datetime-local" name="deadline" [(ngModel)]="form().deadline" />
            </label>
          </div>
          <div class="adm-actions">
            <button class="adm-btn adm-btn--primary" type="submit" [disabled]="busy()">Opslaan</button>
          </div>
        </form>

        @if (editingId() && tours.tour(); as t) {
          <aside class="side">
            <section class="adm-card adm-card--dark">
              <h2 class="adm-h2">Inschrijving</h2>
              @if (t.isActive) {
                <p>De ronde staat open in de app.</p>
              } @else {
                <p class="light">
                  Zet de ronde actief: de app toont hem dan en deelnemers kunnen zich inschrijven tot de deadline.
                  De andere rondes gaan daarbij uit.
                </p>
                @if (!setup.readyToOpen()) {
                  <p class="accent">Nog niet alles staat klaar. <a routerLink="/overzicht">Bekijk wat ontbreekt</a>.</p>
                }
                <button class="adm-btn adm-btn--accent" type="button" [disabled]="busy() || !t.deadline" (click)="activate(t)">
                  Ronde actief zetten
                </button>
                @if (!t.deadline) {
                  <p class="light">Vul eerst een deadline in.</p>
                }
              }
            </section>
            <section class="adm-card">
              <h2 class="adm-h2">Afsluiten</h2>
              <p class="adm-muted">Na de laatste etappe en de eindklassementen.</p>
              <button class="adm-btn" type="button" [disabled]="busy() || t.hasEnded" (click)="end(t)">
                {{ t.hasEnded ? 'Ronde is afgelopen' : 'Ronde afsluiten' }}
              </button>
            </section>
          </aside>
        }
      </div>

      <section class="adm-card adm-card--flush">
        <div class="adm-card-head"><h2 class="adm-h2">Alle rondes</h2></div>
        <div class="adm-table-wrap">
          <table class="adm-table">
            <thead>
              <tr><th>Ronde</th><th>Start</th><th>Deadline</th><th>Status</th><th><span class="sr-only">Acties</span></th></tr>
            </thead>
            <tbody>
              @for (t of tours.tours.value(); track t.id) {
                <tr>
                  <td><strong>{{ t.tourName }}</strong></td>
                  <td>{{ t.startDate | date: 'd MMM y' }}</td>
                  <td>{{ t.deadline ? (t.deadline | date: 'd MMM y HH:mm') : '–' }}</td>
                  <td>
                    @if (t.isActive) {
                      <span class="adm-chip adm-chip--done">Actief</span>
                    } @else if (t.hasEnded) {
                      <span class="adm-chip">Afgelopen</span>
                    } @else {
                      <span class="adm-chip adm-chip--busy">In voorbereiding</span>
                    }
                  </td>
                  <td>
                    <button class="adm-btn adm-btn--small" type="button" (click)="tours.select(t.id)" [disabled]="t.id === tours.tourId()">
                      {{ t.id === tours.tourId() ? 'Geselecteerd' : 'Selecteren' }}
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    </div>
  `,
  styles: `
    .row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 12px;
    }
    .light {
      color: var(--hws-on-primary-muted);
      font-size: 14px;
    }
    .accent {
      color: var(--hws-accent);
      font-size: 14px;
    }
    .accent a {
      color: inherit;
    }
  `,
})
export class RondePage {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly tours = inject(TourStore);
  protected readonly setup = inject(SetupStore);

  protected readonly form = signal<TourForm>({ ...EMPTY });
  protected readonly editingId = signal<string | null>(null);
  protected readonly busy = signal(false);

  constructor() {
    // Het formulier volgt de geselecteerde ronde.
    effect(() => {
      const tour = this.tours.tour();
      if (tour) this.fill(tour);
    });
  }

  private fill(tour: Tour) {
    this.editingId.set(tour.id);
    this.form.set({
      tourName: tour.tourName,
      startDate: tour.startDate?.slice(0, 10) ?? '',
      endDate: tour.endDate?.slice(0, 10) ?? '',
      deadline: toLocalInput(tour.deadline),
    });
  }

  protected startNew() {
    this.editingId.set(null);
    this.form.set({ ...EMPTY });
  }

  protected async save() {
    const form = this.form();
    const body: TourInput = {
      tourName: form.tourName.trim(),
      startDate: form.startDate,
      endDate: form.endDate,
      deadline: form.deadline ? new Date(form.deadline).toISOString() : null,
    };
    const id = this.editingId();
    await this.run(async () => {
      const saved = id
        ? await firstValueFrom(this.api.updateTour(id, body))
        : await firstValueFrom(this.api.createTour({ ...body, isActive: false }));
      this.tours.tours.reload();
      this.tours.select(saved.id);
      this.toast.show('Ronde opgeslagen', 'success');
    });
  }

  protected activate(tour: Tour) {
    return this.run(async () => {
      await firstValueFrom(this.api.updateTour(tour.id, { isActive: true }));
      this.tours.tours.reload();
      this.toast.show(`${tour.tourName} staat open`, 'success');
    });
  }

  protected end(tour: Tour) {
    if (!confirm(`${tour.tourName} afsluiten?`)) return;
    return this.run(async () => {
      await firstValueFrom(this.api.updateTour(tour.id, { hasEnded: true }));
      this.tours.tours.reload();
      this.toast.show('Ronde afgesloten', 'success');
    });
  }

  private async run(fn: () => Promise<void>) {
    this.busy.set(true);
    try {
      await fn();
    } catch (err) {
      this.toast.show(errorMessage(err, 'Opslaan mislukt'), 'error');
    } finally {
      this.busy.set(false);
    }
  }
}
