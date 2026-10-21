import { computed, Injectable, signal } from '@angular/core';
import { onIdTokenChanged, signInWithEmailAndPassword, signOut, User } from 'firebase/auth';
import { firebaseAuth } from './firebase';

@Injectable({ providedIn: 'root' })
export class AuthService {
  /** `undefined` zolang Firebase de sessie nog herstelt, daarna `User` of `null`. */
  readonly user = signal<User | null | undefined>(undefined);
  /** Custom claim `admin` op het Firebase-account; de API controleert dezelfde claim. */
  readonly isAdmin = signal(false);
  readonly ready = computed(() => this.user() !== undefined);

  private readonly readyPromise: Promise<void>;

  constructor() {
    this.readyPromise = new Promise(resolve => {
      onIdTokenChanged(firebaseAuth, async user => {
        const claims = user ? (await user.getIdTokenResult()).claims : {};
        this.isAdmin.set(claims['admin'] === true);
        this.user.set(user);
        resolve();
      });
    });
  }

  /** Wacht tot de sessie hersteld is, zodat de eerste requests het token meekrijgen. */
  whenReady(): Promise<void> {
    return this.readyPromise;
  }

  async token(): Promise<string | null> {
    await this.readyPromise;
    return firebaseAuth.currentUser ? firebaseAuth.currentUser.getIdToken() : null;
  }

  signIn(email: string, password: string) {
    return signInWithEmailAndPassword(firebaseAuth, email, password);
  }

  /** Leest de admin-claim direct van de ingelogde gebruiker (na inloggen, zonder op het event te wachten). */
  async checkAdmin(): Promise<boolean> {
    const user = firebaseAuth.currentUser;
    const isAdmin = user ? (await user.getIdTokenResult()).claims['admin'] === true : false;
    this.isAdmin.set(isAdmin);
    return isAdmin;
  }

  logout() {
    return signOut(firebaseAuth);
  }
}
