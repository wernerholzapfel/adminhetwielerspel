import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';
import { ApiService, ScoreKind } from '../../core/api.service';
import { errorMessage, ToastService } from '../../core/toast.service';
import { TourStore } from '../../data/tour.store';

interface Action {
  key: string;
  label: string;
  description: string;
  confirm?: string;
  run: () => Observable<unknown>;
}

/** Losse beheeracties. Na een etappe doet de knop Publiceren (Uitslag) dit al in één keer. */
@Component({
  selector: 'app-beheer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="adm-page">
      <header class="adm-head">
        <div>
          <div class="adm-eyebrow">Losse acties</div>
          <h1 class="adm-title">Beheer</h1>
          <div class="adm-lead">Na een etappe hoef je hier niets: Publiceren op het uitslagscherm doet dit al.</div>
        </div>
      </header>

      @for (group of groups; track group.title) {
        <section class="adm-card">
          <h2 class="adm-h2">{{ group.title }}</h2>
          <div class="actions">
            @for (action of group.actions; track action.key) {
              <div class="action">
                <div>
                  <strong>{{ action.label }}</strong>
                  <div class="adm-muted">{{ action.description }}</div>
                </div>
                <button class="adm-btn" type="button" [disabled]="running() === action.key" (click)="run(action)">
                  {{ running() === action.key ? 'Bezig…' : 'Uitvoeren' }}
                </button>
              </div>
            }
          </div>
        </section>
      }
    </div>
  `,
  styles: `
    .actions {
      display: flex;
      flex-direction: column;
    }
    .action {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      padding: 12px 0;
      border-top: 1px solid var(--hws-line);
    }
  `,
})
export class BeheerPage {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly tours = inject(TourStore);

  protected readonly running = signal<string | null>(null);

  private score(kind: ScoreKind, label: string): Action {
    return {
      key: kind,
      label: `Punten ${label}`,
      description: `Berekent de punten voor het ${label.toLowerCase()} opnieuw.`,
      run: () => this.api.updateScore(kind, this.tours.tourId()!),
    };
  }

  protected readonly groups: { title: string; actions: Action[] }[] = [
    {
      title: 'Klassementen',
      actions: [
        this.score('algemeen', 'Algemeen klassement'),
        this.score('punten', 'Puntenklassement'),
        this.score('berg', 'Bergklassement'),
        this.score('jongeren', 'Jongerenklassement'),
      ],
    },
    {
      title: 'Stand en app',
      actions: [
        {
          key: 'finished',
          label: 'Update afgerond',
          description: 'Leegt de cache en laat de app alle data opnieuw ophalen. Zonder pushmelding.',
          run: () => this.api.updateFinished(this.tours.tourId()!),
        },
        {
          key: 'cache',
          label: 'Cache legen',
          description: 'De app haalt de stand opnieuw op.',
          run: () => this.api.invalidateCache(),
        },
        {
          key: 'notify',
          label: 'Pushnotificatie sturen',
          description: '"De stand is bijgewerkt" naar alle deelnemers.',
          confirm: 'Notificatie naar alle deelnemers sturen?',
          run: () => this.api.sendNotification(),
        },
        {
          key: 'career',
          label: 'All-time ranking bijwerken',
          description: 'Na afloop van een ronde.',
          run: () => this.api.updateCareer(),
        },
      ],
    },
  ];

  protected async run(action: Action) {
    if (action.confirm && !confirm(action.confirm)) return;
    if (!this.tours.tourId()) return;
    this.running.set(action.key);
    try {
      await firstValueFrom(action.run());
      this.toast.show(`${action.label}: klaar`, 'success');
    } catch (err) {
      this.toast.show(errorMessage(err, `${action.label} mislukt`), 'error');
    } finally {
      this.running.set(null);
    }
  }
}
