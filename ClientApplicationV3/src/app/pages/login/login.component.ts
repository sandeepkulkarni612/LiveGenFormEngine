import { Component, OnDestroy, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { ToastrService } from 'ngx-toastr';
import { EnvService } from '../../services/EnvService';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';
import { UserProfileStateService } from '../../services/UserProfileState.service';
import { finalize } from 'rxjs/operators';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { CompanyBranding, CompanySettingsService } from '../../services/company-settings.service';
import { AuthenticatorService } from '../../services/authenticator.service';


@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule, MatIconModule],
  template: `
<div class="flex min-h-screen bg-slate-50">

  <!-- Left Branding Panel -->
 <div class="hidden lg:flex lg:w-1/2 bg-gray-800 flex-col items-center justify-center p-12 relative overflow-hidden">

  <!-- Background Effects -->
  <div class="absolute top-0 right-0 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl"></div>
  <div class="absolute bottom-0 left-0 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl"></div>

  <div class="relative z-10 max-w-md w-full">

    <!-- Logo Card -->
    <div class="mb-10">
      <div class="inline-flex items-center gap-4 bg-white/10 border border-white/10 rounded-2xl px-6 py-4 backdrop-blur-sm">
        <div class="w-14 h-14 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-lg">
          <img *ngIf="branding?.logoDataUrl; else defaultDesktopLogo" [src]="branding!.logoDataUrl" alt="Company logo" class="w-full h-full object-contain">
          <ng-template #defaultDesktopLogo><span class="text-white font-bold text-xl">LG</span></ng-template>
        </div>

        <div class="flex flex-col w-96 items-center justify-center">
            <h1 class="text-4xl font-bold tracking-tight mb-2">
        <ng-container *ngIf="branding?.organizationName; else defaultDesktopName">{{ branding!.organizationName }}</ng-container>
        <ng-template #defaultDesktopName><span class="text-cyan-400">LiveGen &nbsp;</span> <span class="text-amber-300">Form Engine</span></ng-template>
      </h1>
          <p class="text-slate-400 text-sm">
            Enterprise Form Management Platform
          </p>
        </div>
      </div>
    </div>

    <!-- Headline -->
    <div class="mb-8">
      <h2 class="text-4xl font-bold text-white leading-tight">
        Build Powerful Forms
        <span class="text-cyan-400">Without Coding</span>
      </h2>

      <!-- <p class="mt-4 text-slate-400 leading-relaxed">
        Create forms, automate workflows, manage approvals,
        and track submissions and get reports from a single unified platform.
      </p> -->
    </div>

    <!-- Stats -->
    <div class="grid grid-cols-2 gap-4 mb-8 sm:grid-cols-2 lg:grid-cols-4">

      <div class="bg-white/5 border border-white/10 rounded-xl p-4 text-center">
        <div class="text-violet-400 text-2xl font-bold">
          {{ totalUsers }}
        </div>
        <div class="text-xs text-slate-400 mt-1">
          Users
        </div>
      </div>

      <div class="bg-white/5 border border-white/10 rounded-xl p-4 text-center">
        <div class="text-cyan-400 text-2xl font-bold">
          {{ totalForms }}
        </div>
        <div class="text-xs text-slate-400 mt-1">
          Forms
        </div>
      </div>

      <div class="bg-white/5 border border-white/10 rounded-xl p-4 text-center">
        <div class="text-amber-400 text-2xl font-bold">
          {{ totalRecords }}
        </div>
        <div class="text-xs text-slate-400 mt-1">
          Records
        </div>
      </div>

      <div class="bg-white/5 border border-white/10 rounded-xl p-4 text-center">
        <div class="text-green-400 text-2xl font-bold">
          99.9%
        </div>
        <div class="text-xs text-slate-400 mt-1">
          Uptime
        </div>
      </div>

    </div>

    <!-- Key Features -->
    <div class="space-y-4">

     <div class="flex items-center gap-3">
        <div class="w-2 h-2 rounded-full bg-cyan-400"></div>
        <span class="text-slate-300">
         AI-Powered Form Builder
        </span>
      </div>

      <div class="flex items-center gap-3">
       <div class="w-2 h-2 rounded-full bg-cyan-400"></div>
       <span class="text-slate-300">
         Dynamic Form Generation with Zero-Code CRUD Operations
       </span>
     </div>
    
      <div class="flex items-center gap-3">
       <div class="w-2 h-2 rounded-full bg-cyan-400"></div>
       <span class="text-slate-300">
         LiveGen Vault with AES-256 Encrypted Cloud Storage
       </span>
     </div>
    
      <div class="flex items-center gap-3">
       <div class="w-2 h-2 rounded-full bg-cyan-400"></div>
       <span class="text-slate-300">
         Bulk Uploads with Intelligent Data Extraction
       </span>
     </div>
    
      <div class="flex items-center gap-3">
       <div class="w-2 h-2 rounded-full bg-cyan-400"></div>
       <span class="text-slate-300">
         Article Manager with Secure Sharing Links
       </span>
     </div>
    
      <div class="flex items-center gap-3">
       <div class="w-2 h-2 rounded-full bg-cyan-400"></div>
       <span class="text-slate-300">
         AES-256 Encrypted Sticky Notes
       </span>
     </div>       

      <div class="flex items-center gap-3">
        <div class="w-2 h-2 rounded-full bg-cyan-400"></div>
        <span class="text-slate-300">
          Real-Time Automation, Analytics & Reporting
        </span>
      </div>

      <!-- <div class="flex items-center gap-3">
        <div class="w-2 h-2 rounded-full bg-cyan-400"></div>
        <span class="text-slate-300">
          Secure Role-Based Access Control
        </span>
      </div> -->

      <!-- <div class="flex items-center gap-3">
        <div class="w-2 h-2 rounded-full bg-cyan-400"></div>
        <span class="text-slate-300">
          Analytics & Real-Time Reporting
        </span>
      </div> -->

      <!-- <div class="flex items-center gap-3">
        <div class="w-2 h-2 rounded-full bg-cyan-400"></div>
        <span class="text-slate-300">
          Bulk Uploads with Intelligent Data Extraction
        </span>
      </div>

      <div class="flex items-center gap-3">
        <div class="w-2 h-2 rounded-full bg-cyan-400"></div>
        <span class="text-slate-300">
          AES-256 Encrypted Cloud Storage, sticky notes, and more...
        </span>
      </div> -->

    </div>

    <!-- Footer -->
    <div class="mt-10 pt-6 border-t border-white/10">
      <p class="text-xs text-slate-500">
        &copy; {{ currentYear }} <strong> {{ branding?.organizationName || 'LiveGen' }} </strong> All Rights Reserved
          | <strong> {{ websiteDomain }}</strong>
      </p>
    </div>

  </div>
</div>

  <!-- Right Form Panel -->
  <div class="flex-1 flex flex-col items-center justify-center p-6 lg:p-16">

    <!-- Mobile Brand Header -->
    <div class="lg:hidden mb-8 flex justify-center">
      <div class="inline-flex max-w-full items-center gap-4">
        <img *ngIf="branding?.logoDataUrl" [src]="branding!.logoDataUrl" alt="Company logo" class="h-14 w-14 shrink-0 object-contain">
        <div class="min-w-0 text-left">
          <h1 class="truncate text-xl font-bold tracking-tight text-slate-800">
            <ng-container *ngIf="branding?.organizationName; else defaultMobileName">{{ branding!.organizationName }}</ng-container>
            <ng-template #defaultMobileName><span class="text-cyan-600">LiveGen</span> <span class="text-amber-600"> Form Engine</span></ng-template>
          </h1>
          <p class="mt-1 text-xs text-slate-500">Enterprise Form Management Platform</p>
        </div>
      </div>
    </div>

    <div class="w-full max-w-md">

      <!-- Page Header -->
      <div class="mb-8">
        <h2 class="text-3xl font-bold text-slate-800 mb-1">Sign in</h2>
        <p class="text-slate-500 text-sm">
          Welcome back! Don't have an account?
          <a routerLink="/register" class="text-cyan-600 font-medium hover:underline">Register with OTP</a>
        </p>
        <div class="mt-3">
          <button
            type="button"
            routerLink="/home"
            class="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 md:text-sm">
            <mat-icon class="text-cyan-600" style="font-size:16px;width:16px;height:16px;line-height:16px;">arrow_back</mat-icon>
            Back to Home
          </button>
        </div>
      </div>

      <section *ngIf="authenticatorChallenge as challenge"
        class="mb-7 rounded-2xl border border-cyan-200 bg-cyan-50 p-5 text-center">
        <h3 class="text-lg font-semibold text-slate-900">Approve sign-in on your phone</h3>
        <p class="mt-2 text-sm text-slate-600">
          Open the LiveGen Authenticator notification and enter this matching code:
        </p>
        <p class="mt-4 font-mono text-4xl font-bold tracking-[0.3em] text-cyan-800">{{ challenge.confirmationCode }}</p>
        <p class="mt-3 text-sm text-slate-600">Request expires in {{ authenticatorCountdownSeconds }} seconds.</p>
        <p class="mt-1 text-xs text-slate-500">{{ authenticatorStatusMessage }}</p>
        <button type="button" (click)="cancelAuthenticatorWait()"
          class="mt-4 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700">
          Cancel sign-in
        </button>
      </section>

      <!-- Login Mode Tabs -->
      <div *ngIf="!authenticatorChallenge" class="flex bg-slate-100 rounded-xl p-1 mb-7">
        <button type="button" (click)="setLoginMode('password')"
          class="flex-1 py-2.5 text-sm rounded-lg transition-all duration-200 font-medium"
          [ngClass]="{ 'bg-white shadow-sm text-slate-800': !isOTPLogin, 'text-slate-500 hover:text-slate-700': isOTPLogin }">
          Password
        </button>
        <button type="button" (click)="setLoginMode('otp')"
          class="flex-1 py-2.5 text-sm rounded-lg transition-all duration-200 font-medium"
          [ngClass]="{ 'bg-white shadow-sm text-slate-800': isOTPLogin, 'text-slate-500 hover:text-slate-700': !isOTPLogin }">
          OTP
        </button>
      </div>

      <form *ngIf="!authenticatorChallenge" [formGroup]="loginForm" autocomplete="off" class="space-y-5">

        <!-- Email Field -->
        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1.5">
            Email address <span class="text-red-500">*</span>
          </label>
          <div class="flex gap-2">
            <div class="relative flex-1">
              <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <svg class="h-4 w-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
                </svg>
              </div>
              <input formControlName="email" type="email" placeholder="you@example.com"
                class="block w-full pl-10 pr-4 py-3 border rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all duration-150"
                [ngClass]="{
                  'border-red-400 focus:ring-red-100 bg-red-50': loginForm.controls['email'].invalid && loginForm.controls['email'].touched,
                  'border-slate-200 focus:ring-cyan-100 focus:border-cyan-400 bg-white': !(loginForm.controls['email'].invalid && loginForm.controls['email'].touched)
                }">
            </div>
            <button *ngIf="isOTPLogin && !resendOption" type="button" (click)="SendLoginOTP('first')"
              class="shrink-0 px-4 py-3 bg-cyan-600 hover:bg-cyan-700 active:bg-cyan-800 text-white text-sm font-medium rounded-xl transition-colors duration-150 whitespace-nowrap shadow-sm">
              Send OTP
            </button>
          </div>
          <p *ngIf="loginForm.controls['email'].invalid && loginForm.controls['email'].touched"
            class="mt-1.5 text-xs text-red-500 flex items-center gap-1">
            <svg class="w-3.5 h-3.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd"/>
            </svg>
            Please enter a valid email address.
          </p>
        </div>

        <!-- Password Field -->
        <div *ngIf="!isOTPLogin">
          <label class="block text-sm font-medium text-slate-700 mb-1.5">
            Password <span class="text-red-500">*</span>
          </label>
          <div class="relative">
            <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
              <svg class="h-4 w-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/>
              </svg>
            </div>
            <input [type]="showPassword ? 'text' : 'password'" formControlName="password"
              placeholder="Enter your password"
              class="block w-full pl-10 pr-11 py-3 border rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all duration-150"
              [ngClass]="{
                'border-red-400 focus:ring-red-100 bg-red-50': loginForm.controls['password'].invalid && loginForm.controls['password'].touched,
                'border-slate-200 focus:ring-cyan-100 focus:border-cyan-400 bg-white': !(loginForm.controls['password'].invalid && loginForm.controls['password'].touched)
              }">
            <button type="button" (click)="showPassword = !showPassword"
              class="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 transition-colors">
              <svg *ngIf="!showPassword" class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>
              </svg>
              <svg *ngIf="showPassword" class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"/>
              </svg>
            </button>
          </div>
          <p *ngIf="loginForm.controls['password'].invalid && loginForm.controls['password'].touched"
            class="mt-1.5 text-xs text-red-500 flex items-center gap-1">
            <svg class="w-3.5 h-3.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd"/>
            </svg>
            Password must be at least 6 characters.
          </p>
          <button type="button" (click)="switchToOtpLogin()"
            class="mt-2 text-xs text-cyan-600 hover:text-cyan-700 hover:underline font-medium">
            Forgot password? Sign in with OTP
          </button>
        </div>

        <!-- OTP Field -->
        <div *ngIf="isOTPLogin">
          <label class="block text-sm font-medium text-slate-700 mb-1.5">
            One-Time Password <span class="text-red-500">*</span>
          </label>
          <div class="flex gap-2">
            <div class="relative flex-1">
              <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <svg class="h-4 w-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/>
                </svg>
              </div>
              <input type="text" formControlName="otp" placeholder="Enter your OTP"
                class="block w-full pl-10 pr-4 py-3 border rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all duration-150"
                [ngClass]="{
                  'border-red-400 focus:ring-red-100 bg-red-50': loginForm.controls['otp'].invalid && loginForm.controls['otp'].touched,
                  'border-slate-200 focus:ring-cyan-100 focus:border-cyan-400 bg-white': !(loginForm.controls['otp'].invalid && loginForm.controls['otp'].touched)
                }">
            </div>
            <button *ngIf="isOTPLogin && resendOption && resendButton" type="button" (click)="SendLoginOTP('resend')"
              [disabled]="loginForm.controls['email'].invalid"
              class="shrink-0 px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium rounded-xl transition-colors duration-150 whitespace-nowrap border border-slate-200">
              Resend OTP
            </button>
          </div>
          <p *ngIf="loginForm.controls['otp'].invalid && loginForm.controls['otp'].touched"
            class="mt-1.5 text-xs text-red-500 flex items-center gap-1">
            <svg class="w-3.5 h-3.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd"/>
            </svg>
            Please enter a valid OTP.
          </p>
        </div>

        <!-- Submit Button -->
        <button type="button" (click)="ValidateCredentials()" [disabled]="loginForm.invalid || processProgressBar"
          class="w-full py-3.5 px-6 rounded-xl font-semibold text-sm transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-cyan-400 flex items-center justify-center gap-2"
          [ngClass]="{
            'bg-cyan-600 hover:bg-cyan-700 active:bg-cyan-800 text-white shadow-lg shadow-cyan-600/20': !loginForm.invalid && !processProgressBar,
            'bg-slate-200 text-slate-400 cursor-not-allowed': loginForm.invalid || processProgressBar
          }">
          @if (processProgressBar) {
            <svg class="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"/>
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
            </svg>
            Processing...
          } @else {
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1"/>
            </svg>
            {{ isOTPLogin ? 'Verify OTP &amp; Sign In' : 'Sign In' }}
          }
        </button>

      </form>

      <!-- Footer -->
      <div class="mt-8 pt-6 border-t border-slate-200">
        <p class="text-center text-xs text-cyan-800 bg-cyan-50 border border-cyan-100 rounded-lg py-2 px-3 mb-3 font-medium">
         All your data is stored in data centers in India.
        </p>
        <div class="flex items-center justify-center gap-1.5 text-sm">
          <svg class="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
          </svg>
          <a *ngIf="supportMail" [href]="'mailto:' + supportMail" class="text-cyan-600 hover:text-cyan-700 hover:underline text-sm transition-colors">
            {{ supportMail }}
          </a>
        </div>
        <p class="text-center text-xs text-slate-400 mt-2"> &copy; {{ currentYear }} <strong> {{ branding?.organizationName || 'LiveGen' }} </strong> All Rights Reserved
          | <strong> {{ websiteDomain }}</strong>
      </div>

    </div>
  </div>

</div>
  `,
  styles: []
})
export class LoginComponent implements OnInit, OnDestroy {
  branding: CompanyBranding | null = null;
  get supportMail(): string { return this.branding?.supportMail?.trim() || ''; }
  readonly currentYear = new Date().getFullYear();
  readonly websiteDomain = `https://${window.location.hostname}`;
  loginForm: FormGroup;
  isOTPLogin: boolean = false;
  showPassword: boolean = false;
  processProgressBar: boolean = false;
  totalForms: string = '--';
  totalRecords: string = '--';
  totalUsers: string = '--';
  private returnUrl: string = '/dashboard';
  authenticatorChallenge: { challengeId: string; confirmationCode: string; expiresAt: string } | null = null;
  authenticatorCountdownSeconds = 0;
  authenticatorStatusMessage = 'Waiting for an approval…';
  private authenticatorTimer: ReturnType<typeof setInterval> | null = null;
  private authenticatorPollTimer: ReturnType<typeof setInterval> | null = null;
  private authenticatorPollInProgress = false;

