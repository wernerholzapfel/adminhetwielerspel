import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Headline } from '../../core/models';
import { errorMessage, ToastService } from '../../core/toast.service';
import { TourStore } from '../../data/tour.store';

const EMPTY: Headline = { title: '', text: '', isActive: true };

@Component({
  selector: 'app-headlines',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, DatePipe],
  template: `
    <div class="adm-page">
      <header class="adm-head">
        <div>
          <div class="adm-eyebrow">Nieuws in de app</div>
          <h1 class="adm-title">Headlines</h1>
        </div>
        <button class="adm-btn adm-btn--primary" type="button" (click)="edit({ ...empty })">Nieuwe headline</button>
      </header>

      <div class="adm-split">
        <section class="main adm-card adm-card--flush">
          <div class="adm-table-wrap">
            <table class="adm-table">
              <thead><tr><th>Titel</th><th>Datum</th><th>Status</th><th><span class="sr-only">Acties</span></th></tr></thead>
              <tbody>
                @for (h of sorted(); track h.id) {
                  <tr>
                    <td><strong>{{ h.title }}</strong></td>
                    <td>{{ h.createdDate | date: 'd MMM y' }}</td>
                    <td>
                      <span class="adm-chip" [class.adm-chip--done]="h.isActive">{{ h.isActive ? 'Zichtbaar' : 'Verborgen' }}</span>
                    </td>
                    <td><button class="adm-btn adm-btn--small" type="button" (click)="edit(h)">Bewerken</button></td>
                  </tr>
                } @empty {
                  <tr><td colspan="4" class="adm-muted">Nog geen headlines voor deze ronde</td></tr>
                }
              </tbody>
            </table>
          </div>
        </section>

        @if (draft(); as d) {
          <form class="side adm-card" (ngSubmit)="save()">
            <h2 class="adm-h2">{{ d.id ? 'Headline bewerken' : 'Nieuwe headline' }}</h2>
            <label class="adm-label">
              Titel
              <input class="adm-input" name="title" required [(ngModel)]="d.title" />
            </label>
            <label class="adm-label">
              Tekst
              <textarea class="adm-textarea" name="text" rows="8" required [(ngModel)]="d.text"></textarea>
            </label>
            <label class="check">
              <input type="checkbox" name="isActive" [(ngModel)]="d.isActive" />
              Zichtbaar in de app
            </label>
            <div class="adm-actions">
              <button class="adm-btn adm-btn--primary" type="submit" [disabled]="busy()">Opslaan</button>
              <button class="adm-btn" type="button" (click)="draft.set(null)">Annuleren</button>
            </div>
          </form>
        }
      </div>
    </div>
  `,
  styles: `
    .check {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 44px;
    }
    .check input {
      width: 20px;
      height: 20px;
      accent-color: var(--hws-primary);
    }
  `,
})
export class HeadlinesPage {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly tours = inject(TourStore);

  protected readonly empty = EMPTY;
  protected readonly draft = signal<Headline | null>(null);
  protected readonly busy = signal(false);

  protected readonly sorted = computed(() =>
    [...this.tours.headlines.value()].sort((a, b) => (b.createdDate ?? '').localeCompare(a.createdDate ?? '')),
  );

  protected edit(headline: Headline) {
    this.draft.set({ ...headline });
  }

  protected async save() {
    const draft = this.draft();
    const tourId = this.tours.tourId();
    if (!draft || !tourId) return;
    this.busy.set(true);
    try {
      await firstValueFrom(
        this.api.saveHeadline({
          id: draft.id,
          title: draft.title.trim(),
          text: draft.text.trim(),
          isActive: draft.isActive,
          tour: { id: tourId },
        }),
      );
      this.draft.set(null);
      this.tours.headlines.reload();
      this.toast.show('Headline opgeslagen', 'success');
    } catch (err) {
      this.toast.show(errorMessage(err, 'Opslaan mislukt'), 'error');
    } finally {
      this.busy.set(false);
    }
  }
}
