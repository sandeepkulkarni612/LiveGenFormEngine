import { Component, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { ToastrService } from 'ngx-toastr';
import { EnvService } from '../../services/EnvService';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';
import { MatProgressBarModule } from '@angular/material/progress-bar';


@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatProgressBarModule],
  template: `
   <div class="flex items-center justify-center min-h-screen bg-gradient-to-br from-[#f1ddbf] via-[#f1ddbf] to-teal-400">
    <div
        class="bg-white/90 backdrop-blur-md rounded-3xl shadow-2xl p-10 w-full max-w-lg text-center space-y-8 border border-gray-200">
        <div class="mb-6">
            <img src="https://img.icons8.com/color/96/000000/lock--v1.png" alt="Login Icon"
                class="mx-auto mb-2 drop-shadow-lg" />
            <h2 class="text-3xl font-extrabold text-gray-800 mb-2 tracking-tight">Welcome to our team</h2>
            <!-- <p class="text-gray-500 text-base">Sign in to continue to your dashboard</p> -->
            <!-- Added Tagline -->
            <p class="text-lg text-cyan-700 font-medium mt-2 italic">
                Define your fields. We deliver the form — and you start working instantly.
            </p>
        </div>

        <form class="w-full space-y-7" [formGroup]="loginForm" autocomplete="off">
            <div class="grid grid-cols-1 gap-7">
                <div class="flex" [ngClass]="{ 'w-full': resendOption }">
                    <div class="w-full">
                        <div class="form-group text-left">
                            <label class="block text-sm font-medium text-gray-700 mb-1">Email <span
                                    class="text-red-600">*</span></label>
                            <input formControlName="email" [ngClass]="{
                                    'block w-full px-4 py-3 border-2 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:border-cyan-400 text-base transition': true,
                                    'border-red-600': loginForm.controls['email'].invalid && loginForm.controls['email'].touched
                                }" class="form-input" required placeholder="your@email.com">
                            <div *ngIf="loginForm.controls['email'].invalid && loginForm.controls['email'].touched">
                                <small class="text-red-600">Please enter a valid email.</small>
                            </div>
                        </div>
                    </div>
                    <div class="w-2/6" *ngIf="isOTPLogin && !resendOption">
                        <div class="flex justify-end mt-7">
                            <button
                                class="py-2 px-4 bg-gradient-to-r from-teal-400 to-cyan-600 text-white font-semibold rounded-lg shadow-md hover:from-teal-500 hover:to-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-300 transition"
                                type="button" (click)="SendLoginOTP('first')">
                                Send OTP
                            </button>
                        </div>
                    </div>
                </div>

                <div class="form-group text-left" *ngIf="!isOTPLogin">
                    <label class="block text-sm font-medium text-gray-700 mb-1">Password <span
                            class="text-red-600">*</span></label>
                    <input type="password" formControlName="password" [ngClass]="{
                            'block w-full px-4 py-3 border-2 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:border-cyan-400 text-base transition': true,
                            'border-red-600': loginForm.controls['password'].invalid && loginForm.controls['password'].touched
                        }" class="form-input" required placeholder="Your password">
                    <div *ngIf="loginForm.controls['password'].invalid && loginForm.controls['password'].touched">
                        <small class="text-red-600">Password must be at least 6 characters long.</small>
                    </div>
                </div>

                <div class="flex" *ngIf="isOTPLogin">
                    <div [ngClass]="{ 'w-5/6': resendOption, 'w-full': !resendOption }">
                        <div class="form-group text-left">
                            <label class="block text-sm font-semibold text-gray-700 mb-1">OTP <span
                                    class="text-red-600">*</span></label>
                            <input type="text" formControlName="otp" [ngClass]="{
                                    'block w-full px-4 py-3 border-2 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-cyan-400 focus:border-cyan-400 text-base transition': true,
                                    'border-red-600': loginForm.controls['otp'].invalid && loginForm.controls['otp'].touched
                                }" class="form-input" required placeholder="Enter OTP">
                            <div *ngIf="loginForm.controls['otp'].invalid && loginForm.controls['otp'].touched">
                                <small class="text-red-600">Please enter a valid OTP.</small>
                            </div>
                        </div>
                    </div>
                    <div class="w-2/6" *ngIf="isOTPLogin && resendOption">
                        <div class="flex justify-end mt-7">
                            <button *ngIf="resendButton"
                                class="py-2 px-4 bg-gradient-to-r from-teal-400 to-cyan-600 text-white font-semibold rounded-lg shadow-md hover:from-teal-500 hover:to-cyan-700 focus:outline-none focus:ring-2 focus:ring-cyan-300 transition"
                                type="button" (click)="SendLoginOTP('resend')" [disabled]="loginForm.invalid">
                                Resend OTP
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <mat-progress-bar mode="indeterminate" class="pb-2" *ngIf="processProgressBar"></mat-progress-bar>

            <div class="flex items-center justify-between mt-2">
                <button
                    class="py-2 px-4 bg-gradient-to-r from-gray-100 to-gray-200 text-cyan-700 rounded-lg hover:text-cyan-900 hover:from-gray-200 hover:to-gray-300 focus:outline-none focus:ring-2 focus:ring-cyan-200 transition"
                    type="button" (click)="IsOTPLogin()">
                    {{ isOTPLogin ? 'Login With Password' : 'Login with OTP' }}
                </button>
                <div class="flex space-x-2">
                    <button type="button" (click)="ValidateCredentials()" [disabled]="loginForm.invalid" [ngClass]="{
                                                'bg-gradient-to-r from-blue-600 to-teal-500 hover:from-blue-700 hover:to-teal-600 text-white': !loginForm.invalid,
                                                'bg-gray-400 text-gray-700 cursor-not-allowed': loginForm.invalid
                                            }" class="py-2 px-6 rounded-lg shadow-md focus:outline-none focus:ring-2 focus:ring-cyan-300 transition">
                        Submit
                    </button>

                </div>
            </div>
        </form>



        <!-- <!-- Email
        <div class="flex items-center text-gray-700 mb-1">
            <mat-icon class="text-blue-500 mr-2">mail_outline</mat-icon>
            <a href="mailto:support@livegenformengine.com" class="text-blue-700 hover:text-blue-900 hover:underline">
                <mat-label>support&#64;livegenformengine.com</mat-label>
            </a>
        </div>

        <!-- Phone 
        <div class="flex items-center text-gray-700 mt-0 pt-0">
            <mat-icon class="text-green-500 mr-2">support_agent</mat-icon>
            <mat-label>24/7 Support: +91-9975263368</mat-label>
        </div>

        <!-- Copyright 
        <div class="flex items-center justify-center text-xs text-gray-500 border-t border-gray-200 py-2 text-center">
            <mat-label>&copy; 2025 LiveGen Form Engine — All Rights Reserved.</mat-label>
        </div> -->

    </div>
</div>
  `,
  styles: []
})
export class LoginComponent {
  loginForm: FormGroup;
  isOTPLogin: boolean = false;
  @Output() userEmail = '';
  processProgressBar: boolean = false;
  supportEmail: string = 'support@livegenformengine.com';

