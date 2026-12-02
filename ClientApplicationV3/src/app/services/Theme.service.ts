import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export type ThemeMode = 'light' | 'dark';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  static readonly storageKey = 'livegen-theme';

  private readonly modeSubject = new BehaviorSubject<ThemeMode>(this.readStoredMode());
  readonly mode$ = this.modeSubject.asObservable();

  constructor() {
    this.applyMode(this.modeSubject.value);
  }

  get mode(): ThemeMode {
    return this.modeSubject.value;
  }

  get isDark(): boolean {
    return this.mode === 'dark';
  }

  toggle(): void {
    this.setMode(this.isDark ? 'light' : 'dark');
  }

  setMode(mode: ThemeMode): void {
    this.modeSubject.next(mode);
    this.applyMode(mode);
    try {
      localStorage.setItem(ThemeService.storageKey, mode);
    } catch {
      // The choice still applies for this session when storage is unavailable.
    }
  }

  private readStoredMode(): ThemeMode {
    try {
      return localStorage.getItem(ThemeService.storageKey) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  }

  private applyMode(mode: ThemeMode): void {
    document.documentElement.classList.toggle('dark', mode === 'dark');
  }
}
