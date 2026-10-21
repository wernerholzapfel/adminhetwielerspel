import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastService } from './core/toast.service';
import { Icon } from './shared/ui/icon';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, Icon],
  template: `
    <router-outlet />
    <div class="toasts" aria-live="polite">
      @for (toast of toastService.toasts(); track toast.id) {
        <div class="toast" [class]="'toast toast--' + toast.kind" role="status">
          <span>{{ toast.message }}</span>
          <button type="button" aria-label="Melding sluiten" (click)="toastService.dismiss(toast.id)">
            <hws-icon name="close" [size]="16" />
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .toasts {
      position: fixed;
      top: 16px;
      right: 16px;
      z-index: 100;
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-width: min(420px, calc(100vw - 32px));
    }
    .toast {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 8px 10px 16px;
      border-radius: var(--hws-radius-md);
      background: var(--hws-ink);
      color: #ffffff;
      font-size: 15px;
      box-shadow: 0 8px 24px rgba(15, 30, 31, 0.2);
    }
    .toast span {
      flex: 1;
    }
    .toast--success {
      background: var(--hws-primary);
    }
    .toast--error {
      background: var(--hws-danger);
    }
    .toast button {
      width: 32px;
      height: 32px;
      border: 0;
      border-radius: 8px;
      background: transparent;
      color: inherit;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
  `,
})
export class App {
  protected readonly toastService = inject(ToastService);
}