  constructor(private fb: FormBuilder,
    private http: HttpClient,
    private router: Router,
    private toastr: ToastrService,
    private envService: EnvService,
    private toastrNotificationService: ToastrNotificationService,

  ) {
    this.loginForm = this.fb.group({
      email: ['sandeep.kulkarni612@gmail.com', [Validators.required, Validators.email,]],
      password: ['9975263368', [Validators.required,]],
      otp: ['9975263368',]

      //  email: ['', [Validators.required, Validators.email,]],
      // password: ['', [Validators.required,]],
      // otp: ['']
    });
  }

  ngOnInit(): void {
    // Initialization code, if any, goes here
    //const siteUrl = environment.siteUrl;
  }

  async DownloadImageReportFile(formName: string, recordId: string): Promise<any> {
    debugger;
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
    this.processProgressBar = true;
    debugger;
    if (this.loginForm.invalid) {
      this.toastr.error('Please enter valid credentials', "Error");
      return;
    }

    if (this.isOTPLogin == false) {
      if (this.loginForm.get('password')?.value.length <= 5) {
        this.toastr.error('Please enter minimun 5 digit password', "Error");
        return;
      }
    }

    if (this.isOTPLogin == true) {
      if (this.loginForm.get('otp')?.value.length < 10 || this.loginForm.get('otp')?.value.length > 10) {
        this.toastr.error('Please enter valid 10 digit otp', "Error");
        return;
      }
    }

    const payload = {
      UserEmail: this.loginForm.get('email')?.value,
      LoginType: this.isOTPLogin == true ? 'OTP' : 'Password',
      Password: this.isOTPLogin == true ? this.loginForm.get('otp')?.value : this.loginForm.get('password')?.value,
    };

    this.http.post(`${this.envService.siteUrl}/api/Login/UserLogin`, payload)  // Using form value
      .subscribe({
        next: (res: any) => {
          debugger;
          if (res.apiData.refreshToken != null) {
            this.stopEmailChecker = false;
            // if (res.userEmail === 'sandeep.kulkarni612@gmail.com') {
            //   localStorage.setItem("authGuard", res.apiData.refreshToken);
            //   localStorage.setItem("adminToken", res.apiData.userEmail);
            //   this.router.navigateByUrl('server-details');
            //   this.toastr.success('Admin User logged in successfully', "Success!");
            // }
            // else {
              localStorage.setItem("authGuard", res.apiData.refreshToken);
              localStorage.setItem("userEmail", res.apiData.userEmail);
              this.processProgressBar = false;
              this.router.navigate(['/dashboard']);
              this.toastr.success('User logged in successfully', "Success!");
            //}

          } else {
            this.processProgressBar = false;
            this.toastr.error('Unauthorized User', "Error");
          }
        },
        error: (error) => {
          this.processProgressBar = false;
          this.toastr.error('This site is currently under construction.', 'Error');
          window.location.href = '/api/api-fallback.html';
        }
      });
  }

