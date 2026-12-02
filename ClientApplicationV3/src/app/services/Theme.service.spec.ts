import { TestBed } from '@angular/core/testing';
import { ThemeService } from './Theme.service';

describe('ThemeService', () => {
  beforeEach(() => {
    localStorage.removeItem(ThemeService.storageKey);
    document.documentElement.classList.remove('dark');
  });

  it('applies and persists the selected theme', () => {
    const service = TestBed.inject(ThemeService);

    service.setMode('dark');

    expect(service.mode).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem(ThemeService.storageKey)).toBe('dark');
  });

  it('restores a saved dark theme and toggles back to light', () => {
    localStorage.setItem(ThemeService.storageKey, 'dark');
    const service = TestBed.inject(ThemeService);

    expect(service.isDark).toBe(true);
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    service.toggle();

    expect(service.mode).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem(ThemeService.storageKey)).toBe('light');
  });
});
