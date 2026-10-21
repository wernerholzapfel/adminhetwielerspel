import { ChangeDetectionStrategy, Component, inject, input, linkedSignal, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { Rider } from '../../core/models';
import { errorMessage, ToastService } from '../../core/toast.service';

export interface NewRiderDraft {
  firstName: string;
  surName: string;
}

/** Nieuwe renner in de database. De korte namen en initialen worden afgeleid; de API vraagt ze verplicht. */
@Component({
  selector: 'app-new-rider-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  template: `
    <form class="adm-card" (ngSubmit)="save()">
      <div class="adm-card-head">
        <h2 class="adm-h2">Nieuwe renner</h2>
        <button class="adm-btn adm-btn--small" type="button" (click)="cancelled.emit()">Annuleren</button>
      </div>
      <div class="row">
        <label class="adm-label">
          Voornaam
          <input class="adm-input" name="firstName" required [(ngModel)]="form().firstName" />
        </label>
        <label class="adm-label">
          Achternaam
          <input class="adm-input" name="surName" required [(ngModel)]="form().surName" />
        </label>
        <label class="adm-label">
          Land (2 letters)
          <input class="adm-input" name="nationality" required maxlength="2" placeholder="nl" [(ngModel)]="form().nationality" />
        </label>
        <label class="adm-label">
          Geboortedatum
          <input class="adm-input" type="date" name="dateOfBirth" required [(ngModel)]="form().dateOfBirth" />
        </label>
      </div>
      <p class="adm-muted">De geboortedatum is nodig voor het jongerenklassement.</p>
      <div class="adm-actions">
        <button class="adm-btn adm-btn--primary" type="submit" [disabled]="busy()">
          {{ teamName() ? 'Aanmaken en toevoegen aan ' + teamName() : 'Aanmaken' }}
        </button>
      </div>
    </form>
  `,
  styles: `
    .row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
      gap: 12px;
    }
  `,
})
export class NewRiderForm {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);

  readonly draft = input<NewRiderDraft>({ firstName: '', surName: '' });
  readonly teamName = input<string | null>(null);
  readonly created = output<Rider>();
  readonly cancelled = output<void>();

  protected readonly form = linkedSignal(() => ({
    firstName: this.draft().firstName,
    surName: this.draft().surName,
    nationality: '',
    dateOfBirth: '',
  }));
  protected readonly busy = signal(false);

  protected async save() {
    const f = this.form();
    const firstName = f.firstName.trim();
    const surName = f.surName.trim();
    if (!firstName || !surName || !f.nationality.trim() || !f.dateOfBirth) {
      this.toast.show('Vul alle velden in', 'error');
      return;
    }
    this.busy.set(true);
    try {
      const rider = await firstValueFrom(
        this.api.createRider({
          firstName,
          surName,
          firstNameShort: firstName,
          surNameShort: surName,
          initials: firstName
            .split(/[\s-]+/)
            .map(p => `${p[0]}.`)
            .join(''),
          nationality: f.nationality.trim().toLowerCase(),
          dateOfBirth: f.dateOfBirth,
          isActive: true,
        }),
      );
      this.created.emit(rider);
    } catch (err) {
      this.toast.show(errorMessage(err, 'Renner aanmaken mislukt'), 'error');
    } finally {
      this.busy.set(false);
    }
  }
}
