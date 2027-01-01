import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { AuthenticatorDevice, AuthenticatorService } from '../../services/authenticator.service';

@Component({
  selector: 'app-authenticator',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <main class="mx-auto max-w-3xl p-4 sm:p-8">
      <section class="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <p class="text-sm font-semibold uppercase tracking-wide text-cyan-700">LiveGen Authenticator</p>
        <h1 class="mt-2 text-2xl font-bold text-slate-900">Trusted devices</h1>
        <p class="mt-2 text-sm text-slate-600">
          Register this installed PWA on your phone to receive sign-in approval requests.
          Login requests expire after two minutes.
        </p>

        <label class="mt-6 block text-sm font-medium text-slate-700" for="device-name">Device name</label>
        <input id="device-name" [(ngModel)]="deviceName" maxlength="80"
          class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          placeholder="My phone">
        <button type="button" (click)="registerDevice()" [disabled]="busy"
          class="mt-4 rounded-lg bg-cyan-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
          {{ busy ? 'Registering…' : 'Enable push approvals on this device' }}
        </button>
        <p class="mt-3 text-xs text-slate-500">
          Notifications require HTTPS, notification permission, and the PWA installed on the device.
        </p>
      </section>

      <section class="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 class="text-lg font-semibold text-slate-900">Registered devices</h2>
        <p *ngIf="devices.length === 0" class="mt-3 text-sm text-slate-500">
          No authenticator devices are registered. Until you register one, password login remains unchanged.
        </p>
        <ul *ngIf="devices.length > 0" class="mt-4 divide-y divide-slate-100">
          <li *ngFor="let device of devices" class="flex items-center justify-between gap-4 py-3">
            <div>
              <p class="font-medium text-slate-800">{{ device.deviceName }}</p>
              <p class="text-xs text-slate-500">Added {{ device.createdAt | date:'medium' }}</p>
            </div>
            <button type="button" (click)="revokeDevice(device)" [disabled]="busy"
              class="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-700 disabled:opacity-50">
              Revoke
            </button>
          </li>
        </ul>
      </section>
    </main>
  `
})
export class AuthenticatorComponent implements OnInit {
  devices: AuthenticatorDevice[] = [];
  deviceName = 'My phone';
  busy = false;

  constructor(
    private readonly authenticator: AuthenticatorService,
    private readonly toastr: ToastrService,
    private readonly cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadDevices();
  }

  async registerDevice(): Promise<void> {
    if (!window.isSecureContext || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      this.toastr.error('Install and open the PWA over HTTPS on a supported device.', 'Push not available');
      return;
    }

    this.busy = true;
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        throw new Error('Notification permission was not granted.');
      }

      const { publicKey } = await firstValueFrom(this.authenticator.getVapidPublicKey());
      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: this.decodeVapidKey(publicKey)
        });
      }

      await firstValueFrom(this.authenticator.registerDevice(
        this.deviceName.trim() || 'My phone',
        subscription.toJSON()
      ));
      this.toastr.success('This device can now approve LiveGen sign-ins.', 'Authenticator enabled');
      this.loadDevices();
    } catch (error) {
      console.error('Unable to register authenticator device:', error);
      this.toastr.error('Could not register this device. Check push configuration and try again.', 'Registration failed');
    } finally {
      this.busy = false;
      this.cdr.markForCheck();
    }
  }

  revokeDevice(device: AuthenticatorDevice): void {
    this.busy = true;
    this.authenticator.revokeDevice(device.deviceId).subscribe({
      next: () => {
        this.devices = this.devices.filter(item => item.deviceId !== device.deviceId);
        this.toastr.success('Authenticator device revoked.');
        this.busy = false;
        this.cdr.markForCheck();
      },
      error: error => {
        console.error('Unable to revoke authenticator device:', error);
        this.toastr.error('Could not revoke the device. Try again.');
        this.busy = false;
        this.cdr.markForCheck();
      }
    });
  }

  private loadDevices(): void {
    this.authenticator.getDevices().subscribe({
      next: devices => {
        this.devices = devices;
        this.cdr.markForCheck();
      },
      error: error => {
        console.error('Unable to load authenticator devices:', error);
        this.toastr.error('Could not load authenticator devices.');
      }
    });
  }

  private decodeVapidKey(key: string): ArrayBuffer {
    const padded = key + '='.repeat((4 - key.length % 4) % 4);
    const binary = window.atob(padded.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index++) {
      bytes[index] = binary.charCodeAt(index);
    }

    return bytes.buffer;
  }
}