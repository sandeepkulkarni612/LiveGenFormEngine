import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { EnvService } from './EnvService';

export interface SiteLanguage {
  code: string;
  name: string;
  nativeName: string;
  locale: string;
  rtl?: boolean;
}

@Injectable({ providedIn: 'root' })
export class LanguageService {
  readonly languages: SiteLanguage[] = [
    { code: 'en', name: 'English', nativeName: 'English', locale: 'en-IN' },
    { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', locale: 'hi-IN' },
    { code: 'mr', name: 'Marathi', nativeName: 'मराठी', locale: 'mr-IN' },
    { code: 'fr', name: 'French', nativeName: 'Français', locale: 'fr-FR' },
    { code: 'de', name: 'German', nativeName: 'Deutsch', locale: 'de-DE' },
    { code: 'ar', name: 'Arabic', nativeName: 'العربية', locale: 'ar-SA', rtl: true },
    { code: 'es', name: 'Spanish', nativeName: 'Español', locale: 'es-ES' }
  ];

  readonly currentLanguage = signal('en');
  readonly translations = signal<Record<string, any>>({});
  readonly isLoading = signal(false);
  private readonly storageKey = 'livegen_site_language';
  private englishTranslations: Record<string, any> = {};
  readonly dynamicTranslations = signal<Record<string, string>>({});
  private dynamicQueue = new Set<string>();
  private dynamicTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly http: HttpClient, private readonly envService: EnvService) {
    localStorage.setItem(this.storageKey, 'en');
    void this.setLanguage('en');
  }

  async setLanguage(code: string): Promise<void> {
    const language = this.languages.find(item => item.code === code);
    if (!language) return;
    this.isLoading.set(true);
    try {
      const [data, english] = await Promise.all([
        firstValueFrom(this.http.get<Record<string, any>>(`/assets/i18n/${language.code}.json`)),
        language.code === 'en'
          ? Promise.resolve(undefined)
          : firstValueFrom(this.http.get<Record<string, any>>('/assets/i18n/en.json'))
      ]);
      if (language.code === 'en') this.englishTranslations = data || {};
      else this.englishTranslations = english || {};
      this.translations.set(data || {});
      this.currentLanguage.set(language.code);
      localStorage.setItem(this.storageKey, language.code);
      document.documentElement.lang = language.code;
      document.documentElement.dir = language.rtl ? 'rtl' : 'ltr';
    } catch (error) {
      console.error('Unable to load site language:', error);
    } finally {
      this.isLoading.set(false);
    }
  }

  translate(key: string): string {
    let value: any = this.translations();
    for (const part of key.split('.')) {
      value = value?.[part];
      if (value === undefined) break;
    }
    if (typeof value === 'string') return value;
    let fallback: any = this.englishTranslations;
    for (const part of key.split('.')) {
      fallback = fallback?.[part];
      if (fallback === undefined) break;
    }
    return typeof fallback === 'string' ? fallback : key;
  }

  translateDynamicText(text: string): string {
    const original = String(text ?? '').trim();
    if (!original) return original;
    const staticTranslation = this.translations()?.['menuNames']?.[original];
    if (typeof staticTranslation === 'string') return staticTranslation;
    if (this.currentLanguage() === 'en') return original;
    const translated = this.getDynamicTranslation(original);
    if (!translated) this.ensureDynamicTranslation(original);
    return translated || original;
  }

  getLocale(): string {
    return this.languages.find(language => language.code === this.currentLanguage())?.locale || 'en-IN';
  }

  getDynamicTranslation(text: string): string {
    const key = `${this.currentLanguage()}|${text}`;
    return this.dynamicTranslations()[key] || '';
  }

  ensureDynamicTranslation(text: string): void {
    const trimmed = String(text ?? '').trim();
    if (!trimmed || this.currentLanguage() === 'en' || this.getDynamicTranslation(trimmed)) return;
    this.dynamicQueue.add(trimmed);
    if (this.dynamicTimer) clearTimeout(this.dynamicTimer);
    this.dynamicTimer = setTimeout(() => void this.flushDynamicQueue(), 75);
  }

  private async flushDynamicQueue(): Promise<void> {
    const texts = Array.from(this.dynamicQueue);
    const language = this.currentLanguage();
    this.dynamicQueue.clear();
    this.dynamicTimer = null;
    if (!texts.length || language === 'en') return;
    try {
      const response = await firstValueFrom(this.http.post<{ translations: Record<string, string> }>(
        `${this.envService.siteUrl}/api/AI/translate-texts`,
        { texts, targetLanguage: language },
        { headers: this.envService.getJwtToken() }
      ));
      const merged = { ...this.dynamicTranslations() };
      for (const text of texts) {
        const translated = response?.translations?.[text];
        merged[`${language}|${text}`] = translated || text;
      }
      this.dynamicTranslations.set(merged);
    } catch (error) {
      console.error('Unable to translate dynamic text:', error);
    }
  }
}
