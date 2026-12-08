import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Rider, Team, TourRider } from '../../core/models';
import { errorMessage, ToastService } from '../../core/toast.service';
import { hasValue, RIDER_VALUES, RIDERS_PER_TEAM } from '../../data/setup.store';
import { TourStore } from '../../data/tour.store';
import { runLimited } from '../../lib/batch';
import { riderName, searchRiders } from '../../lib/rider-match';
import { Flag } from '../../shared/ui/flag';
import { Icon } from '../../shared/ui/icon';
import { NewRiderDraft, NewRiderForm } from './new-rider-form';
import { CreateRequest, StartlistImport } from './startlist-import';

/** Toets → waarde: 1 = 200 … 9 = 25, 0 = 15, - = 10. */
const VALUE_KEYS: Record<string, number> = Object.fromEntries(
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-'].map((key, i) => [key, RIDER_VALUES[i]]),
);

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && !!target.closest('input, textarea, select');
}

@Component({
  selector: 'app-renners',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Flag, Icon, NewRiderForm, StartlistImport],
  host: { '(document:keydown)': 'onDocumentKey($event)' },
  template: `
    <div class="adm-page">
      <header class="adm-head">
        <div>
          <div class="adm-eyebrow">Stap 3 van 5</div>
          <h1 class="adm-title">Renners en waardes</h1>
          <div class="adm-lead">
            {{ tours.tourRiders().length }} van {{ teams().length * perTeam }} renners ·
            {{ completeTeams() }} van {{ teams().length }} ploegen compleet
            @if (withoutValue()) {
              · <span class="adm-warn">{{ withoutValue() }} zonder waarde</span>
            }
          </div>
        </div>
        <div class="adm-actions">
          <label>
            <span class="sr-only">Overnemen van ronde</span>
            <select class="adm-select" #source>
              @for (t of tours.previousTours(); track t.id) {
                <option [value]="t.id">{{ t.tourName }}</option>
              }
            </select>
          </label>
          <button class="adm-btn" type="button" [disabled]="busy() || !tours.previousTours().length" (click)="copyValues(source.value)">
            Ontbrekende waardes overnemen
          </button>
          <button class="adm-btn" type="button" [disabled]="busy() || !tours.previousTours().length" (click)="copyRosters(source.value)">
            Selecties overnemen
          </button>
        </div>
      </header>

      @if (busyText()) {
        <p class="adm-muted" role="status">{{ busyText() }}</p>
      }

      <div class="adm-split">
        <nav class="side teams adm-card" aria-label="Ploegen">
          @for (team of teams(); track team.id) {
            <button type="button" class="team" [attr.aria-current]="team.id === currentTeam()?.id ? 'true' : null" (click)="teamId.set(team.id)">
              <span class="team-row">
                <span class="team-name">{{ team.teamName }}</span>
                <span class="team-count" [class.full]="count(team) >= perTeam" [class.empty]="!count(team)">{{ count(team) }}/{{ perTeam }}</span>
              </span>
              <span class="team-bar"><span [style.width.%]="(count(team) / perTeam) * 100" [class.full]="count(team) >= perTeam"></span></span>
            </button>
          } @empty {
            <p class="adm-muted">Nog geen ploegen. Kies eerst de ploegen.</p>
          }
          <p class="adm-muted hint">J / K = volgende / vorige ploeg</p>
        </nav>

        <div class="main">
          @if (currentTeam(); as team) {
            <section class="adm-card adm-card--flush" [attr.aria-label]="'Selectie ' + team.teamName">
              <div class="adm-card-head">
                <div class="team-title">
                  <span class="adm-badge">{{ team.teamAbbreviation }}</span>
                  <div>
                    <h2 class="adm-h2">{{ team.teamName }}</h2>
                    <div class="adm-muted">
                      {{ roster().length }} van {{ perTeam }} renners
                      @if (rosterWithoutValue()) {
                        · <span class="adm-warn">{{ rosterWithoutValue() }} zonder waarde</span>
                      }
                    </div>
                  </div>
                </div>
                <div class="adm-muted">In een rij: <kbd>1</kbd> = 200 … <kbd>-</kbd> = 10, <kbd>↓</kbd> volgende</div>
              </div>

              <div class="adm-table-wrap">
                <table class="adm-table roster">
                  <thead>
                    <tr><th>Renner</th><th>Waarde</th><th><span class="sr-only">Acties</span></th></tr>
                  </thead>
                  <tbody>
                    @for (tr of roster(); track tr.id; let i = $index) {
                      <tr
                        tabindex="0"
                        [id]="'row-' + tr.id"
                        [class.is-warn]="!hasValue(tr.waarde)"
                        [class.is-replacing]="replacing()?.id === tr.id"
                        (keydown)="onRowKey($event, tr, i)"
                      >
                        <td class="name-cell">
                          <hws-flag [country]="tr.rider.nationality" />
                          <strong>{{ name(tr.rider) }}</strong>
                        </td>
                        <td>
                          <div class="adm-pills" role="group" [attr.aria-label]="'Waarde ' + name(tr.rider)">
                            @for (v of values; track v) {
                              <button type="button" tabindex="-1" [attr.aria-pressed]="tr.waarde === v" (click)="setValue(tr, v)">{{ v }}</button>
                            }
                          </div>
                        </td>
                        <td class="actions">
                          <button class="hws-icon-btn" type="button" [attr.aria-label]="'Vervang ' + name(tr.rider)" title="Vervangen door een andere renner" (click)="startReplace(tr)">
                            <hws-icon name="swap" [size]="18" />
                          </button>
                          <button class="hws-icon-btn" type="button" [attr.aria-label]="'Verwijder ' + name(tr.rider)" (click)="remove(tr)">
                            <hws-icon name="close" [size]="18" />
                          </button>
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>

              <div class="add" [class.replace]="replacing()">
                <div class="add-head">
                  <label class="adm-label" for="add-rider">
                    <span>
                      @if (replacing(); as old) {
                        Vervang <strong>{{ name(old.rider) }}</strong> door…
                      } @else {
                        Renner {{ roster().length + 1 }} toevoegen
                      }
                    </span>
                  </label>
                  @if (replacing()) {
                    <button class="adm-btn" type="button" (click)="cancelReplace()">Annuleer</button>
                  }
                </div>
                <input
                  #search
                  id="add-rider"
                  class="adm-input"
                  type="search"
                  autocomplete="off"
                  placeholder="Typ een naam…  ( / )"
                  [value]="query()"
                  (input)="query.set($any($event.target).value); active.set(0)"
                  (keydown)="onSearchKey($event)"
                />
                @if (query().length >= 2) {
                  <div class="adm-dropdown" role="listbox" aria-label="Zoekresultaten">
                    @for (r of results(); track r.id; let i = $index) {
                      <button type="button" role="option" [class.is-active]="i === active()" [attr.aria-selected]="i === active()" (click)="pick(r)">
                        <hws-flag [country]="r.nationality" size="small" />
                        {{ name(r) }}
                      </button>
                    } @empty {
                      <button type="button" class="is-active" (click)="openNewRider(query(), team)">
                        <hws-icon name="plus" [size]="16" /> Nieuwe renner "{{ query() }}" aanmaken
                      </button>
                    }
                  </div>
                }
              </div>
            </section>
          }

          @if (draft(); as d) {
            <app-new-rider-form
              [draft]="d.draft"
              [teamName]="d.team?.teamName ?? null"
              (created)="onCreated($event)"
              (cancelled)="draft.set(null)"
            />
          }

          @if (tours.tourId(); as tourId) {
            <app-startlist-import
              [tourId]="tourId"
              [teams]="teams()"
              [riders]="riders.value()"
              [existing]="existingRiderIds()"
              (imported)="tours.teams.reload()"
              (createRider)="onCreateRequest($event)"
            />
          }
        </div>
      </div>
    </div>
  `,
  styles: `
    .teams {
      max-width: 260px;
      padding: 8px;
      gap: 2px;
    }
    .team {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 10px 12px;
      border: 0;
      border-radius: var(--hws-radius-sm);
      background: transparent;
      font: inherit;
      text-align: left;
      cursor: pointer;
      color: var(--hws-ink);
    }
    .team[aria-current='true'] {
      background: var(--hws-primary-soft);
      font-weight: 700;
    }
    .team-row {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      font-size: 14px;
    }
    .team-name {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .team-count {
      font-weight: 600;
      color: var(--hws-rank-down);
    }
    .team-count.full {
      color: var(--hws-primary-strong);
    }
    .team-count.empty {
      color: var(--hws-muted);
    }
    .team-bar {
      height: 4px;
      border-radius: 999px;
      background: var(--hws-line);
      overflow: hidden;
    }
    .team-bar span {
      display: block;
      height: 100%;
      background: var(--hws-accent);
    }
    .team-bar span.full {
      background: var(--hws-primary);
    }
    .hint {
      padding: 8px 12px;
      font-size: 13px;
    }
    .team-title {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .roster {
      min-width: 720px;
    }
    .roster tr:focus-visible {
      outline: 2px solid var(--hws-primary);
      outline-offset: -2px;
    }
    .name-cell {
      white-space: nowrap;
    }
    .name-cell hws-flag {
      margin-right: 10px;
      vertical-align: middle;
    }
    .actions {
      text-align: right;
      white-space: nowrap;
    }
    .add {
      padding: 12px 20px 16px;
      border-top: 1px solid var(--hws-line);
      max-width: 480px;
    }
    .add.replace {
      background: var(--hws-primary-soft);
    }
    .add-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .roster tr.is-replacing td {
      background: var(--hws-primary-soft);
    }
    .add input {
      width: 100%;
      margin-top: 6px;
    }
  `,
})
export class RennersPage {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly tours = inject(TourStore);

