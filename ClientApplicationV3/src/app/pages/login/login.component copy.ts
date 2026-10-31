import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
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


@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  template: `
<div class="flex min-h-screen bg-slate-50">

  <!-- Left Branding Panel -->
  <div class="hidden lg:flex lg:w-1/2 bg-linear-to-br from-slate-900 via-slate-800 to-cyan-900 flex-col items-center justify-center p-12 relative overflow-hidden">
    <div class="absolute top-0 right-0 w-72 h-72 bg-cyan-500 opacity-10 rounded-full -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>
    <div class="absolute bottom-0 left-0 w-96 h-96 bg-cyan-400 opacity-10 rounded-full translate-y-1/2 -translate-x-1/2 pointer-events-none"></div>
    <div class="absolute top-1/2 left-1/2 w-64 h-64 bg-white opacity-5 rounded-full -translate-x-1/2 -translate-y-1/2 pointer-events-none"></div>

    <div class="relative z-10 text-center max-w-sm w-full">

      <!-- Brand Icon + Title -->
      <!-- <div class="w-48 h-24 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-2xl shadow-cyan-500/30 overflow-hidden border-2 border-white/20">
        <img src="company_logo_64.ico" alt="LiveGen Form Engine Logo" class="w-full h-full object-cover">
      </div> -->

      <h1 class="text-4xl font-bold tracking-tight mb-2">
        <span class="text-cyan-400">LiveGen &nbsp;</span> <span class="text-amber-300">Form Engine</span>
      </h1>
      <p class="text-slate-400 text-xs uppercase tracking-widest mb-4 font-medium">Enterprise Form Management Platform</p>
      <p class="text-slate-300 text-sm leading-relaxed border-l-2 border-amber-400 pl-3 text-left">
        Drag, drop, and configure - build production-ready forms in minutes. No developers needed, no waiting weeks for deployments.
      </p>

      <!-- Stats Row -->
      <div class="mt-7 grid grid-cols-3 gap-3">
        <div class="bg-white/5 rounded-xl py-3 px-2 border border-white/10">
          <p class="text-cyan-400 text-xl font-bold">{{ totalForms }}</p>
          <p class="text-slate-400 text-xs mt-0.5">Forms Built</p>
        </div>
        <div class="bg-white/5 rounded-xl py-3 px-2 border border-white/10">
          <p class="text-amber-300 text-xl font-bold">{{ totalRecords }}</p>
          <p class="text-slate-400 text-xs mt-0.5">Records Saved</p>
        </div>
        <div class="bg-white/5 rounded-xl py-3 px-2 border border-white/10">
          <p class="text-green-400 text-xl font-bold">99.9%</p>
          <p class="text-slate-400 text-xs mt-0.5">Uptime SLA</p>
        </div>
      </div>

      <!-- Feature Bullets -->
      <div class="mt-7 space-y-4 text-left">

        <div class="flex items-start">
          <div class="w-9 h-9 bg-cyan-500/20 rounded-lg flex items-center justify-center mr-3 shrink-0 mt-0.5">
            <svg class="w-4 h-4 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/>
            </svg>
          </div>
          <div>
            <p class="text-white text-sm font-medium">No-Code Form Builder</p>
            <p class="text-slate-400 text-xs mt-0.5 leading-relaxed">Drag and drop field components onto your canvas, reorder sections instantly, and configure validations, conditionals, and file uploads - all without writing a single line of code.</p>
          </div>
        </div>

        <div class="flex items-start">
          <div class="w-9 h-9 bg-cyan-500/20 rounded-lg flex items-center justify-center mr-3 shrink-0 mt-0.5">
            <svg class="w-4 h-4 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"/>
            </svg>
          </div>
          <div>
            <p class="text-white text-sm font-medium">Real-Time Processing &amp; Automation</p>
            <p class="text-slate-400 text-xs mt-0.5 leading-relaxed">Submissions trigger instant workflows - email notifications, PDF generation, database writes, and third-party integrations.</p>
          </div>
        </div>

        <div class="flex items-start">
          <div class="w-9 h-9 bg-cyan-500/20 rounded-lg flex items-center justify-center mr-3 shrink-0 mt-0.5">
            <svg class="w-4 h-4 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/>
            </svg>
          </div>
          <div>
            <p class="text-white text-sm font-medium">Secure Authentication &amp; Role Management</p>
            <p class="text-slate-400 text-xs mt-0.5 leading-relaxed">JWT-based sessions, OTP email verification, and granular role-based access ensure your data stays protected at every level.</p>
          </div>
        </div>

        <div class="flex items-start">
          <div class="w-9 h-9 bg-cyan-500/20 rounded-lg flex items-center justify-center mr-3 shrink-0 mt-0.5">
            <svg class="w-4 h-4 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/>
            </svg>
          </div>
          <div>
            <p class="text-white text-sm font-medium">Dashboard &amp; Analytics</p>
            <p class="text-slate-400 text-xs mt-0.5 leading-relaxed">Track submissions, monitor background jobs, manage client data, and view form performance from a unified dashboard.</p>
          </div>
        </div>

      </div>

      <!-- Trust Badge -->
      <div class="mt-7 flex items-center justify-center gap-2 bg-white/5 border border-white/10 rounded-xl py-3 px-4">
        <svg class="w-4 h-4 text-green-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/>
        </svg>
        <p class="text-slate-300 text-xs">Trusted by teams across finance, healthcare &amp; logistics</p>
      </div>

    </div>
  </div>

  <!-- Right Form Panel -->
  <div class="flex-1 flex flex-col items-center justify-center p-6 lg:p-16">

    <!-- Mobile Brand Header -->
    <div class="lg:hidden text-center mb-8">
      <div class="w-14 h-14 rounded-xl flex items-center justify-center mx-auto mb-3 shadow-lg overflow-hidden border border-slate-200">
        <img src="logo.jpg" alt="LiveGen Form Engine Logo" class="w-full h-full object-cover">
      </div>
      <h1 class="text-2xl font-bold text-slate-800">LiveGen Form Engine</h1>
    </div>

    <div class="w-full max-w-md">

      <!-- Page Header -->
      <div class="mb-8">
        <h2 class="text-3xl font-bold text-slate-800 mb-1">Sign in</h2>
        <p class="text-slate-500 text-sm">
          Welcome back! Don't have an account?
          <a routerLink="/register" class="text-cyan-600 font-medium hover:underline">Register with OTP</a>
        </p>
      </div>

      <!-- Login Mode Tabs -->
      <div class="flex bg-slate-100 rounded-xl p-1 mb-7">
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

      <form [formGroup]="loginForm" autocomplete="off" class="space-y-5">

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
          <a href="mailto:support@livegentechnologies.com" class="text-cyan-600 hover:text-cyan-700 hover:underline text-sm transition-colors">
            support&#64;livegentechnologies.com
          </a>
        </div>
        <p class="text-center text-xs text-slate-400 mt-2"> &copy; 2026 <strong> LiveGen </strong> All Rights Reserved
          Developed by <strong>Sandeep Kulkarni</strong> | <strong> https://livegentechnologies.com</strong>
        </p>
      </div>

    </div>
  </div>

</div>
  `,
  styles: []
})
export class LoginComponent implements OnInit {
  loginForm: FormGroup;
  isOTPLogin: boolean = false;
  showPassword: boolean = false;
  processProgressBar: boolean = false;
  totalForms: string = '--';
  totalRecords: string = '--';
  private returnUrl: string = '/dashboard';

