import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { AuthenticatorLoginDetails, AuthenticatorService } from '../../services/authenticator.service';

@Component({
  selector: 'app-authenticator-approval',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <section class="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-lg sm:p-8">
        <p class="text-sm font-semibold uppercase tracking-wide text-cyan-700">LiveGen Authenticator</p>
        <h1 class="mt-2 text-2xl font-bold text-slate-900">Review sign-in request</h1>

        <div *ngIf="loading" class="mt-6 text-sm text-slate-600">Loading request…</div>
        <div *ngIf="errorMessage" class="mt-6 rounded-lg bg-red-50 p-4 text-sm text-red-700">
          {{ errorMessage }}
        </div>
        <ng-container *ngIf="details as request">
          <dl class="mt-6 space-y-3 text-sm">
            <div><dt class="text-slate-500">Account</dt><dd class="font-medium text-slate-900">{{ request.userEmail }}</dd></div>
            <div><dt class="text-slate-500">Requested from</dt><dd class="font-medium text-slate-900">{{ request.userAgent || 'Unknown browser' }}</dd></div>
            <div><dt class="text-slate-500">IP address</dt><dd class="font-medium text-slate-900">{{ request.ipAddress || 'Unavailable' }}</dd></div>
            <div><dt class="text-slate-500">Requested at</dt><dd class="font-medium text-slate-900">{{ request.requestedAt | date:'medium' }}</dd></div>
            <div><dt class="text-slate-500">Expires at</dt><dd class="font-medium text-slate-900">{{ request.expiresAt | date:'mediumTime' }}</dd></div>
          </dl>

          <form *ngIf="!decision" class="mt-6" (ngSubmit)="approve()">
            <label for="confirmation-code" class="block text-sm font-medium text-slate-700">
              Enter the six-digit code shown on the portal
            </label>
            <input id="confirmation-code" name="confirmationCode" [(ngModel)]="confirmationCode"
              inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}"
              class="mt-2 w-full rounded-lg border border-slate-300 px-4 py-3 text-center text-2xl tracking-[0.4em]"
              placeholder="000000">
            <div class="mt-5 grid grid-cols-2 gap-3">
              <button type="button" (click)="deny()" [disabled]="busy"
                class="rounded-lg border border-slate-300 px-4 py-3 font-semibold text-slate-700 disabled:opacity-50">
                Deny
              </button>
              <button type="submit" [disabled]="busy || confirmationCode.length !== 6"
                class="rounded-lg bg-cyan-700 px-4 py-3 font-semibold text-white disabled:opacity-50">
                {{ busy ? 'Sending…' : 'Approve sign-in' }}
              </button>
            </div>
          </form>

          <p *ngIf="decision" class="mt-6 rounded-lg p-4 text-sm font-medium"
            [ngClass]="decision === 'approved' ? 'bg-green-50 text-green-800' : 'bg-slate-100 text-slate-700'">
            {{ decision === 'approved' ? 'Sign-in approved.' : 'Sign-in denied.' }}
          </p>
        </ng-container>
        <a routerLink="/login" class="mt-6 inline-block text-sm font-medium text-cyan-700 hover:underline">
          Return to sign in
        </a>
      </section>
    </main>
  `
})
export class AuthenticatorApprovalComponent implements OnInit {
  details: AuthenticatorLoginDetails | null = null;
  loading = true;
  busy = false;
  confirmationCode = '';
  decision: 'approved' | 'denied' | null = null;
  errorMessage = '';
  private approvalToken = '';
  private challengeId = '';

  constructor(
    private readonly route: ActivatedRoute,
    private readonly authenticator: AuthenticatorService,
    private readonly toastr: ToastrService,
    private readonly cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.challengeId = this.route.snapshot.paramMap.get('challengeId') ?? '';
    this.approvalToken = window.location.hash.slice(1);
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    if (!this.challengeId || this.approvalToken.length !== 43) {
      this.errorMessage = 'This approval link is invalid or incomplete. Open the latest notification.';
      this.loading = false;
      return;
    }

    this.authenticator.getLoginRequestDetails(this.challengeId, this.approvalToken).subscribe({
      next: details => {
        this.details = details;
        this.loading = false;
        this.cdr.markForCheck();
      },
      error: error => {
        console.error('Unable to load authenticator login request:', error);
        this.errorMessage = 'This request expired or is no longer available.';
        this.loading = false;
        this.approvalToken = '';
        this.cdr.markForCheck();
      }
    });
  }

  approve(): void {
    if (!/^\d{6}$/.test(this.confirmationCode)) {
      this.toastr.error('Enter the six-digit code displayed on the portal.');
      return;
    }

    this.decide(true);
  }

  deny(): void {
    this.decide(false);
  }

  private decide(approve: boolean): void {
    if (!this.approvalToken || !this.challengeId) {
      return;
    }

    this.busy = true;
    this.authenticator.decideLoginRequest(
      this.challengeId,
      this.approvalToken,
      approve,
      approve ? this.confirmationCode : undefined
    ).subscribe({
      next: response => {
        this.decision = response.status === 'approved' ? 'approved' : 'denied';
        this.approvalToken = '';
        this.busy = false;
        this.cdr.markForCheck();
      },
      error: error => {
        console.error('Unable to submit authenticator decision:', error);
        this.toastr.error(error?.status === 400
          ? 'The code is incorrect or the request expired.'
          : 'The request could not be completed.');
        this.busy = false;
        this.cdr.markForCheck();
      }
    });
  }
}
