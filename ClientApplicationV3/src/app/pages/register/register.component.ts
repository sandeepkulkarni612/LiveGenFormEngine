import { Component, ChangeDetectorRef, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormBuilder, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { ToastrService } from 'ngx-toastr';
import { EnvService } from '../../services/EnvService';
import { finalize } from 'rxjs/operators';
import { PrivacyPolicyComponent } from '../../layouts/components/privacy-policy.component';
import { TermsOfServiceComponent } from '../../layouts/components/terms-of-service.component';
import { CompanyBranding, CompanySettingsService } from '../../services/company-settings.service';

function passwordMatchValidator(group: AbstractControl): ValidationErrors | null {
  const password        = group.get('password')?.value;
  const confirmPassword = group.get('confirmPassword')?.value;
  return password && confirmPassword && password !== confirmPassword
    ? { passwordMismatch: true }
    : null;
}

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule, PrivacyPolicyComponent, TermsOfServiceComponent],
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
    <!-- <div class="grid grid-cols-3 gap-4 mb-8">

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

    </div> -->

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
  <div class="flex-1 flex flex-col items-center justify-center px-6 py-12">
    <div class="w-full max-w-md">

      <!-- Mobile Logo -->
      <div class="mb-8 flex justify-center lg:hidden">
        <div class="inline-flex max-w-full items-center gap-4">
          <img *ngIf="branding?.logoDataUrl" [src]="branding!.logoDataUrl" alt="Company logo" class="h-14 w-14 shrink-0 object-contain">
          <div class="min-w-0 text-left">
            <h1 class="truncate text-xl font-bold tracking-tight text-slate-800">
              <ng-container *ngIf="branding?.organizationName; else defaultMobileName">{{ branding!.organizationName }}</ng-container>
              <ng-template #defaultMobileName><span class="text-cyan-600">LiveGen</span> <span class="text-amber-600">Form Engine</span></ng-template>
            </h1>
            <p class="mt-1 text-xs text-slate-500">Enterprise Form Management Platform</p>
          </div>
        </div>
      </div>

      <h2 class="text-3xl font-bold text-slate-800 mb-1">Register with OTP</h2>
      <p class="text-slate-500 text-sm mb-1">
        Create your account using email OTP verification.
      </p>
      <p class="text-slate-500 text-sm mb-7">
        Already have an account?
        <a routerLink="/login" class="text-cyan-600 font-medium hover:underline">Sign in</a>
      </p>

      <!-- Step Indicator -->
      <div class="flex items-center gap-3 mb-7">
        <div class="flex items-center gap-2">
          <div class="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
            [ngClass]="otpSent ? 'bg-green-100 text-green-600' : 'bg-cyan-600 text-white'">
            @if (otpSent) {
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/>
              </svg>
            } @else { 1 }
          </div>
          <span class="text-sm font-medium" [ngClass]="otpSent ? 'text-green-600' : 'text-slate-700'">Your Details</span>
        </div>
        <div class="flex-1 h-px" [ngClass]="otpSent ? 'bg-green-300' : 'bg-slate-200'"></div>
        <div class="flex items-center gap-2">
          <div class="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
            [ngClass]="otpSent ? 'bg-cyan-600 text-white' : 'bg-slate-200 text-slate-500'">2</div>
          <span class="text-sm font-medium" [ngClass]="otpSent ? 'text-slate-700' : 'text-slate-400'">Verify Email</span>
        </div>
      </div>

      <form [formGroup]="registerForm" autocomplete="off" class="space-y-4">

        <!-- Step 1: User Details -->
        <div [class.hidden]="otpSent">

          <!-- First Name + Last Name -->
          <div class="grid grid-cols-2 gap-3 mb-4">
            <!-- First Name -->
            <div>
              <label class="block text-sm font-medium text-slate-700 mb-1.5">
                First Name <span class="text-red-500">*</span>
              </label>
              <div class="relative">
                <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <svg class="h-4 w-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/>
                  </svg>
                </div>
                <input formControlName="firstName" type="text" placeholder="John"
                  class="block w-full pl-10 pr-4 py-3 border rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all duration-150"
                  [ngClass]="{
                    'border-red-400 focus:ring-red-100 bg-red-50': registerForm.controls['firstName'].invalid && registerForm.controls['firstName'].touched,
                    'border-slate-200 focus:ring-cyan-100 focus:border-cyan-400 bg-white': !(registerForm.controls['firstName'].invalid && registerForm.controls['firstName'].touched)
                  }">
              </div>
              <p *ngIf="registerForm.controls['firstName'].invalid && registerForm.controls['firstName'].touched"
                class="mt-1.5 text-xs text-red-500 flex items-center gap-1">
                <svg class="w-3.5 h-3.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd"/>
                </svg>
                First name is required.
              </p>
            </div>
            <!-- Last Name -->
            <div>
              <label class="block text-sm font-medium text-slate-700 mb-1.5">
                Last Name
              </label>
              <div class="relative">
                <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <svg class="h-4 w-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/>
                  </svg>
                </div>
                <input formControlName="lastName" type="text" placeholder="Doe"
                  class="block w-full pl-10 pr-4 py-3 border rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all duration-150"
                  [ngClass]="{
                    'border-slate-200 focus:ring-cyan-100 focus:border-cyan-400 bg-white': true
                  }">
              </div>
            </div>
          </div>

          <!-- Email -->
          <div class="mb-4">
            <label class="block text-sm font-medium text-slate-700 mb-1.5">
              Email address <span class="text-red-500">*</span>
            </label>
            <div class="relative">
              <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <svg class="h-4 w-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
                </svg>
              </div>
              <input formControlName="email" type="email" placeholder="you@example.com"
                class="block w-full pl-10 pr-4 py-3 border rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all duration-150"
                [ngClass]="{
                  'border-red-400 focus:ring-red-100 bg-red-50': registerForm.controls['email'].invalid && registerForm.controls['email'].touched,
                  'border-slate-200 focus:ring-cyan-100 focus:border-cyan-400 bg-white': !(registerForm.controls['email'].invalid && registerForm.controls['email'].touched)
                }">
            </div>
            <p *ngIf="registerForm.controls['email'].invalid && registerForm.controls['email'].touched"
              class="mt-1.5 text-xs text-red-500 flex items-center gap-1">
              <svg class="w-3.5 h-3.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd"/>
              </svg>
              Please enter a valid email address.
            </p>
          </div>

          <!-- Password -->
          <div class="mb-4">
            <label class="block text-sm font-medium text-slate-700 mb-1.5">
              Password (optional)
            </label>
            <div class="relative">
              <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <svg class="h-4 w-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/>
                </svg>
              </div>
              <input [type]="showPassword ? 'text' : 'password'" formControlName="password"
                placeholder="Min. 6 characters"
                class="block w-full pl-10 pr-11 py-3 border rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all duration-150"
                [ngClass]="{
                  'border-red-400 focus:ring-red-100 bg-red-50': registerForm.controls['password'].invalid && registerForm.controls['password'].touched,
                  'border-slate-200 focus:ring-cyan-100 focus:border-cyan-400 bg-white': !(registerForm.controls['password'].invalid && registerForm.controls['password'].touched)
                }">
              <button type="button" (click)="generatePassword()"
                class="absolute inset-y-0 right-10 pr-3 flex items-center text-cyan-600 hover:text-cyan-700 transition-colors text-xs font-semibold">
                Generate
              </button>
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
            <div class="mt-2">
              <div class="flex items-center justify-between mb-1">
                <span class="text-xs font-medium text-slate-500">Password strength</span>
                <span class="text-xs font-semibold" [ngClass]="passwordStrengthMeta().colorClass">
                  {{ passwordStrengthMeta().label }}
                </span>
              </div>
              <div class="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div class="h-full rounded-full transition-all duration-200" [ngClass]="passwordStrengthMeta().barClass" [style.width.%]="passwordStrengthMeta().percent"></div>
              </div>
            </div>
            <p *ngIf="registerForm.controls['password'].invalid && registerForm.controls['password'].touched"
              class="mt-1.5 text-xs text-red-500 flex items-center gap-1">
              <svg class="w-3.5 h-3.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd"/>
              </svg>
              If provided, password must be at least 6 characters.
            </p>
          </div>

          <!-- Confirm Password -->
          <div class="mb-5">
            <label class="block text-sm font-medium text-slate-700 mb-1.5">
              Confirm Password (optional)
            </label>
            <div class="relative">
              <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <svg class="h-4 w-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/>
                </svg>
              </div>
              <input [type]="showConfirmPassword ? 'text' : 'password'" formControlName="confirmPassword"
                placeholder="Re-enter your password"
                class="block w-full pl-10 pr-11 py-3 border rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all duration-150"
                [ngClass]="{
                  'border-red-400 focus:ring-red-100 bg-red-50': (registerForm.controls['confirmPassword'].invalid || registerForm.hasError('passwordMismatch')) && registerForm.controls['confirmPassword'].touched,
                  'border-slate-200 focus:ring-cyan-100 focus:border-cyan-400 bg-white': !((registerForm.controls['confirmPassword'].invalid || registerForm.hasError('passwordMismatch')) && registerForm.controls['confirmPassword'].touched)
                }">
              <button type="button" (click)="showConfirmPassword = !showConfirmPassword"
                class="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 transition-colors">
                <svg *ngIf="!showConfirmPassword" class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>
                </svg>
                <svg *ngIf="showConfirmPassword" class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"/>
                </svg>
              </button>
            </div>
            <p *ngIf="registerForm.hasError('passwordMismatch') && registerForm.controls['confirmPassword'].touched"
              class="mt-1.5 text-xs text-red-500 flex items-center gap-1">
              <svg class="w-3.5 h-3.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd"/>
              </svg>
              Passwords do not match.
            </p>
          </div>

          <!-- Send OTP Button -->
          <button type="button" (click)="sendOTP()" [disabled]="processing"
            class="w-full py-3.5 px-6 rounded-xl font-semibold text-sm transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-cyan-400 flex items-center justify-center gap-2"
            [ngClass]="{
              'bg-cyan-600 hover:bg-cyan-700 active:bg-cyan-800 text-white shadow-lg shadow-cyan-600/20': !processing,
              'bg-slate-200 text-slate-400 cursor-not-allowed': processing
            }">
            @if (processing) {
              <svg class="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"/>
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
              </svg>
              Sending OTP...
            } @else {
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
              </svg>
              Send Verification OTP
            }
          </button>

        </div>

        <!-- Step 2: OTP Verification -->
        <div *ngIf="otpSent">

          <!-- Info Banner -->
          <div class="flex items-start gap-3 bg-cyan-50 border border-cyan-200 rounded-xl p-4 mb-5">
            <svg class="w-5 h-5 text-cyan-600 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
            </svg>
            <div>
              <p class="text-sm font-medium text-cyan-800">OTP sent to your email</p>
              <p class="text-xs text-cyan-600 mt-0.5">Check your inbox at <span class="font-semibold">{{ registerForm.get('email')?.value }}</span></p>
            </div>
          </div>

          <!-- OTP Field -->
          <div class="mb-5">
            <label class="block text-sm font-medium text-slate-700 mb-1.5">
              Verification OTP <span class="text-red-500">*</span>
            </label>
            <div class="relative">
              <div class="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <svg class="h-4 w-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/>
                </svg>
              </div>
              <input type="text" formControlName="otp" placeholder="Enter OTP from your email"
                class="block w-full pl-10 pr-4 py-3 border rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all duration-150"
                [ngClass]="{
                  'border-red-400 focus:ring-red-100 bg-red-50': registerForm.controls['otp'].invalid && registerForm.controls['otp'].touched,
                  'border-slate-200 focus:ring-cyan-100 focus:border-cyan-400 bg-white': !(registerForm.controls['otp'].invalid && registerForm.controls['otp'].touched)
                }">
            </div>
            <p *ngIf="registerForm.controls['otp'].invalid && registerForm.controls['otp'].touched"
              class="mt-1.5 text-xs text-red-500 flex items-center gap-1">
              <svg class="w-3.5 h-3.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd"/>
              </svg>
              Please enter the OTP.
            </p>
          </div>

          <!-- Register Button -->
          <button type="button" (click)="register()" [disabled]="processing"
            class="w-full py-3.5 px-6 rounded-xl font-semibold text-sm transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-cyan-400 flex items-center justify-center gap-2"
            [ngClass]="{
              'bg-cyan-600 hover:bg-cyan-700 active:bg-cyan-800 text-white shadow-lg shadow-cyan-600/20': !processing,
              'bg-slate-200 text-slate-400 cursor-not-allowed': processing
            }">
            @if (processing) {
              <svg class="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"/>
                <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
              </svg>
              Creating Account...
            } @else {
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"/>
              </svg>
              Verify &amp; Create Account
            }
          </button>

          <!-- Resend / Back -->
          <div class="flex items-center justify-between mt-4">
            <button type="button" (click)="goBack()"
              class="text-sm text-slate-500 hover:text-slate-700 flex items-center gap-1 transition-colors">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/>
              </svg>
              Edit details
            </button>
            <button type="button" (click)="resendOTP()" [disabled]="resendCooldown > 0 || processing"
              class="text-sm transition-colors"
              [ngClass]="resendCooldown > 0 ? 'text-slate-400 cursor-not-allowed' : 'text-cyan-600 hover:text-cyan-700'">
              {{ resendCooldown > 0 ? 'Resend in ' + resendCooldown + 's' : 'Resend OTP' }}
            </button>
          </div>

        </div>

      </form>

      <!-- Footer -->
      <div class="mt-8 pt-6 border-t border-slate-200">
        <p class="text-center text-xs text-slate-400">
          By creating an account, you agree to our
          <button type="button" (click)="showTerms = true" class="text-cyan-600 hover:underline">Terms of Service</button>
          and
          <button type="button" (click)="showPrivacy = true" class="text-cyan-600 hover:underline">Privacy Policy</button>
        </p>
      </div>

      <app-privacy-policy *ngIf="showPrivacy" (close)="showPrivacy = false"></app-privacy-policy>
      <app-terms-of-service *ngIf="showTerms" (close)="showTerms = false"></app-terms-of-service>

    </div>
  </div>