  protected readonly values = RIDER_VALUES;
  protected readonly perTeam = RIDERS_PER_TEAM;
  protected readonly hasValue = hasValue;
  protected readonly name = riderName;

  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('search');

  protected readonly riders = rxResource({ stream: () => this.api.riders(), defaultValue: [] });

  protected readonly teams = computed(() =>
    [...this.tours.teams.value()].sort((a, b) => a.teamName.localeCompare(b.teamName)),
  );

  /** Start bij de eerste ploeg die nog niet compleet is. */
  protected readonly teamId = linkedSignal<Team[], string | null>({
    source: this.teams,
    computation: (teams, previous) =>
      previous?.value && teams.some(t => t.id === previous.value)
        ? previous.value
        : (teams.find(t => this.count(t) < RIDERS_PER_TEAM) ?? teams[0])?.id ?? null,
  });
  protected readonly currentTeam = computed(() => this.teams().find(t => t.id === this.teamId()) ?? null);

  protected readonly roster = computed(() =>
    [...(this.currentTeam()?.tourRiders ?? [])].sort((a, b) => a.rider.surName.localeCompare(b.rider.surName)),
  );
  protected readonly rosterWithoutValue = computed(() => this.roster().filter(tr => !hasValue(tr.waarde)).length);

  protected readonly completeTeams = computed(() => this.teams().filter(t => this.count(t) >= RIDERS_PER_TEAM).length);
  protected readonly withoutValue = computed(() => this.tours.tourRiders().filter(tr => !hasValue(tr.waarde)).length);
  protected readonly existingRiderIds = computed(() => new Set(this.tours.tourRiders().map(tr => tr.rider.id)));

