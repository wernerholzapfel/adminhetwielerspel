import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Shirt van de renner; links en rechts van x=492 in een eigen kleur. */
const SHIRT =
  'M330 405Q420 365 500 352L568 340Q580 338 588 350Q600 390 615 410Q640 440 662 450Q640 460 610 458Q600 440 570 440L500 448Q450 452 430 448Q380 425 330 405Z';
const HEAD = 'M620 268Q690 280 705 320Q712 352 678 380Q640 330 620 268Z';
const LINES = [
  'M285 405Q300 390 330 380Q450 335 588 318Q600 318 606 330Q625 385 650 410Q668 425 686 432',
  'M285 405Q300 412 330 420Q440 460 462 575',
];
/** Huisstijl: licht teal en geel (HOUSE_LOGO in wielrenapp). */
const COLORS = { front: '#8fd6dd', back: '#f5c518' };

let uid = 0;

/**
 * Het beeldmerk: de renner uit v1, in negatief (witte lijnen) voor teal en donkere achtergronden.
 * Gekopieerd uit wielrenapp; het admin-portaal gebruikt altijd de huisstijlkleuren.
 */
@Component({
  selector: 'hws-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display:inline-flex;flex-shrink:0' },
  template: `
    <svg [attr.width]="width()" [attr.height]="size()" viewBox="165 225 690 520" aria-hidden="true">
      <defs>
        <clipPath [attr.id]="ids.front"><rect x="0" y="0" width="492" height="1024" /></clipPath>
        <clipPath [attr.id]="ids.back"><rect x="492" y="0" width="532" height="1024" /></clipPath>
      </defs>
      <path [attr.d]="shirt" [attr.fill]="colors.front" [attr.clip-path]="'url(#' + ids.front + ')'" />
      <path [attr.d]="shirt" [attr.fill]="colors.back" [attr.clip-path]="'url(#' + ids.back + ')'" />
      <g fill="none" stroke="#ffffff" [attr.stroke-width]="stroke()" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="308" cy="585" r="116" />
        <circle cx="722" cy="585" r="116" />
        @for (d of lines; track $index) {
          <path [attr.d]="d" />
        }
        <path [attr.d]="head" fill="#ffffff" />
      </g>
    </svg>
  `,
})
export class Logo {
  /** Hoogte in px; de breedte volgt uit de verhouding. */
  readonly size = input(28);

  protected readonly shirt = SHIRT;
  protected readonly head = HEAD;
  protected readonly lines = LINES;
  protected readonly colors = COLORS;
  protected readonly ids = { front: `hws-logo-f${++uid}`, back: `hws-logo-b${uid}` };

  protected readonly width = computed(() => Math.round((this.size() * 690) / 520));
  /** Dikkere lijnen op kleine formaten, zodat de renner leesbaar blijft. */
  protected readonly stroke = computed(() => (this.size() <= 24 ? 40 : this.size() <= 48 ? 28 : 18));
}
