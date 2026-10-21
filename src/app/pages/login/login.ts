import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { errorMessage } from '../../core/toast.service';
import { Logo } from '../../shared/ui/logo';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, Logo],
  template: `
    <div class="wrap">
      <form class="adm-card" (ngSubmit)="submit()">
        <div class="brand">
          <span class="mark"><hws-logo [size]="30" /></span>
          <div>
            <h1 class="adm-title">Admin</h1>
            <div class="adm-muted">Het Wielerspel</div>
          </div>
        </div>
        <label class="adm-label">
          E-mailadres
          <input class="adm-input" type="email" name="email" autocomplete="username" required [(ngModel)]="email" />
        </label>
        <label class="adm-label">
          Wachtwoord
          <input class="adm-input" type="password" name="password" autocomplete="current-password" required [(ngModel)]="password" />
        </label>
        @if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        }
        <button class="adm-btn adm-btn--primary" type="submit" [disabled]="busy()">Inloggen</button>
      </form>
    </div>
  `,
  styles: `
    .wrap {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      box-sizing: border-box;
    }
    form {
      width: 100%;
      max-width: 380px;
      gap: 16px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .mark {
      width: 52px;
      height: 52px;
      border-radius: 14px;
      background: var(--hws-primary);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .error {
      color: var(--hws-danger);
      font-weight: 600;
    }
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected email = '';
  protected password = '';
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected async submit() {
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.auth.signIn(this.email, this.password);
      if (await this.auth.checkAdmin()) {
        await this.router.navigateByUrl('/overzicht');
      } else {
        this.error.set('Dit account heeft geen beheerrechten.');
        await this.auth.logout();
      }
    } catch (err) {
      this.error.set(errorMessage(err, 'Inloggen mislukt'));
    } finally {
      this.busy.set(false);
    }
  }
}