  protected readonly query = signal('');
  protected readonly active = signal(0);
  protected readonly results = computed(() => {
    const existing = this.existingRiderIds();
    return searchRiders(
      this.query(),
      this.riders.value().filter(r => !existing.has(r.id)),
      r => r,
    );
  });

  /** De renner die vervangen wordt; het zoekveld kiest dan de vervanger in plaats van een extra renner. */
  protected readonly replacing = signal<TourRider | null>(null);

  protected readonly draft = signal<{ draft: NewRiderDraft; team: Team | null } | null>(null);
  protected readonly busy = signal(false);
  protected readonly busyText = signal('');

  /** Na toevoegen: focus op de nieuwe rij zodra die er is, zodat je direct de waarde kiest. */
  private readonly focusRiderId = signal<string | null>(null);

  constructor() {
    effect(() => {
      const riderId = this.focusRiderId();
      const row = this.roster().find(tr => tr.rider.id === riderId);
      if (row) {
        this.focusRiderId.set(null);
        setTimeout(() => this.focusRow(row.id));
      }
    });
  }

  protected count(team: Team): number {
    return team.tourRiders?.length ?? 0;
  }

  // Toetsenbord

  protected onDocumentKey(event: KeyboardEvent) {
    if (isTyping(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === '/') {
      event.preventDefault();
      this.searchInput()?.nativeElement.focus();
    } else if (event.key === 'j' || event.key === 'k') {
      const teams = this.teams();
      const index = teams.findIndex(t => t.id === this.teamId());
      const next = teams[index + (event.key === 'j' ? 1 : -1)];
      if (next) this.teamId.set(next.id);
    }
  }

  protected onRowKey(event: KeyboardEvent, tr: TourRider, index: number) {
    const value = VALUE_KEYS[event.key];
    if (value !== undefined) {
      event.preventDefault();
      event.stopPropagation();
      this.setValue(tr, value);
      this.focusIndex(index + 1);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.focusIndex(index + (event.key === 'ArrowDown' ? 1 : -1));
    }
  }

  protected onSearchKey(event: KeyboardEvent) {
    const results = this.results();
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.active.update(i => Math.min(i + 1, Math.max(results.length - 1, 0)));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.active.update(i => Math.max(i - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const rider = results[this.active()];
      if (rider) this.pick(rider);
      else if (this.query().length >= 2 && this.currentTeam()) this.openNewRider(this.query(), this.currentTeam()!);
    } else if (event.key === 'Escape') {
      this.query.set('');
      this.replacing.set(null);
    }
  }

  private focusIndex(index: number) {
    const row = this.roster()[index];
    if (row) this.focusRow(row.id);
    else this.searchInput()?.nativeElement.focus();
  }

  private focusRow(tourRiderId: string) {
    this.host.nativeElement.querySelector<HTMLElement>(`#row-${CSS.escape(tourRiderId)}`)?.focus();
  }

  // Wijzigingen

  /** Werkt een renner lokaal bij, zodat de waarde direct zichtbaar is. */
  private patchLocal(tourRiderId: string, patch: Partial<TourRider>) {
    this.tours.teams.value.update(teams =>
      teams.map(t => ({
        ...t,
        tourRiders: t.tourRiders?.map(tr => (tr.id === tourRiderId ? { ...tr, ...patch } : tr)),
      })),
    );
  }

  protected async setValue(tr: TourRider, waarde: number) {
    if (tr.waarde === waarde) return;
    const previous = tr.waarde;
    this.patchLocal(tr.id, { waarde });
    try {
      await firstValueFrom(this.api.updateTourRider({ id: tr.id, waarde }));
    } catch (err) {
      this.patchLocal(tr.id, { waarde: previous });
      this.toast.show(errorMessage(err, `Waarde van ${riderName(tr.rider)} niet opgeslagen`), 'error');
    }
  }

  protected async add(rider: Rider, team: Team | null = this.currentTeam()) {
    const tourId = this.tours.tourId();
    if (!tourId || !team) return;
    this.query.set('');
    this.active.set(0);
    try {
      await firstValueFrom(this.api.addTourRider(tourId, team.id, rider.id, 0));
      if (team.id === this.teamId()) this.focusRiderId.set(rider.id);
      this.tours.teams.reload();
    } catch (err) {
      this.toast.show(errorMessage(err, `${riderName(rider)} toevoegen mislukt`), 'error');
    }
  }

  /** Uit de zoekresultaten: vervangen als er een renner vervangen wordt, anders toevoegen. */
  protected pick(rider: Rider) {
    const old = this.replacing();
    return old ? this.replace(old, rider) : this.add(rider);
  }

  protected startReplace(tr: TourRider) {
    this.replacing.set(tr);
    this.query.set('');
    this.active.set(0);
    this.searchInput()?.nativeElement.focus();
  }

  protected cancelReplace() {
    this.replacing.set(null);
    this.query.set('');
  }

  protected async replace(old: TourRider, rider: Rider) {
    const message =
      `${riderName(old.rider)} vervangen door ${riderName(rider)}?\n\n` +
      `Ploeg en waarde blijven gelijk. Deelnemers die ${riderName(old.rider)} kozen, krijgen ${riderName(rider)} in hun team.`;
    if (!confirm(message)) return;
    this.query.set('');
    this.active.set(0);
    try {
      const { teams } = await firstValueFrom(this.api.replaceTourRider(old.id, rider.id));
      this.replacing.set(null);
      this.tours.teams.reload();
      this.toast.show(`${riderName(old.rider)} vervangen door ${riderName(rider)} · ${teams} ${teams === 1 ? 'team' : 'teams'} aangepast`, 'success');
    } catch (err) {
      this.toast.show(errorMessage(err, 'Vervangen mislukt'), 'error');
    }
  }

  protected async remove(tr: TourRider) {
    try {
      await firstValueFrom(this.api.deleteTourRider(tr.id));
      this.tours.teams.reload();
    } catch (err) {
      this.toast.show(errorMessage(err, 'Verwijderen mislukt'), 'error');
    }
  }

  protected openNewRider(text: string, team: Team | null) {
    const words = text.trim().split(/\s+/);
    const draft =
      words.length > 1
        ? { firstName: words.slice(0, -1).join(' '), surName: words.at(-1)! }
        : { firstName: '', surName: text.trim() };
    this.draft.set({ draft, team });
    this.query.set('');
  }

  protected onCreateRequest(request: CreateRequest) {
    this.draft.set({ draft: { firstName: request.firstName, surName: request.surName }, team: request.team });
  }

  protected async onCreated(rider: Rider) {
    const team = this.draft()?.team ?? null;
    this.draft.set(null);
    this.riders.reload();
    const old = this.replacing();
    if (old) {
      await this.replace(old, rider);
    } else if (team) {
      await this.add(rider, team);
      this.toast.show(`${riderName(rider)} aangemaakt en toegevoegd aan ${team.teamName}`, 'success');
    } else {
      this.toast.show(`${riderName(rider)} aangemaakt`, 'success');
    }
  }

  // Overnemen van een eerdere ronde

  /** Vult de waarde in bij renners zonder waarde, als ze in de gekozen ronde een waarde hadden. */
  protected async copyValues(sourceTourId: string) {
    await this.withBusy(async () => {
      const previous = await firstValueFrom(this.api.tourRiders(sourceTourId));
      const byRider = new Map(previous.filter(p => hasValue(p.waarde)).map(p => [p.rider.id, p.waarde]));
      const targets = this.tours.tourRiders().filter(tr => !hasValue(tr.waarde) && byRider.has(tr.rider.id));
      if (!targets.length) {
        this.toast.show('Geen renners gevonden om een waarde over te nemen');
        return;
      }
      const results = await runLimited(
        targets,
        5,
        tr => firstValueFrom(this.api.updateTourRider({ id: tr.id, waarde: byRider.get(tr.rider.id)! })),
        (done, total) => this.busyText.set(`Waardes overnemen… ${done}/${total}`),
      );
      this.report(results, 'waardes overgenomen');
    });
  }

  /** Zet de renners van dezelfde ploegen uit de gekozen ronde erbij, met hun oude waarde. */
  protected async copyRosters(sourceTourId: string) {
    const tourId = this.tours.tourId();
    if (!tourId) return;
    await this.withBusy(async () => {
      const previousTeams = await firstValueFrom(this.api.teamsForTour(sourceTourId));
      const currentIds = new Set(this.teams().map(t => t.id));
      const existing = this.existingRiderIds();
      const targets = previousTeams
        .filter(t => currentIds.has(t.id))
        .flatMap(t => (t.tourRiders ?? []).map(tr => ({ teamId: t.id, tr })))
        .filter(({ tr }) => !existing.has(tr.rider.id));
      if (!targets.length) {
        this.toast.show('Niets over te nemen: deze renners staan er al in');
        return;
      }
      const results = await runLimited(
        targets,
        5,
        ({ teamId, tr }) =>
          firstValueFrom(this.api.addTourRider(tourId, teamId, tr.rider.id, hasValue(tr.waarde) ? tr.waarde : 0)),
        (done, total) => this.busyText.set(`Selecties overnemen… ${done}/${total}`),
      );
      this.report(results, 'renners overgenomen. Controleer de selecties.');
    });
  }

  private report(results: PromiseSettledResult<unknown>[], label: string) {
    const failed = results.filter(r => r.status === 'rejected').length;
    const ok = results.length - failed;
    this.toast.show(failed ? `${ok} ${label} ${failed} mislukt.` : `${ok} ${label}`, failed ? 'error' : 'success');
  }

  private async withBusy(fn: () => Promise<void>) {
    this.busy.set(true);
    try {
      await fn();
    } catch (err) {
      this.toast.show(errorMessage(err), 'error');
    } finally {
      this.busy.set(false);
      this.busyText.set('');
      this.tours.teams.reload();
    }
  }
}
