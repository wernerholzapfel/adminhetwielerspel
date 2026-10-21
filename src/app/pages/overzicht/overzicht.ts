import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SetupStore } from '../../data/setup.store';
import { TourStore } from '../../data/tour.store';
import { Icon } from '../../shared/ui/icon';

@Component({
  selector: 'app-overzicht',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, DatePipe, Icon],
  template: `
    <div class="adm-page">
      <header class="adm-head">
        <div>
          <div class="adm-eyebrow">Ronde klaarzetten</div>
          <h1 class="adm-title">{{ tour()?.tourName ?? 'Geen ronde' }}</h1>
          @if (tour(); as t) {
            <div class="adm-lead">
              Start {{ t.startDate | date: 'EEE d MMM y' }} ·
              @if (t.deadline) {
                Deadline inschrijving {{ t.deadline | date: 'EEE d MMM HH:mm' }}
              } @else {
                <span class="adm-warn">Nog geen deadline</span>
              }
              · {{ tours.etappes.value().length }} etappes
            </div>
          }
        </div>
        <div class="adm-actions">
          <a class="adm-btn" routerLink="/ronde">Ronde bewerken</a>
          <a class="adm-btn adm-btn--accent" routerLink="/ronde" [class.is-disabled]="!setup.readyToOpen()">
            {{ tour()?.isActive ? 'Inschrijving staat open' : 'Inschrijving openen' }}
          </a>
        </div>
      </header>

      <section class="adm-card" aria-label="Voortgang">
        <div class="progress-head">
          <strong>{{ setup.doneCount() }} van 5 stappen klaar</strong>
          <span class="adm-muted">
            @if (setup.blockers().length) {
              Nog {{ setup.blockers().length }} punten open
            } @else {
              Alles staat klaar
            }
          </span>
        </div>
        <div class="bar" role="progressbar" aria-label="Voortgang" [attr.aria-valuenow]="setup.doneCount()" aria-valuemin="0" aria-valuemax="5">
          <span [style.width.%]="setup.doneCount() * 20"></span>
        </div>
      </section>

      <div class="adm-split">
        <section class="main" aria-label="Stappen">
          @for (step of setup.steps(); track step.key; let i = $index) {
            <article class="step" [class.is-current]="step.state === 'current'">
              <div class="num" [class]="'num num--' + step.state">
                @if (step.done) {
                  <hws-icon name="check" [size]="18" [stroke]="3" />
                } @else {
                  {{ i + 1 }}
                }
              </div>
              <div class="body">
                <div class="title-row">
                  <h2 class="adm-h2">{{ step.title }}</h2>
                  <span class="adm-chip" [class.adm-chip--done]="step.done" [class.adm-chip--busy]="step.state === 'current'">
                    {{ step.done ? 'Klaar' : step.state === 'current' ? 'Bezig' : 'Te doen' }}
                  </span>
                </div>
                <div class="detail">{{ step.detail }}</div>
              </div>
              <a class="adm-btn" [class.adm-btn--primary]="step.state === 'current'" [routerLink]="step.route">
                {{ step.done ? 'Bekijken' : step.state === 'current' ? 'Verder' : 'Starten' }}
              </a>
            </article>
          }
        </section>

        <aside class="side">
          <section class="adm-card">
            <h2 class="adm-h2">Wat ontbreekt nog</h2>
            @if (setup.loading()) {
              <p class="adm-muted">Laden…</p>
            } @else if (setup.blockers().length) {
              <ul class="blockers">
                @for (b of setup.blockers(); track b.text) {
                  <li>
                    <a [routerLink]="b.route">
                      <span>{{ b.text }}</span>
                      <span class="adm-warn">{{ b.count }}</span>
                    </a>
                  </li>
                }
              </ul>
            } @else {
              <p class="adm-muted">Niets. De ronde staat klaar.</p>
            }
          </section>

          <section class="adm-card">
            <h2 class="adm-h2">Sneltoetsen</h2>
            <div class="keys">
              <span>Renner zoeken</span><kbd>/</kbd>
              <span>Volgende / vorige ploeg</span><kbd>J / K</kbd>
              <span>Waarde kiezen</span><kbd>1 – 9, 0, -</kbd>
              <span>Volgende renner</span><kbd>↓</kbd>
            </div>
          </section>
        </aside>
      </div>
    </div>
  `,
  styles: `
    .progress-head {
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      font-size: 17px;
    }
    .bar {
      height: 10px;
      border-radius: 999px;
      background: var(--hws-surface-2);
      overflow: hidden;
    }
    .bar span {
      display: block;
      height: 100%;
      background: var(--hws-primary);
    }
    .step {
      background: var(--hws-surface);
      border-radius: var(--hws-radius-lg);
      padding: 18px 20px;
      display: flex;
      align-items: center;
      gap: 16px;
      border: 2px solid transparent;
    }
    .step.is-current {
      border-color: var(--hws-own-line);
    }
    .num {
      flex: 0 0 auto;
      width: 40px;
      height: 40px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: var(--hws-font-display);
      font-weight: 700;
      font-size: 20px;
    }
    .num--done {
      background: var(--hws-primary);
      color: #ffffff;
    }
    .num--current {
      background: var(--hws-accent);
      color: var(--hws-on-accent);
    }
    .num--todo {
      box-shadow: inset 0 0 0 2px var(--hws-line-strong);
      color: var(--hws-muted);
    }
    .body {
      flex: 1;
      min-width: 0;
    }
    .title-row {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .detail {
      margin-top: 4px;
      color: var(--hws-ink-3);
    }
    .blockers {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .blockers a {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 0;
      border-bottom: 1px solid var(--hws-line);
      text-decoration: none;
      color: var(--hws-ink);
    }
    .keys {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 8px 12px;
      font-size: 14px;
      color: var(--hws-ink-3);
    }
    .is-disabled {
      opacity: 0.6;
    }
  `,
})
export class OverzichtPage {
  protected readonly tours = inject(TourStore);
  protected readonly setup = inject(SetupStore);
  protected readonly tour = computed(() => this.tours.tour());
}
