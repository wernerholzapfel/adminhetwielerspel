import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { errorMessage, ToastService } from '../../core/toast.service';
import { TourStore } from '../../data/tour.store';
import { normalize } from '../../lib/rider-match';

type Filter = 'alle' | 'gekozen' | 'niet';

@Component({
  selector: 'app-ploegen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="adm-page">
      <header class="adm-head">
        <div>
          <div class="adm-eyebrow">Stap 2 van 5</div>
          <h1 class="adm-title">Ploegen</h1>
          <div class="adm-lead">Vink de ploegen aan die starten.</div>
        </div>
        <div class="count num">{{ selected().size }} <span>gekozen</span></div>
      </header>

      <div class="adm-card toolbar">
        <label class="search">
          <span class="sr-only">Zoek ploeg</span>
          <input class="adm-input" type="search" placeholder="Zoek ploeg of afkorting…" [value]="query()" (input)="query.set($any($event.target).value)" />
        </label>
        <div class="hws-seg" role="group" aria-label="Filter">
          <button type="button" [attr.aria-pressed]="filter() === 'alle'" (click)="filter.set('alle')">Alle {{ all().length }}</button>
          <button type="button" [attr.aria-pressed]="filter() === 'gekozen'" (click)="filter.set('gekozen')">Gekozen {{ selected().size }}</button>
          <button type="button" [attr.aria-pressed]="filter() === 'niet'" (click)="filter.set('niet')">
            Niet gekozen {{ all().length - selected().size }}
          </button>
        </div>
        <label class="copy">
          <span class="sr-only">Overnemen van</span>
          <select class="adm-select" #source>
            @for (t of tours.previousTours(); track t.id) {
              <option [value]="t.id">{{ t.tourName }}</option>
            }
          </select>
          <button class="adm-btn" type="button" [disabled]="busy() || !tours.previousTours().length" (click)="copyFrom(source.value)">
            Zelfde als deze ronde
          </button>
        </label>
      </div>

      @if (allTeams.isLoading()) {
        <p class="adm-muted">Ploegen laden…</p>
      }
      <div class="grid">
        @for (team of visible(); track team.id) {
          <label class="team" [class.on]="selected().has(team.id)">
            <input type="checkbox" [checked]="selected().has(team.id)" (change)="toggle(team.id)" />
            <span class="adm-badge" [class.off]="!selected().has(team.id)">{{ team.teamAbbreviation }}</span>
            <span class="names">
              <span class="name">{{ team.teamName }}</span>
              <span class="adm-muted">{{ team.country }}</span>
            </span>
          </label>
        }
      </div>

      <div class="bar">
        <div>
          @if (changes(); as c) {
            <strong>{{ c.added + c.removed }} wijzigingen</strong> sinds opslaan
            @if (c.added) {
              · {{ c.added }} erbij
            }
            @if (c.removed) {
              · {{ c.removed }} eraf
            }
          } @else {
            Geen wijzigingen
          }
        </div>
        <div class="adm-actions">
          <button class="adm-btn ghost" type="button" [disabled]="!changes()" (click)="selected.set(original())">Ongedaan maken</button>
          <button class="adm-btn adm-btn--accent" type="button" [disabled]="busy() || !selected().size" (click)="save()">
            Opslaan en naar renners
          </button>
        </div>
      </div>
    </div>
  `,
  styles: `
    .count {
      font-size: 32px;
      color: var(--hws-primary);
    }
    .count span {
      font-size: 20px;
      color: var(--hws-muted);
    }
    .toolbar {
      flex-direction: row;
      flex-wrap: wrap;
      align-items: center;
      padding: 12px;
    }
    .search {
      flex: 1 1 260px;
      display: flex;
    }
    .search input {
      flex: 1;
    }
    .copy {
      display: flex;
      gap: 8px;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
      gap: 12px;
    }
    .team {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 14px 16px;
      border-radius: var(--hws-radius-md);
      background: var(--hws-surface-3);
      border: 1px solid var(--hws-line);
      cursor: pointer;
      min-height: 64px;
      box-sizing: border-box;
    }
    .team.on {
      background: var(--hws-surface);
      border: 2px solid var(--hws-primary);
    }
    .team input {
      width: 20px;
      height: 20px;
      accent-color: var(--hws-primary);
      flex: 0 0 auto;
    }
    .adm-badge.off {
      background: var(--hws-surface-2);
      color: var(--hws-muted);
    }
    .names {
      min-width: 0;
      display: flex;
      flex-direction: column;
    }
    .name {
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .bar {
      position: sticky;
      bottom: 16px;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      background: var(--hws-ink);
      color: #ffffff;
      border-radius: var(--hws-radius-lg);
      padding: 14px 16px 14px 20px;
    }
    .ghost {
      background: transparent;
      color: #ffffff;
      border-color: var(--hws-ink-3);
    }
  `,
})
export class PloegenPage {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  protected readonly tours = inject(TourStore);

  protected readonly allTeams = rxResource({
    params: () => this.tours.tourId(),
    stream: ({ params }) => this.api.allTeams(params),
    defaultValue: [],
  });

  protected readonly all = computed(() =>
    [...this.allTeams.value()].sort((a, b) => a.teamName.localeCompare(b.teamName)),
  );
  protected readonly original = computed(() => new Set(this.all().filter(t => t.selected).map(t => t.id)));
  protected readonly selected = linkedSignal(() => new Set(this.original()));

  protected readonly query = signal('');
  protected readonly filter = signal<Filter>('alle');
  protected readonly busy = signal(false);

  protected readonly visible = computed(() => {
    const q = normalize(this.query());
    const selected = this.selected();
    return this.all().filter(team => {
      if (this.filter() === 'gekozen' && !selected.has(team.id)) return false;
      if (this.filter() === 'niet' && selected.has(team.id)) return false;
      return !q || normalize(`${team.teamName} ${team.teamNameShort} ${team.teamAbbreviation}`).includes(q);
    });
  });

  protected readonly changes = computed(() => {
    const before = this.original();
    const after = this.selected();
    const added = [...after].filter(id => !before.has(id)).length;
    const removed = [...before].filter(id => !after.has(id)).length;
    return added + removed ? { added, removed } : null;
  });

  protected toggle(id: string) {
    this.selected.update(set => {
      const next = new Set(set);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  protected async copyFrom(tourId: string) {
    if (!tourId) return;
    this.busy.set(true);
    try {
      const teams = await firstValueFrom(this.api.teamsForTour(tourId));
      this.selected.set(new Set(teams.map(t => t.id)));
      this.toast.show(`${teams.length} ploegen overgenomen. Controleer en sla op.`);
    } catch (err) {
      this.toast.show(errorMessage(err, 'Ploegen ophalen mislukt'), 'error');
    } finally {
      this.busy.set(false);
    }
  }

  protected async save() {
    const tour = this.tours.tour();
    if (!tour) return;
    this.busy.set(true);
    try {
      await firstValueFrom(this.api.setTeams(tour, [...this.selected()]));
      this.allTeams.reload();
      this.tours.teams.reload();
      this.toast.show('Ploegen opgeslagen', 'success');
      await this.router.navigateByUrl('/renners');
    } catch (err) {
      this.toast.show(errorMessage(err, 'Opslaan mislukt'), 'error');
    } finally {
      this.busy.set(false);
    }
  }
}
