import { CdkDrag, CdkDragDrop, CdkDragHandle, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, model, signal } from '@angular/core';
import { TourRider } from '../core/models';
import { riderName, searchRiders } from '../lib/rider-match';
import { Flag } from './ui/flag';
import { Icon } from './ui/icon';

/** Een renner van de ronde; `team` is gevuld als hij uit TourStore.tourRiders komt. */
export type RankedRider = TourRider;

/**
 * Een top-N invoeren met het toetsenbord: typ een naam, Enter zet hem op de volgende plaats.
 * Volgorde aanpassen met slepen of Alt + ↑/↓ op een regel.
 */
@Component({
  selector: 'app-ranking-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CdkDropList, CdkDrag, CdkDragHandle, Flag, Icon],
  template: `
    <ol class="list" cdkDropList (cdkDropListDropped)="drop($event)" [attr.aria-label]="label()">
      @for (tr of entries(); track tr.id; let i = $index) {
        <li cdkDrag class="entry" tabindex="0" [id]="'entry-' + tr.id" (keydown)="onEntryKey($event, i)">
          <span class="pos num" [class.podium]="i < 3">{{ i + 1 }}</span>
          <span class="grip" cdkDragHandle aria-hidden="true"><hws-icon name="grip" [size]="16" /></span>
          <hws-flag [country]="tr.rider.nationality" size="small" />
          <span class="name">{{ name(tr) }}</span>
          <span class="team adm-muted">{{ tr.team?.teamAbbreviation }}</span>
          @if (pickCounts(); as counts) {
            <span class="picks adm-muted" title="Aantal deelnemers met deze renner">{{ counts.get(tr.id) ?? 0 }}×</span>
          }
          <button class="hws-icon-btn remove" type="button" [attr.aria-label]="'Verwijder ' + name(tr)" (click)="removeAt(i)">
            <hws-icon name="close" [size]="16" />
          </button>
        </li>
      }
    </ol>

    @if (entries().length < max()) {
      <div class="add">
        <span class="pos num">{{ entries().length + 1 }}</span>
        <div class="field">
          <label class="sr-only" for="ranking-search">Renner op plaats {{ entries().length + 1 }}</label>
          <input
            #search
            id="ranking-search"
            class="adm-input"
            type="search"
            autocomplete="off"
            placeholder="Typ een naam…"
            [value]="query()"
            (input)="query.set($any($event.target).value); active.set(0)"
            (keydown)="onSearchKey($event)"
          />
          @if (query().length >= 2) {
            <div class="adm-dropdown" role="listbox" aria-label="Zoekresultaten">
              @for (r of results(); track r.id; let i = $index) {
                <button type="button" role="option" [class.is-active]="i === active()" [attr.aria-selected]="i === active()" (click)="addRider(r)">
                  <hws-flag [country]="r.rider.nationality" size="small" />
                  {{ name(r) }}
                  <span class="adm-muted">{{ r.team?.teamAbbreviation }}</span>
                </button>
              } @empty {
                <div class="none adm-muted">Geen renner in deze ronde gevonden</div>
              }
            </div>
          }
        </div>
      </div>
    }
  `,
  styles: `
    .list {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .entry {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 0 12px 0 20px;
      min-height: 44px;
      border-bottom: 1px solid var(--hws-line);
      background: var(--hws-surface);
    }
    .entry:focus-visible {
      outline: 2px solid var(--hws-primary);
      outline-offset: -2px;
    }
    .pos {
      width: 28px;
      font-size: 18px;
      color: var(--hws-ink-3);
    }
    .pos.podium {
      color: var(--hws-primary);
    }
    .grip {
      cursor: grab;
      color: var(--hws-muted);
      display: inline-flex;
    }
    .name {
      flex: 1;
      min-width: 0;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .team,
    .picks {
      font-size: 13px;
      white-space: nowrap;
    }
    .remove {
      width: 36px;
      height: 36px;
      color: var(--hws-muted);
    }
    .add {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 10px 20px 14px;
    }
    .add .pos {
      padding-top: 12px;
    }
    .field {
      flex: 1;
      max-width: 460px;
    }
    .field input {
      width: 100%;
      border: 2px solid var(--hws-primary);
    }
    .none {
      padding: 12px 14px;
      font-size: 14px;
    }
    .cdk-drag-preview {
      box-shadow: 0 8px 24px rgba(15, 30, 31, 0.2);
    }
    .cdk-drag-placeholder {
      opacity: 0.3;
    }
  `,
})
export class RankingEditor {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly entries = model.required<RankedRider[]>();
  /** Renners waaruit gekozen kan worden. */
  readonly candidates = input.required<RankedRider[]>();
  readonly max = input(20);
  readonly label = input('Uitslag');
  /** Optioneel: hoe vaak elke renner (tourrider-id) gekozen is. */
  readonly pickCounts = input<Map<string, number> | null>(null);

  protected readonly query = signal('');
  protected readonly active = signal(0);

  protected readonly results = computed(() => {
    const taken = new Set(this.entries().map(e => e.id));
    return searchRiders(
      this.query(),
      this.candidates().filter(c => !taken.has(c.id)),
      c => c.rider,
    );
  });

  protected name(tr: RankedRider): string {
    return riderName(tr.rider);
  }

  protected addRider(tr: RankedRider) {
    this.entries.update(list => [...list, tr]);
    this.query.set('');
    this.active.set(0);
    setTimeout(() => this.host.nativeElement.querySelector<HTMLInputElement>('#ranking-search')?.focus());
  }

  protected removeAt(index: number) {
    this.entries.update(list => list.filter((_, i) => i !== index));
  }

  protected drop(event: CdkDragDrop<RankedRider[]>) {
    this.move(event.previousIndex, event.currentIndex);
  }

  private move(from: number, to: number) {
    if (to < 0 || to >= this.entries().length || from === to) return;
    const list = [...this.entries()];
    moveItemInArray(list, from, to);
    this.entries.set(list);
  }

  protected onEntryKey(event: KeyboardEvent, index: number) {
    const up = event.key === 'ArrowUp';
    const down = event.key === 'ArrowDown';
    if ((up || down) && event.altKey) {
      event.preventDefault();
      const id = this.entries()[index].id;
      this.move(index, index + (up ? -1 : 1));
      setTimeout(() => this.focusEntry(id));
    } else if (up || down) {
      event.preventDefault();
      const next = this.entries()[index + (up ? -1 : 1)];
      if (next) this.focusEntry(next.id);
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      this.removeAt(index);
    }
  }

  private focusEntry(id: string) {
    this.host.nativeElement.querySelector<HTMLElement>(`#entry-${CSS.escape(id)}`)?.focus();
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
      const pick = results[this.active()];
      if (pick) this.addRider(pick);
    } else if (event.key === 'Escape') {
      this.query.set('');
    }
  }
}
