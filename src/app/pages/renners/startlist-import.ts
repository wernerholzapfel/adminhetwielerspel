import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Rider, Team } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { runLimited } from '../../lib/batch';
import { matchRider, matchTeam, riderName } from '../../lib/rider-match';
import { parseStartlist, splitName } from '../../lib/startlist-parser';

type Status = 'ok' | 'twijfel' | 'nieuw' | 'geen-ploeg' | 'al-in-ronde';

interface Row {
  key: string;
  name: string;
  teamLabel: string;
  team: Team | null;
  status: Status;
  rider: Rider | null;
  candidates: Rider[];
}

export interface CreateRequest {
  firstName: string;
  surName: string;
  team: Team | null;
}

/** Plak een startlijst: renners worden herkend en in één keer in hun ploeg gezet (zonder waarde). */
@Component({
  selector: 'app-startlist-import',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="adm-card" aria-label="Startlijst plakken">
      <div class="head">
        <h2 class="adm-h2">Startlijst plakken</h2>
        <span class="adm-muted">Ploegnaam op een regel, daaronder "1 POGAČAR Tadej". Tabellen met tabs werken ook.</span>
      </div>
      <div class="cols">
        <label class="adm-label paste">
          Tekst
          <textarea class="adm-textarea" rows="10" [value]="text()" (input)="text.set($any($event.target).value)"></textarea>
        </label>
        <div class="result">
          <div class="adm-label">Resultaat</div>
          <div class="stats">
            <div class="stat ok"><span class="num">{{ counts().ok }}</span>herkend</div>
            <div class="stat warn"><span class="num">{{ counts().twijfel }}</span>twijfel</div>
            <div class="stat bad"><span class="num">{{ counts().nieuw + counts().geenPloeg }}</span>nieuw of zonder ploeg</div>
          </div>
          @if (counts().alInRonde) {
            <p class="adm-muted">{{ counts().alInRonde }} renners staan al in de ronde en worden overgeslagen.</p>
          }
          <ul class="issues">
            @for (row of issues(); track row.key) {
              <li>
                @switch (row.status) {
                  @case ('twijfel') {
                    <span>"{{ row.name }}"</span>
                    <select class="adm-select small" [attr.aria-label]="'Renner voor ' + row.name" (change)="pick(row.key, $any($event.target).value)">
                      <option value="">Kies…</option>
                      @for (c of row.candidates; track c.id) {
                        <option [value]="c.id">{{ fullName(c) }} ({{ c.nationality }})</option>
                      }
                    </select>
                  }
                  @case ('nieuw') {
                    <span>"{{ row.name }}" niet gevonden</span>
                    <button class="adm-btn adm-btn--small" type="button" (click)="create(row)">Aanmaken</button>
                  }
                  @case ('geen-ploeg') {
                    <span>"{{ row.name }}": ploeg "{{ row.teamLabel }}" niet in de ronde</span>
                  }
                }
              </li>
            }
          </ul>
          <button class="adm-btn adm-btn--primary" type="button" [disabled]="busy() || !toAdd().length" (click)="importAll()">
            @if (busy()) {
              Bezig… {{ progress() }}
            } @else {
              {{ toAdd().length }} renners in hun ploeg zetten
            }
          </button>
        </div>
      </div>
    </section>
  `,
  styles: `
    .head {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      gap: 8px;
      align-items: baseline;
    }
    .cols {
      display: flex;
      flex-wrap: wrap;
      gap: 16px;
    }
    .paste {
      flex: 1 1 280px;
    }
    .result {
      flex: 1 1 320px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .stats {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
    }
    .stat {
      border-radius: var(--hws-radius-sm);
      padding: 10px 12px;
      font-size: 13px;
    }
    .stat .num {
      display: block;
      font-size: 28px;
    }
    .ok {
      background: var(--hws-primary-soft);
      color: var(--hws-primary-strong);
    }
    .warn {
      background: var(--hws-own);
      color: var(--hws-on-own);
    }
    .bad {
      background: var(--hws-penalty-soft);
      color: var(--hws-penalty);
    }
    .issues {
      margin: 0;
      padding: 0;
      list-style: none;
      font-size: 14px;
      max-height: 240px;
      overflow-y: auto;
    }
    .issues li {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      padding: 6px 0;
      border-bottom: 1px solid var(--hws-line);
    }
    .small {
      min-height: 32px;
      max-width: 220px;
    }
  `,
})
export class StartlistImport {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  readonly tourId = input.required<string>();
  readonly teams = input.required<Team[]>();
  readonly riders = input.required<Rider[]>();
  /** Renner-id's die al in de ronde zitten. */
  readonly existing = input.required<Set<string>>();

  readonly imported = output<void>();
  readonly createRider = output<CreateRequest>();

  protected readonly text = signal('');
  protected readonly busy = signal(false);
  protected readonly progress = signal('');
  /** Keuzes bij twijfel: regel → renner-id. */
  private readonly picks = signal<Record<string, string>>({});

  protected readonly fullName = riderName;

  protected readonly rows = computed<Row[]>(() => {
    const riders = this.riders();
    const byId = new Map(riders.map(r => [r.id, r]));
    return parseStartlist(this.text()).map((entry, i) => {
      const key = `${i}-${entry.name}`;
      const team = entry.teamName ? matchTeam(entry.teamName, this.teams()) : null;
      const match = matchRider(entry.name, riders);
      const picked = byId.get(this.picks()[key] ?? '') ?? null;
      const rider = match.kind === 'exact' ? match.rider : picked;
      const candidates = match.kind === 'fuzzy' ? match.candidates : [];
      let status: Status;
      if (rider && this.existing().has(rider.id)) status = 'al-in-ronde';
      else if (!team) status = 'geen-ploeg';
      else if (rider) status = 'ok';
      else status = match.kind === 'fuzzy' ? 'twijfel' : 'nieuw';
      return { key, name: entry.name, teamLabel: entry.teamName ?? '', team, status, rider, candidates };
    });
  });

  protected readonly counts = computed(() => {
    const rows = this.rows();
    const n = (s: Status) => rows.filter(r => r.status === s).length;
    return { ok: n('ok'), twijfel: n('twijfel'), nieuw: n('nieuw'), geenPloeg: n('geen-ploeg'), alInRonde: n('al-in-ronde') };
  });

  protected readonly issues = computed(() =>
    this.rows().filter(r => r.status === 'twijfel' || r.status === 'nieuw' || r.status === 'geen-ploeg'),
  );

  protected readonly toAdd = computed(() => this.rows().filter(r => r.status === 'ok' && r.rider && r.team));

  protected pick(key: string, riderId: string) {
    this.picks.update(p => ({ ...p, [key]: riderId }));
  }

  protected create(row: Row) {
    this.createRider.emit({ ...splitName(row.name), team: row.team });
  }

  protected async importAll() {
    const rows = this.toAdd();
    this.busy.set(true);
    const results = await runLimited(
      rows,
      5,
      row => firstValueFrom(this.api.addTourRider(this.tourId(), row.team!.id, row.rider!.id, 0)),
      (done, total) => this.progress.set(`${done}/${total}`),
    );
    this.busy.set(false);
    const failed = results.filter(r => r.status === 'rejected').length;
    if (failed) {
      this.toast.show(`${rows.length - failed} toegevoegd, ${failed} mislukt. Probeer opnieuw.`, 'error');
    } else {
      this.toast.show(`${rows.length} renners toegevoegd. Vul nu de waardes in.`, 'success');
    }
    this.imported.emit();
  }
}