  resendOption = false;
  IsOTPLogin() {
    this.isOTPLogin = !this.isOTPLogin;
    if (this.isOTPLogin) {
      this.loginForm.get('password')?.clearValidators();
      this.loginForm.get('password')?.updateValueAndValidity();
      this.loginForm.get('otp')?.setValidators([Validators.required, Validators.minLength(6)]);
      this.loginForm.get('otp')?.updateValueAndValidity();
      this.resendOption = false;
    } else {
      this.loginForm.get('password')?.setValidators([Validators.required, Validators.minLength(6)]);
      this.loginForm.get('password')?.updateValueAndValidity();
      this.loginForm.get('otp')?.clearValidators();
      this.loginForm.get('otp')?.updateValueAndValidity();
    }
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
    this.processProgressBar = false;
    debugger;
    const payload = {
      ToEmail: this.loginForm.get('email')?.value,
      Subject: null,
      Body: null,
      EmailType: 'OTP'
    };
    const url = `${this.envService.siteUrl}/api/Login/LoginUsingEmailOTP`;
    this.http.post(url, payload)  // Using form value
      .subscribe({
        next: (data: any) => {
          try {
            if (data.apidata.toString().includes('Success')) {
              this.toastrNotificationService.singleLineToasterMessage(data.apidata.toString());
              this.stopEmailChecker = true;
              // this.checkEmaiId(value);
              if (value == 'resend') {
                this.resendButton = false;
                setTimeout(() => {
                  this.resendButton = true;
                }, 5000);
              }
              this.processProgressBar = false;

            } else {
              this.toastrNotificationService.singleLineToasterMessage(data.apidata.toString());
              this.processProgressBar = false;
              // this.popupMessage = this.popupMessage.substring(this.popupMessage.lastIndexOf(':') + 1, this.popupMessage.length)
              // this.toasterService.showError(this.popupMessage, "Error");
              //this.isPopupVisible = true;
            }
            // alert(data.apidata);
            // console.log('Data saved successfully:', data.apidata);
          } catch (e) {
            console.log('Error processing response:', e);
          }
        },
        error: (error) => {
          this.toastr.error('Unauthorized User', "Error");
          error(error);
        }
      });
  }

  CheckEmailValidOrNot() {
    debugger;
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
            if (data.apidata.toString().includes('Delivered')) {
              //this.stopEmailChecker = false;
              //var popupMessage = data.apidata.toString();
              //var messageHeader = popupMessage.substring(0, popupMessage.lastIndexOf(':') - 1);
              //  var message = data.apidata.toString();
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
              // var popupMessage = data.apidata.toString();
              // var messageHeader = popupMessage.substring(0, popupMessage.lastIndexOf(':') - 1);
              var message = data.apidata.toString();
              if (message.includes('Invalid Email Address')) {
                this.toastrNotificationService.showError(message, "Error");
              }
              // this.popupMessage = this.popupMessage.substring(this.popupMessage.lastIndexOf(':') + 1, this.popupMessage.length)
              // this.toasterService.showError(this.popupMessage, "Error");
              //this.isPopupVisible = true;
            }
            // alert(data.apidata);
            // console.log('Data saved successfully:', data.apidata);
          } catch (e) {
            console.log('Error processing response:', e);
          }
        },
        error: (error) => {
          this.toastr.error('Unauthorized User', "Error");
          error(error);
        }
      });
  }
}
