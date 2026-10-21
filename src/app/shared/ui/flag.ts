import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';

const regionNames = new Intl.DisplayNames(['nl'], { type: 'region', fallback: 'code' });

/** Landnaam in het Nederlands, bijv. "nl" → "Nederland". Onbekende codes geven de code terug. */
export function countryName(code: string | null | undefined): string {
  if (!code) return '';
  try {
    return regionNames.of(code.toUpperCase()) ?? code.toUpperCase();
  } catch {
    return code.toUpperCase();
  }
}

/**
 * Vlag van een land (ISO-code, zoals de API die levert: "nl", "be"), uit public/flags.
 * Rechthoekig met afgeronde hoeken en een dun randje, zodat witte vlaggen niet wegvallen.
 * Ontbreekt een vlag, dan toont hij de landcode.
 */
@Component({
  selector: 'hws-flag',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:inline-flex;flex-shrink:0' },
  template: `
    @if (code() && !failed()) {
      <img
        [src]="'flags/' + code() + '.png'"
        [alt]="name()"
        [title]="name()"
        [width]="width()"
        [height]="height()"
        [class.on-dark]="onDark()"
        loading="lazy"
        (error)="failed.set(true)"
      />
    } @else if (code()) {
      <span class="fallback" [attr.aria-label]="name()">{{ code()!.toUpperCase() }}</span>
    }
  `,
  styles: `
    img {
      border-radius: 3px;
      object-fit: cover;
      box-shadow: 0 0 0 1px rgba(15, 30, 31, 0.14);
    }
    img.on-dark {
      box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.25);
    }
    .fallback {
      font-size: 11px;
      font-weight: 700;
      color: var(--hws-ink-3);
      background: var(--hws-surface-2);
      border-radius: 4px;
      padding: 1px 4px;
    }
  `,
})
export class Flag {
  /** ISO 3166-1 alpha-2, hoofdletters of kleine letters. */
  readonly country = input<string | null | undefined>(null);
  /** `default` 24×16 in lijsten, `small` 18×12 achter een naam, `large` 27×18 in een kop. */
  readonly size = input<'default' | 'small' | 'large'>('default');
  readonly onDark = input(false);

  protected readonly code = computed(() => this.country()?.trim().toLowerCase() || null);
  /** Terug naar false zodra het land wijzigt. */
  protected readonly failed = linkedSignal({ source: this.code, computation: () => false });
  protected readonly name = computed(() => countryName(this.code()));
  protected readonly width = computed(() => ({ default: 24, small: 18, large: 27 })[this.size()]);
  protected readonly height = computed(() => ({ default: 16, small: 12, large: 18 })[this.size()]);
}
