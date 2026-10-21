import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { SetupStore } from '../data/setup.store';
import { TourStore } from '../data/tour.store';
import { Icon, IconName } from './ui/icon';
import { Logo } from './ui/logo';

interface NavLink {
  label: string;
  route: string;
  icon: IconName;
}

/** Zijmenu met de rondewissel, de stappen om een ronde klaar te zetten en de schermen tijdens de ronde. */
@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, Logo],
  template: `
    <div class="layout">
      <nav aria-label="Hoofdmenu">
        <a class="brand" routerLink="/overzicht">
          <span class="mark"><hws-logo [size]="22" /></span>
          <span>
            <span class="name">Het Wielerspel</span>
            <span class="sub">Admin</span>
          </span>
        </a>

        <label class="tour">
          <span class="sr-only">Ronde</span>
          <select [value]="tours.tourId() ?? ''" (change)="selectTour($event)">
            @for (t of tours.tours.value(); track t.id) {
              <option [value]="t.id">{{ t.tourName }}{{ t.isActive ? ' (actief)' : '' }}</option>
            }
          </select>
          <span class="tour-state">{{ setup.doneCount() }} van 5 stappen klaar</span>
        </label>

        <div class="group">
          <div class="group-title">Klaarzetten</div>
          <a routerLink="/overzicht" routerLinkActive="active" ariaCurrentWhenActive="page">
            <hws-icon name="home" [size]="18" />Overzicht
          </a>
          @for (step of setup.steps(); track step.key; let i = $index) {
            <a [routerLink]="step.route" routerLinkActive="active" ariaCurrentWhenActive="page" [routerLinkActiveOptions]="{ exact: true }">
              <span class="dot" [class]="'dot dot--' + step.state">
                @if (step.done) {
                  <hws-icon name="check" [size]="12" [stroke]="3" />
                } @else {
                  {{ i + 1 }}
                }
              </span>
              {{ step.title }}
            </a>
          }
        </div>

        <div class="group">
          <div class="group-title">Tijdens de ronde</div>
          @for (link of duringTour; track link.route) {
            <a [routerLink]="link.route" routerLinkActive="active" ariaCurrentWhenActive="page">
              <hws-icon [name]="link.icon" [size]="18" />{{ link.label }}
            </a>
          }
        </div>

        <div class="user">
          <span>{{ auth.user()?.displayName || auth.user()?.email }}</span>
          <button type="button" (click)="logout()">Uitloggen</button>
        </div>
      </nav>

      <main>
        <router-outlet />
      </main>
    </div>
  `,
  styles: `
    .layout {
      display: flex;
      flex-wrap: wrap;
      min-height: 100vh;
    }
    nav {
      flex: 1 1 240px;
      max-width: 260px;
      background: var(--hws-ink);
      color: var(--hws-on-primary-muted);
      padding: 24px 16px;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      gap: 24px;
    }
    main {
      flex: 999 1 560px;
      min-width: 0;
    }
    @media (max-width: 820px) {
      nav {
        max-width: none;
      }
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 0 8px;
      text-decoration: none;
    }
    .mark {
      width: 36px;
      height: 36px;
      border-radius: 10px;
      background: var(--hws-primary);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .name {
      display: block;
      font-family: var(--hws-font-display);
      font-weight: 700;
      font-size: 20px;
      color: #ffffff;
      line-height: 1;
    }
    .sub {
      display: block;
      font-size: 13px;
      color: #9fb3b4;
    }
    .tour {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .tour select {
      min-height: 44px;
      padding: 0 10px;
      border-radius: 12px;
      border: 1px solid var(--hws-ink-3);
      background: var(--hws-ink-2);
      color: #ffffff;
      font: inherit;
      font-weight: 600;
    }
    .tour-state {
      padding: 0 4px;
      font-size: 12px;
      font-weight: 600;
      color: var(--hws-accent);
    }
    .group {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .group-title {
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #9fb3b4;
      padding: 0 12px 6px;
    }
    .group a {
      display: flex;
      align-items: center;
      gap: 10px;
      min-height: 40px;
      padding: 0 12px;
      border-radius: 10px;
      color: var(--hws-on-primary-muted);
      text-decoration: none;
      font-size: 15px;
    }
    .group a:hover {
      background: var(--hws-ink-2);
    }
    .group a.active {
      background: var(--hws-primary);
      color: #ffffff;
      font-weight: 600;
    }
    .dot {
      width: 20px;
      height: 20px;
      border-radius: 50%;
      box-sizing: border-box;
      font-size: 12px;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .dot--done {
      background: #2f8f98;
      color: #ffffff;
    }
    .dot--current {
      background: var(--hws-accent);
      color: var(--hws-on-accent);
    }
    .dot--todo {
      border: 1.5px solid var(--hws-muted);
      color: #9fb3b4;
    }
    .user {
      margin-top: auto;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 12px 12px 0;
      border-top: 1px solid var(--hws-ink-2);
      font-size: 14px;
      overflow: hidden;
    }
    .user span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .user button {
      background: none;
      border: none;
      color: var(--hws-on-primary-muted);
      font: inherit;
      font-size: 14px;
      text-decoration: underline;
      cursor: pointer;
      min-height: 44px;
    }
  `,
})
export class Shell {
  protected readonly auth = inject(AuthService);
  protected readonly tours = inject(TourStore);
  protected readonly setup = inject(SetupStore);
  private readonly router = inject(Router);

  protected readonly duringTour: NavLink[] = [
    { label: 'Uitslag invoeren', route: '/uitslag', icon: 'flag' },
    { label: 'Eindklassementen', route: '/klassementen', icon: 'trophy' },
    { label: 'Deelnemers', route: '/deelnemers', icon: 'users' },
    { label: 'Headlines', route: '/headlines', icon: 'newspaper' },
    { label: 'Beheer', route: '/beheer', icon: 'settings' },
  ];

  protected selectTour(event: Event) {
    this.tours.select((event.target as HTMLSelectElement).value);
  }

  protected async logout() {
    await this.auth.logout();
    await this.router.navigateByUrl('/login');
  }
}
