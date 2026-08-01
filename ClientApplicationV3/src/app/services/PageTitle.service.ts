import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class PageTitleService {
  private title$ = new BehaviorSubject<string>('');
  readonly title = this.title$.asObservable();

  setTitle(title: string) {
    this.title$.next(title);
  }

  clearTitle() {
    this.title$.next('');
  }
}