</div>
  `,
  styles: []
})
export class RegisterComponent implements OnInit {
  branding: CompanyBranding | null = null;
  readonly currentYear = new Date().getFullYear();
  readonly websiteDomain = `https://${window.location.hostname}`;
  registerForm: FormGroup;
  otpSent       = false;
  processing    = false;
  showPassword  = false;
  showConfirmPassword = false;
  showPrivacy = false;
  showTerms = false;
  resendCooldown = 0;
  private cooldownInterval: any;

  constructor(
    private fb: FormBuilder,
    private http: HttpClient,
    private router: Router,
    private toastr: ToastrService,
    private envService: EnvService,
    private cdr: ChangeDetectorRef,
    private company: CompanySettingsService
  ) {
    this.registerForm = this.fb.group(
      {
        firstName:       ['', [Validators.required, Validators.minLength(2)]],
        lastName:        [''],
        email:           ['', [Validators.required, Validators.email]],
        password:        ['', [Validators.minLength(6)]],
        confirmPassword: [''],
        otp:             ['']
      },
      { validators: passwordMatchValidator }
    );
  }

  ngOnInit(): void {
    this.company.getPublicBranding().subscribe({
      next: branding => { this.branding = branding; this.cdr.markForCheck(); },
      error: error => console.error('Unable to load public company branding:', error)
    });
  }

  sendOTP(): void {
    const { firstName, email, password, confirmPassword } = this.registerForm.controls;
    firstName.markAsTouched();
    email.markAsTouched();

    if (firstName.invalid || email.invalid) {
      this.toastr.error('Please fill in all fields correctly.', 'Error');
      return;
    }
    if ((password.value || confirmPassword.value) && (password.invalid || this.registerForm.hasError('passwordMismatch'))) {
      password.markAsTouched();
      confirmPassword.markAsTouched();
      this.toastr.error('Please fix password details or leave both password fields empty.', 'Error');
      return;
    }
    if (this.registerForm.hasError('passwordMismatch')) {
      this.toastr.error('Passwords do not match.', 'Error');
      return;
    }

    this.processing = true;
    this.cdr.detectChanges();

    const payload = { ToEmail: email.value, EmailType: 'OTP' };

    this.http.post(`${this.envService.siteUrl}/api/Login/LoginUsingEmailOTP`, payload)
      .pipe(finalize(() => { this.processing = false; this.cdr.detectChanges(); }))
      .subscribe({
        next: (res: any) => {
          if (res?.apiData?.ResultStatus?.toString().includes('Success')) {
            this.otpSent = true;
            this.registerForm.get('otp')?.setValidators([Validators.required]);
            this.registerForm.get('otp')?.updateValueAndValidity();
            this.toastr.success(res?.apiData?.ResultMessage ?? 'OTP has been sent successfully.', 'OTP Sent');
            this.startResendCooldown();
          } else {
            this.toastr.error(res?.apiData?.ResultMessage ?? 'Failed to send OTP. Try again.', 'Error');
          }
        },
        error: () => {
          this.toastr.error('Failed to send OTP. Please try again.', 'Error');
        }
      });
  }

  resendOTP(): void {
    if (this.resendCooldown > 0 || this.processing) return;

    this.processing = true;
    this.cdr.detectChanges();

    const payload = { ToEmail: this.registerForm.get('email')?.value, EmailType: 'OTP' };

    this.http.post(`${this.envService.siteUrl}/api/Login/LoginUsingEmailOTP`, payload)
      .pipe(finalize(() => { this.processing = false; this.cdr.detectChanges(); }))
      .subscribe({
        next: (res: any) => {
          if (res?.apiData?.ResultStatus?.toString().includes('Success')) {
            this.toastr.success(res?.apiData?.ResultMessage ?? 'A new OTP has been sent.', 'OTP Resent');
            this.startResendCooldown();
          } else {
            this.toastr.error('Failed to resend OTP.', 'Error');
          }
        },
        error: () => {
          this.toastr.error('Failed to resend OTP. Please try again.', 'Error');
        }
      });
  }

  register(): void {
    this.registerForm.get('otp')?.markAsTouched();
    if (this.registerForm.get('otp')?.invalid) {
      this.toastr.error('Please enter the OTP.', 'Error');
      return;
    }

    this.processing = true;
    this.cdr.detectChanges();

    const payload = {
      FirstName: this.registerForm.get('firstName')?.value,
      LastName:  this.registerForm.get('lastName')?.value ?? '',
      Email:     this.registerForm.get('email')?.value,
      Password:  this.registerForm.get('password')?.value,
      OTP:       this.registerForm.get('otp')?.value
    };

    this.http.post(`${this.envService.siteUrl}/api/UserRegistration/RegisterWithOTP`, payload)
      .pipe(finalize(() => { this.processing = false; this.cdr.detectChanges(); }))
      .subscribe({
        next: (res: any) => {
          try {
            if (res?.apiData?.ResultStatus?.toString().includes('Success')) {
              this.toastr.success('Account created successfully. Check your email for your default login credentials.', 'Welcome!');
              this.router.navigate(['/login']);
            } else {
              this.toastr.error(res?.apiData?.ResultMessage ?? 'Registration failed.', 'Error');
            }
          } catch {
            this.toastr.error('Unexpected error. Please try again.', 'Error');
          }
        },
        error: (err) => {
          if (err?.status === 400) {
            this.toastr.error(err.error ?? 'Invalid registration data.', 'Error');
          } else {
            this.toastr.error('Something went wrong. Please try again.', 'Error');
          }
        }
      });
  }

  goBack(): void {
    this.otpSent = false;
    this.registerForm.get('otp')?.reset('');
    this.registerForm.get('otp')?.clearValidators();
    this.registerForm.get('otp')?.updateValueAndValidity();
    clearInterval(this.cooldownInterval);
    this.resendCooldown = 0;
  }

  generatePassword(): void {
    const generatedPassword = this.buildStrongPassword(12);
    this.registerForm.patchValue({
      password: generatedPassword,
      confirmPassword: generatedPassword
    });
    this.registerForm.get('password')?.markAsDirty();
    this.registerForm.get('password')?.markAsTouched();
    this.registerForm.get('confirmPassword')?.markAsDirty();
    this.registerForm.get('confirmPassword')?.markAsTouched();
    this.registerForm.get('password')?.updateValueAndValidity();
    this.registerForm.get('confirmPassword')?.updateValueAndValidity();
    this.cdr.detectChanges();
  }

  passwordStrengthMeta(): { label: string; percent: number; colorClass: string; barClass: string } {
    const password = this.registerForm.get('password')?.value ?? '';
    const score = this.getPasswordStrengthScore(password);

    if (!password) {
      return { label: 'Not set', percent: 0, colorClass: 'text-slate-400', barClass: 'bg-slate-300' };
    }

    if (score <= 1) {
      return { label: 'Weak', percent: 25, colorClass: 'text-red-600', barClass: 'bg-red-500' };
    }

    if (score === 2) {
      return { label: 'Fair', percent: 50, colorClass: 'text-amber-600', barClass: 'bg-amber-500' };
    }

    if (score === 3) {
      return { label: 'Good', percent: 75, colorClass: 'text-cyan-600', barClass: 'bg-cyan-500' };
    }

    return { label: 'Strong', percent: 100, colorClass: 'text-emerald-600', barClass: 'bg-emerald-500' };
  }

  private getPasswordStrengthScore(password: string): number {
    let score = 0;

    if (password.length >= 8) score += 1;
    if (password.length >= 12) score += 1;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
    if (/\d/.test(password)) score += 1;
    if (/[^A-Za-z0-9]/.test(password)) score += 1;

    return Math.min(score, 4);
  }

  private buildStrongPassword(length: number): string {
    const lower = 'abcdefghjkmnpqrstuvwxyz';
    const upper = 'ABCDEFGHJKMNPQRSTUVWXYZ';
    const digits = '23456789';
    const special = '!@#$%&*?';
    const allCharacters = lower + upper + digits + special;

    const pick = (characters: string) => characters[Math.floor(Math.random() * characters.length)];
    const characters = [
      pick(lower),
      pick(upper),
      pick(digits),
      pick(special)
    ];

    while (characters.length < length) {
      characters.push(pick(allCharacters));
    }

    for (let index = characters.length - 1; index > 0; index--) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [characters[index], characters[swapIndex]] = [characters[swapIndex], characters[index]];
    }

    return characters.join('');
  }

  private startResendCooldown(): void {
    this.resendCooldown = 30;
    clearInterval(this.cooldownInterval);
    this.cooldownInterval = setInterval(() => {
      this.resendCooldown--;
      this.cdr.detectChanges();
      if (this.resendCooldown <= 0) clearInterval(this.cooldownInterval);
    }, 1000);
  }
}


