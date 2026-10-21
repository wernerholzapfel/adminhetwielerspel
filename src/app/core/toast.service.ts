import { Injectable, signal } from '@angular/core';

export type ToastKind = 'info' | 'success' | 'error';

export interface Toast {
  id: number;
  message: string;
  kind: ToastKind;
}

/** Meldingen rechtsboven; foutmeldingen blijven staan tot ze weggeklikt worden. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<Toast[]>([]);
  private nextId = 1;

  show(message: string, kind: ToastKind = 'info', duration = 3000) {
    const id = this.nextId++;
    this.toasts.update(list => [...list, { id, message, kind }]);
    if (kind !== 'error') {
      setTimeout(() => this.dismiss(id), duration);
    }
  }

  dismiss(id: number) {
    this.toasts.update(list => list.filter(t => t.id !== id));
  }
}

/** Haalt een leesbare foutmelding uit een API- of Firebase-fout. */
export function errorMessage(err: unknown, fallback = 'Er ging iets mis'): string {
  const e = err as { status?: number; error?: { message?: string }; code?: string };
  if (e?.code?.startsWith('auth/')) {
    return FIREBASE_ERRORS[e.code] ?? fallback;
  }
  if (e?.status === 0) return 'Geen verbinding met de API. Mogelijk start hij nog op, probeer het zo opnieuw.';
  if (e?.status === 401 || e?.status === 403) return 'Je bent niet (meer) ingelogd als admin.';
  return e?.error?.message ?? fallback;
}

const FIREBASE_ERRORS: Record<string, string> = {
  'auth/invalid-credential': 'E-mailadres of wachtwoord klopt niet',
  'auth/wrong-password': 'Wachtwoord klopt niet',
  'auth/user-not-found': 'Geen account gevonden met dit e-mailadres',
  'auth/invalid-email': 'Vul een geldig e-mailadres in',
  'auth/too-many-requests': 'Te veel pogingen, probeer het later opnieuw',
  'auth/network-request-failed': 'Geen verbinding, controleer je internet',
};