  constructor(
    private fb: FormBuilder,
    private http: HttpClient,
    private router: Router,
    private route: ActivatedRoute,
    private toastr: ToastrService,
    private envService: EnvService,
    private toastrNotificationService: ToastrNotificationService,
    private profileState: UserProfileStateService,
    private cdr: ChangeDetectorRef,
    private company: CompanySettingsService,
    private authenticator: AuthenticatorService
  ) {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required]],
      otp: ['']
    });
  }

  ngOnInit(): void {
    this.company.getPublicBranding().subscribe({
      next: branding => { this.branding = branding; this.cdr.markForCheck(); },
      error: error => console.error('Unable to load public company branding:', error)
    });
    this.returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') || '/dashboard';
    this.loadPublicStats();

    const demoCredentials = sessionStorage.getItem('demo_login_credentials');
    if (demoCredentials) {
      try {
        const parsed = JSON.parse(demoCredentials);
        if (parsed?.email && parsed?.password) {
          this.setLoginMode('password');
          this.loginForm.patchValue({
            email: parsed.email,
            password: parsed.password,
            otp: ''
          });
          this.loginForm.markAsPristine();
          this.loginForm.markAsUntouched();
          this.cdr.detectChanges();
        }

      } catch {
        // ignore malformed demo credentials
      } finally {
        sessionStorage.removeItem('demo_login_credentials');
      }
    }
  }

  ngOnDestroy(): void {
    this.stopAuthenticatorTimers();
  }

  private loadPublicStats(): void {
    this.http.get<{ formCount: number; recordCount: number; userCount: number }>(
      `${this.envService.siteUrl}/api/PublicStats/GetStats`
    ).subscribe({
      next: (data) => {
        this.totalForms = this.formatCount(data.formCount);
        this.totalRecords = this.formatCount(data.recordCount);
        if (typeof data.userCount === 'number' && Number.isFinite(data.userCount)) {
          this.totalUsers = this.formatCount(data.userCount);
        } else {
          this.totalUsers = '--';
          console.error('Public stats response did not include a valid userCount.');
        }
        this.cdr.detectChanges();
      },
      error: () => { /* keep default '--' on failure */ }
    });
  }

  private formatCount(value: number): string {
    if (value >= 1_000_000) return (value / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M+';
    if (value >= 1_000) return Math.floor(value / 1_000) + 'k+';
    return value > 0 ? value + '+' : '0';
  }

  async DownloadImageReportFile(formName: string, recordId: string): Promise<any> {
    const payload = {
      formName: formName,
      recordId: recordId
    };

    return new Promise((response, error) => {

      const url = `${this.envService.siteUrl}/api/Login/UserLogin`;
      this.http.post<any[]>(url, this.loginForm.value).subscribe({

      });
    });
  }

  ValidateCredentials(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      this.toastr.error('Please enter valid credentials', 'Error');
      return;
    }
    this.processProgressBar = true;

    if (this.isOTPLogin == false) {
      if (this.loginForm.get('password')?.value.length <= 5) {
        this.processProgressBar = false;
        this.toastr.error('Please enter minimun 5 digit password', "Error");
        return;
      }
    }

    if (this.isOTPLogin == true) {
      if (!this.loginForm.get('otp')?.value) {
        this.processProgressBar = false;
        this.toastr.error('Please enter a valid OTP', 'Error');
        return;
      }
    }

    const payload = {
      UserEmail: this.loginForm.get('email')?.value,
      LoginType: this.isOTPLogin ? 'OTP' : 'Password',
      Password: this.isOTPLogin ? this.loginForm.get('otp')?.value : this.loginForm.get('password')?.value,
      OTP: this.isOTPLogin ? this.loginForm.get('otp')?.value : null,
    };

    this.http.post(`${this.envService.siteUrl}/api/Login/UserLogin`, payload)
      .pipe(finalize(() => { this.processProgressBar = false; this.cdr.detectChanges(); }))
      .subscribe({
        next: (res: any) => {
          try {
            if (res?.apiData?.requiresAuthenticator === true) {
              this.beginAuthenticatorWait(res.apiData);
              return;
            }

            if (res?.apiData?.refreshToken != null) {
              this.completePortalLogin(res.apiData);
            } else {
              this.processProgressBar = false;
              const apiMessage = res?.apiData?.message ?? res?.apiData?.Message;
              if (this.isOTPLogin) {
                this.toastr.error('Invalid OTP. Please check and try again.', 'Error');
              } else {
                this.toastr.error(apiMessage ?? 'Unauthorized User', 'Error');
              }
            }
          } catch {
            this.processProgressBar = false;
            this.toastr.error('Unexpected error. Please try again.', 'Error');
          }
        },
        error: (err) => {
          this.processProgressBar = false;
          if (err?.status === 401 || err?.status === 403) {
            if (this.isOTPLogin) {
              this.toastr.error('Invalid OTP. Please check and try again.', 'Error');
            } else {
              this.toastr.error('Unauthorized User', 'Error');
            }
          } else {
            this.toastr.error('Something went wrong. Please try again.', 'Error');
          }
        }
      });
  }

  private beginAuthenticatorWait(data: { challengeId?: string; confirmationCode?: string; expiresAt?: string }): void {
    if (!data.challengeId || !data.confirmationCode || !data.expiresAt) {
      this.toastr.error('The authenticator request was incomplete. Try signing in again.');
      return;
    }

    this.authenticatorChallenge = {
      challengeId: data.challengeId,
      confirmationCode: data.confirmationCode,
      expiresAt: data.expiresAt
    };
    this.authenticatorStatusMessage = 'Waiting for an approval…';
    this.updateAuthenticatorCountdown();
    this.authenticatorTimer = setInterval(() => this.updateAuthenticatorCountdown(), 1000);
    this.authenticatorPollTimer = setInterval(() => this.pollAuthenticatorRequest(), 2000);
  }

  private updateAuthenticatorCountdown(): void {
    if (!this.authenticatorChallenge) {
      return;
    }

    this.authenticatorCountdownSeconds = Math.max(
      0,
      Math.ceil((Date.parse(this.authenticatorChallenge.expiresAt) - Date.now()) / 1000)
    );
    if (this.authenticatorCountdownSeconds === 0) {
      this.stopAuthenticatorTimers();
      const challengeId = this.authenticatorChallenge.challengeId;
      this.authenticatorChallenge = null;
      this.authenticatorStatusMessage = '';
      this.authenticator.cancelLoginRequest(challengeId).subscribe({
        error: error => console.error('Unable to expire authenticator request:', error)
      });
      this.toastr.error('The authenticator request expired. Sign in again.');
    }
    this.cdr.markForCheck();
  }

  private pollAuthenticatorRequest(): void {
    const challenge = this.authenticatorChallenge;
    if (!challenge || this.authenticatorPollInProgress) {
      return;
    }

    this.authenticatorPollInProgress = true;
    this.authenticator.getLoginRequestStatus(challenge.challengeId).subscribe({
      next: response => {
        this.authenticatorPollInProgress = false;
        if (response.status === 'approved') {
          this.stopAuthenticatorTimers();
          this.authenticatorStatusMessage = 'Approval received. Completing sign-in…';
          this.authenticator.completeLogin(challenge.challengeId).subscribe({
            next: loginResponse => {
              const loginData = loginResponse?.apiData;
              if (loginData && typeof loginData['refreshToken'] === 'string') {
                this.authenticatorChallenge = null;
                this.completePortalLogin(loginData);
              } else {
                this.authenticatorChallenge = null;
                this.toastr.error('The approved sign-in could not be completed. Please sign in again.');
              }
              this.cdr.markForCheck();
            },
            error: error => {
              console.error('Unable to complete authenticator login:', error);
              this.authenticatorChallenge = null;
              this.toastr.error('The approved sign-in could not be completed. Please sign in again.');
              this.cdr.markForCheck();
            }
          });
        } else if (response.status !== 'pending') {
          this.stopAuthenticatorTimers();
          this.authenticatorChallenge = null;
          this.toastr.error(response.status === 'denied'
            ? 'The sign-in request was denied.'
            : 'The authenticator request expired or was cancelled.');
        }
        this.cdr.markForCheck();
      },
      error: error => {
        this.authenticatorPollInProgress = false;
        console.error('Unable to check authenticator request status:', error);
      }
    });
  }

  cancelAuthenticatorWait(): void {
    const challengeId = this.authenticatorChallenge?.challengeId;
    this.stopAuthenticatorTimers();
    this.authenticatorChallenge = null;
    if (challengeId) {
      this.authenticator.cancelLoginRequest(challengeId).subscribe({
        error: error => console.error('Unable to cancel authenticator request:', error)
      });
    }
    this.toastr.info('Sign-in cancelled.');
  }

  private stopAuthenticatorTimers(): void {
    if (this.authenticatorTimer) {
      clearInterval(this.authenticatorTimer);
      this.authenticatorTimer = null;
    }
    if (this.authenticatorPollTimer) {
      clearInterval(this.authenticatorPollTimer);
      this.authenticatorPollTimer = null;
    }
  }

  private completePortalLogin(data: Record<string, unknown>): void {
    const refreshToken = data['refreshToken'];
    const userEmail = data['userEmail'];
    if (typeof refreshToken !== 'string' || typeof userEmail !== 'string') {
      this.toastr.error('The sign-in response was incomplete. Please try again.');
      return;
    }

    this.stopEmailChecker = false;
    localStorage.setItem('authGuard', refreshToken);
    localStorage.setItem('userEmail', userEmail);
    localStorage.setItem('loginTime', Date.now().toString());
    localStorage.setItem('userRoleId', String(data['roleId'] ?? ''));
    localStorage.setItem('userRoleName', String(data['roleName'] ?? ''));
    localStorage.setItem('userSchemaName', String(data['userSchemaName'] ?? ''));
    localStorage.setItem('tenantCode', String(data['tenantCode'] ?? ''));
    localStorage.setItem('loginTimeZone', Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
    this.profileState.setPhoto(null);
    this.profileState.setName('');

    const profileUrl = `${this.envService.siteUrl}/api/UserRegistration/GetUserByEmail/${encodeURIComponent(userEmail)}`;
    this.http.get<any>(profileUrl, { headers: this.envService.getJwtToken() }).subscribe({
      next: profileRes => {
        const user = profileRes?.apiData;
        if (user) {
          this.profileState.setPhoto(user.ProfilePhoto || null);
          this.profileState.setName(`${user.FirstName || ''} ${user.LastName || ''}`.trim());
        }
      },
      error: () => { /* Navbar falls back to the email address. */ }
    });
    this.router.navigateByUrl(this.returnUrl);
    this.toastr.success('User logged in successfully', 'Success!');
  }

  resendOption = false;
  setLoginMode(mode: 'password' | 'otp') {
    this.isOTPLogin = mode === 'otp';

    if (this.isOTPLogin) {
      this.loginForm.get('password')?.clearValidators();
      this.loginForm.get('password')?.setValue('');
      this.loginForm.get('password')?.updateValueAndValidity();

      this.loginForm.get('otp')?.setValidators([Validators.required, Validators.minLength(6)]);
      this.loginForm.get('otp')?.updateValueAndValidity();
      this.resendOption = false;
    } else {
      this.loginForm.get('password')?.setValidators([Validators.required, Validators.minLength(6)]);
      this.loginForm.get('password')?.updateValueAndValidity();

      this.loginForm.get('otp')?.clearValidators();
      this.loginForm.get('otp')?.setValue('');
      this.loginForm.get('otp')?.updateValueAndValidity();
    }

    this.loginForm.get('password')?.markAsUntouched();
    this.loginForm.get('otp')?.markAsUntouched();
  }

  switchToOtpLogin(): void {
    this.setLoginMode('otp');
    this.toastr.info('Password reset flow uses OTP login. Enter email and click Send OTP.', 'Use OTP Login');
  }

  stopEmailChecker: boolean = false;
  checkEmaiId(value: string) {
    if (this.stopEmailChecker == true) {
      if (value == 'first') {
        setInterval(() => {
          this.CheckEmailValidOrNot();
        }, 5000);
      }
    }
  }

  resendButton: boolean = false;
  SendLoginOTP(value: string) {
    this.processProgressBar = true;
    this.cdr.detectChanges();
    const payload = {
      ToEmail: this.loginForm.get('email')?.value,
      Subject: null,
      Body: null,
      EmailType: 'OTP'
    };
    const url = `${this.envService.siteUrl}/api/Login/LoginUsingEmailOTP`;
    this.http.post(url, payload)
      .pipe(finalize(() => { this.processProgressBar = false; this.cdr.detectChanges(); }))
      .subscribe({
        next: (data: any) => {
          try {
            if (data.apiData.ResultStatus.toString().includes('Success')) {
              this.toastrNotificationService.showSuccess(data.apiData.ResultMessage.toString());
              this.stopEmailChecker = true;
              this.resendOption = true;
              if (value == 'resend') {
                this.resendButton = false;
                setTimeout(() => {
                  this.resendButton = true;
                }, 5000);
              } else {
                // first send - show resend after 5s
                this.resendButton = false;
                setTimeout(() => {
                  this.resendButton = true;
                }, 5000);
              }

            } else {
              this.toastrNotificationService.showError(data.apiData.ResultMessage.toString());
            }
            // alert(data.apiData);
            // console.log('Data saved successfully:', data.apiData);
          } catch (e) {
            console.log('Error processing response:', e);
          }
        },
        error: (error) => {
          this.toastr.error('Unauthorized User', "Error");
          console.error(error);
        }
      });
  }

  CheckEmailValidOrNot() {
    const payload = {
      LoginEmail: this.loginForm.get('email')?.value,
      LoginType: null,
      Password: null,
    };
    const url = `${this.envService.siteUrl}/api/Login/CheckEmailIsValidOrNot`;
    this.http.post(url, payload)  // Using form value
      .subscribe({
        next: (data: any) => {
          try {
            if (data.apiData.toString().includes('Delivered')) {
              //this.stopEmailChecker = false;
              //var popupMessage = data.apiData.toString();
              //var messageHeader = popupMessage.substring(0, popupMessage.lastIndexOf(':') - 1);
              //  var message = data.apiData.toString();
              //  this.toasterService.showSuccess(message, "Success");
              // this.resendButton = true;

              // if (value == 'first') {
              //   this.resendOption = true;
              //   setTimeout(() => {
              //     this.resendButton = true;
              //   }, 5000);
              // }

              // if (value == 'resend') {
              //   this.resendButton = false;
              //   setTimeout(() => {
              //     this.resendButton = true;
              //   }, 5000);
              // }

            } else {
              // var popupMessage = data.apiData.toString();
              // var messageHeader = popupMessage.substring(0, popupMessage.lastIndexOf(':') - 1);
              var message = data.apiData.toString();
              if (message.includes('Invalid Email Address')) {
                this.toastrNotificationService.showError(message, "Error");
              }
              // this.popupMessage = this.popupMessage.substring(this.popupMessage.lastIndexOf(':') + 1, this.popupMessage.length)
              // this.toasterService.showError(this.popupMessage, "Error");
              //this.isPopupVisible = true;
            }
            // alert(data.apiData);
            // console.log('Data saved successfully:', data.apiData);
          } catch (e) {
            console.log('Error processing response:', e);
          }
        },
        error: (error) => {
          this.toastr.error('Unauthorized User', "Error");
          console.error(error);
        }
      });
  }
}
