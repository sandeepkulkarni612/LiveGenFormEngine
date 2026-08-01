import { Injectable } from '@angular/core';

/**
 * Lightweight singleton that lets components signal when a long-running
 * operation (e.g. bulk upload) is active so the session timer can pause.
 */
@Injectable({ providedIn: 'root' })
export class SessionStateService {
  private _isSessionPaused = false;

  /** Returns true while a long-running operation holds the pause. */
  get isSessionPaused(): boolean {
    return this._isSessionPaused;
  }

  /** Call when starting a long-running operation to prevent auto-logout. */
  pauseSession(): void {
    this._isSessionPaused = true;
  }

  /** Call when the long-running operation ends to resume auto-logout. */
  resumeSession(): void {
    this._isSessionPaused = false;
  }
}