  constructor(
    private fb: FormBuilder,
    private http: HttpClient,
    private router: Router,
    private route: ActivatedRoute,
    private toastr: ToastrService,
    private envService: EnvService,
    private toastrNotificationService: ToastrNotificationService,
    private profileState: UserProfileStateService,
    private cdr: ChangeDetectorRef
  ) {
    this.loginForm = this.fb.group({
      email:    ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required]],
      otp:      ['']
    });
  }

  ngOnInit(): void {
    this.returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') || '/dashboard';
    this.loadPublicStats();
  }

  private loadPublicStats(): void {
    this.http.get<{ formCount: number; recordCount: number }>(
      `${this.envService.siteUrl}/api/PublicStats/GetStats`
    ).subscribe({
      next: (data) => {
        this.totalForms   = this.formatCount(data.formCount);
        this.totalRecords = this.formatCount(data.recordCount);
        this.cdr.detectChanges();
      },
      error: () => { /* keep default '--' on failure */ }
    });
  }

  private formatCount(value: number): string {
    if (value >= 1_000_000) return (value / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M+';
    if (value >= 1_000)     return Math.floor(value / 1_000) + 'k+';
    return value > 0 ? value + '+' : '0';
  }

  async DownloadImageReportFile(formName: string, recordId: string): Promise<any> {    const payload = {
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
            if (res?.apiData?.refreshToken != null) {
              this.stopEmailChecker = false;
              localStorage.setItem('authGuard', res.apiData.refreshToken);
              localStorage.setItem('userEmail', res.apiData.userEmail);
              localStorage.setItem('loginTime', Date.now().toString());
              // Store role info for RBAC
              localStorage.setItem('userRoleId', res.apiData.roleId ?? '');
              localStorage.setItem('userRoleName', res.apiData.roleName ?? '');
              // Clear stale profile state from any previous session
              this.profileState.setPhoto(null);
              this.profileState.setName('');
              // Fetch profile to populate photo/name in navbar immediately after login
              const email = res.apiData.userEmail;
              const profileUrl = `${this.envService.siteUrl}/api/UserRegistration/GetUserByEmail/${encodeURIComponent(email)}`;
              this.http.get<any>(profileUrl, { headers: this.envService.getJwtToken() }).subscribe({
                next: (profileRes) => {
                  const user = profileRes?.apiData;
                  if (user) {
                    this.profileState.setPhoto(user.ProfilePhoto || null);
                    this.profileState.setName(`${user.FirstName || ''} ${user.LastName || ''}`.trim());
                  }
                },
                error: () => { /* non-critical, navbar will show email fallback */ }
              });
              this.router.navigateByUrl(this.returnUrl);
              this.toastr.success('User logged in successfully', 'Success!');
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

  CheckEmailValidOrNot() {    const payload = {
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



