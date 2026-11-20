import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { firstValueFrom, Subscription } from 'rxjs';
import { AuthService } from '../../services/AuthService';
import { EnvService } from '../../services/EnvService';
import { PageTitleService } from '../../services/PageTitle.service';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';

interface LeaveEmployee {
  email: string;
  firstName: string;
  lastName: string;
}

interface LeaveType {
  recordId: string;
  name: string;
  isActive: boolean;
}

interface LeaveBalance {
  employeeEmail: string;
  employeeName: string;
  leaveTypeId: string;
  leaveTypeName: string;
  year: number;
  grantedDays: number;
  usedDays: number;
  availableDays: number;
}

interface LeaveRequest {
  recordId: string;
  employeeEmail: string;
  employeeName: string;
  leaveTypeId: string;
  leaveTypeName: string;
  startDate: string;
  endDate: string;
  requestedDays: number;
  reason: string | null;
  status: string;
  reviewComment: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

interface LeaveReportRow {
  employeeEmail: string;
  employeeName: string;
  leaveTypeName: string;
  status: string;
  requestCount: number;
  totalDays: number;
}

interface CalendarDay {
  date: Date;
  isoDate: string;
  isCurrentMonth: boolean;
  requests: LeaveRequest[];
}

type ManagementTab = 'requests' | 'balances' | 'types' | 'report' | 'employee-balances';

@Component({
  selector: 'app-leave-management',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  template: `
    <main class="w-full space-y-4 p-3">
      <header class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <!-- <h1 class="text-xl font-semibold text-slate-900">Leave Management</h1> -->
          <p class="mt-1 text-md text-slate-600">Request leave, review requests, and manage annual balances.</p>
        </div>
        <button type="button" (click)="loadAll()" [disabled]="isLoading"
          class="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">
          <mat-icon aria-hidden="true" [class.animate-spin]="isLoading">refresh</mat-icon>
          Refresh
        </button>
      </header>

      <p *ngIf="errorMessage" role="alert" class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
        {{ errorMessage }}
      </p>

      <div *ngIf="deleteLeaveTypeTarget" class="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-4">
        <section role="alertdialog" aria-modal="true" aria-labelledby="deleteLeaveTypeTitle"
          class="w-full max-w-md rounded-xl bg-white p-5 shadow-2xl">
          <h2 id="deleteLeaveTypeTitle" class="text-lg font-semibold text-slate-900">Delete leave type?</h2>
          <p class="mt-2 text-sm text-slate-600">
            Delete “{{ deleteLeaveTypeTarget.name }}”? Leave types referenced by any balance or request cannot be deleted; deactivate those instead.
          </p>
          <p *ngIf="errorMessage" role="alert" class="mt-3 rounded-lg border border-red-200 bg-red-50 p-2 text-sm text-red-700">
            {{ errorMessage }}
          </p>
          <div class="mt-5 flex justify-end gap-2">
            <button type="button" (click)="cancelDeleteLeaveType()" [disabled]="isSaving"
              class="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50">Cancel</button>
            <button type="button" (click)="deleteLeaveType()" [disabled]="isSaving"
              class="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50">
              {{ isSaving ? 'Deleting...' : 'Delete leave type' }}
            </button>
          </div>
        </section>
      </div>

      <section class="grid gap-3 sm:grid-cols-3">
        <article class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">{{ canManage ? 'Granted balance' : 'My leave balance' }} · {{ selectedYear }}</p>
          <p class="mt-1 text-2xl font-bold text-indigo-700">{{ myAvailableDays }} days</p>
          <p class="text-xs text-slate-500">{{ canManage ? 'Across configured employee balances' : 'Across configured leave types' }}</p>
        </article>
        <article class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">{{ canManage ? 'Pending requests' : 'My pending requests' }}</p>
          <p class="mt-1 text-2xl font-bold text-amber-600">{{ pendingCount }}</p>
          <p class="text-xs text-slate-500">Waiting for Admin/HR review</p>
        </article>
        <article class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <p class="text-xs font-medium uppercase tracking-wide text-slate-500">{{ canManage ? 'Approved days' : 'My approved days' }} · {{ selectedYear }}</p>
          <p class="mt-1 text-2xl font-bold text-emerald-700">{{ myUsedDays }} days</p>
          <p class="text-xs text-slate-500">{{ canManage ? 'Across configured employee balances' : 'Calendar days, including weekends and holidays' }}</p>
        </article>
      </section>

      <nav class="flex flex-wrap gap-2 border-b border-slate-200" aria-label="Leave management sections">
        <button type="button" (click)="activeTab = 'requests'" [class.bg-indigo-50]="activeTab === 'requests'"
          [class.text-indigo-700]="activeTab === 'requests'"
          class="rounded-t-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">Requests & calendar</button>
        <button type="button" (click)="activeTab = 'balances'" [class.bg-indigo-50]="activeTab === 'balances'"
          [class.text-indigo-700]="activeTab === 'balances'"
          class="rounded-t-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">Balances</button>
        <button *ngIf="canManage" type="button" (click)="activeTab = 'types'" [class.bg-indigo-50]="activeTab === 'types'"
          [class.text-indigo-700]="activeTab === 'types'"
          class="rounded-t-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">Leave types</button>
        <button *ngIf="canManage" type="button" (click)="activeTab = 'report'" [class.bg-indigo-50]="activeTab === 'report'"
          [class.text-indigo-700]="activeTab === 'report'"
          class="rounded-t-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">Reports</button>
        <button *ngIf="canManage" type="button" (click)="activeTab = 'employee-balances'" [class.bg-indigo-50]="activeTab === 'employee-balances'"
          [class.text-indigo-700]="activeTab === 'employee-balances'"
          class="rounded-t-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">Employee balances</button>
      </nav>

      <section *ngIf="activeTab === 'requests'" class="space-y-4">
        <form (ngSubmit)="submitRequest()" class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <h2 class="font-semibold text-slate-900">Request leave</h2>
          <p *ngIf="!activeLeaveTypes.length" class="mt-2 text-sm text-amber-700">
            No active leave types are available yet.
            <button *ngIf="canManage" type="button" (click)="activeTab = 'types'" class="font-semibold underline">Configure leave types</button>
          </p>
          <div class="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label class="text-sm text-slate-700">
              Leave type
              <select [(ngModel)]="newRequest.leaveTypeId" name="leaveType" required
                class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
                <option value="" disabled>Select a type</option>
                <option *ngFor="let type of activeLeaveTypes" [value]="type.recordId">{{ type.name }}</option>
              </select>
            </label>
            <label class="text-sm text-slate-700">
              Start date
              <input [(ngModel)]="newRequest.startDate" name="startDate" type="date" required
                class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
              <!-- <span *ngIf="newRequest.startDate" class="mt-1 block text-xs text-slate-500">
                {{ newRequest.startDate | date:'dd/MM/yyyy':'UTC' }}
              </span> -->
            </label>
            <label class="text-sm text-slate-700">
              End date
              <input [(ngModel)]="newRequest.endDate" name="endDate" type="date" required
                class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
              <!-- <span *ngIf="newRequest.endDate" class="mt-1 block text-xs text-slate-500">
                {{ newRequest.endDate | date:'dd/MM/yyyy':'UTC' }}
              </span> -->
            </label>
            <label class="text-sm text-slate-700">
              Reason (optional)
              <input [(ngModel)]="newRequest.reason" name="reason" maxlength="1000"
                class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
            </label>
          </div>
          <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p class="text-xs text-slate-500">Pending requests do not reserve balance. Approved leave is deducted from the calendar-year balance.</p>
            <button type="submit" [disabled]="isSaving || !activeLeaveTypes.length"
              class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
              {{ isSaving ? 'Submitting...' : 'Submit request' }}
            </button>
          </div>
        </form>

        <section class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 class="font-semibold text-slate-900">Leave calendar</h2>
              <p class="text-xs text-slate-500">Requests are shown by their submitted status.</p>
            </div>
            <div class="flex items-center gap-2">
              <button type="button" (click)="changeMonth(-1)" aria-label="Previous month"
                class="rounded p-1 text-slate-600 hover:bg-slate-100"><mat-icon>chevron_left</mat-icon></button>
              <span class="min-w-32 text-center text-sm font-semibold text-slate-700">{{ calendarLabel }}</span>
              <button type="button" (click)="changeMonth(1)" aria-label="Next month"
                class="rounded p-1 text-slate-600 hover:bg-slate-100"><mat-icon>chevron_right</mat-icon></button>
            </div>
          </div>
          <div class="grid grid-cols-7 border-l border-t border-slate-200 text-center text-xs font-semibold text-slate-500">
            <div *ngFor="let dayName of dayNames" class="border-b border-r border-slate-200 bg-slate-50 p-2">{{ dayName }}</div>
            <div *ngFor="let day of calendarDays" class="min-h-24 border-b border-r border-slate-200 p-1 text-left"
              [class.bg-slate-50]="!day.isCurrentMonth">
              <span class="text-xs" [class.text-slate-400]="!day.isCurrentMonth">{{ day.date.getDate() }}</span>
              <div *ngFor="let request of day.requests | slice:0:2" class="mt-1 truncate rounded px-1 py-0.5 text-[10px]"
                [ngClass]="calendarStatusClass(request.status)" [title]="request.employeeName + ' · ' + request.leaveTypeName">
                {{ canManage ? request.employeeName : request.leaveTypeName }}
              </div>
              <p *ngIf="day.requests.length > 2" class="mt-1 text-[10px] text-slate-500">+{{ day.requests.length - 2 }} more</p>
            </div>
          </div>
        </section>

        <section class="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
            <div>
              <h2 class="font-semibold text-slate-900">Leave requests</h2>
              <p class="text-xs text-slate-500">{{ filteredRequests.length }} request(s)</p>
            </div>
            <select [(ngModel)]="statusFilter" name="statusFilter"
              class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
          <p *ngIf="isLoading" class="p-5 text-sm text-slate-500">Loading leave requests...</p>
          <p *ngIf="!isLoading && !filteredRequests.length" class="p-5 text-sm text-slate-500">No leave requests found.</p>
          <div *ngIf="!isLoading && filteredRequests.length" class="overflow-x-auto">
            <table class="w-full min-w-[1000px] border-collapse text-left text-sm">
              <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th *ngIf="canManage" class="px-4 py-3">Employee</th>
                  <th class="px-4 py-3">Leave type</th>
                  <th class="px-4 py-3">Dates</th>
                  <th class="px-4 py-3">Days</th>
                  <th class="px-4 py-3">Reason / review note</th>
                  <th class="px-4 py-3">Status</th>
                  <th class="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                <tr *ngFor="let request of filteredRequests" class="align-top hover:bg-slate-50">
                  <td *ngIf="canManage" class="px-4 py-3">
                    <div class="font-medium text-slate-800">{{ request.employeeName }}</div>
                    <div class="text-xs text-slate-500">{{ request.employeeEmail }}</div>
                  </td>
                  <td class="px-4 py-3">{{ request.leaveTypeName }}</td>
                  <td class="whitespace-nowrap px-4 py-3">
                    {{ request.startDate | date:'dd/MM/yyyy' }} – {{ request.endDate | date:'dd/MM/yyyy' }}
                  </td>
                  <td class="px-4 py-3">{{ request.requestedDays }}</td>
                  <td class="max-w-xs px-4 py-3">
                    <p class="text-slate-700">{{ request.reason || '—' }}</p>
                    <p *ngIf="request.reviewComment" class="mt-1 text-xs text-slate-500">Review: {{ request.reviewComment }}</p>
                    <input *ngIf="canManage && request.status === 'pending'" [(ngModel)]="reviewNotes[request.recordId]"
                      [name]="'review-' + request.recordId" maxlength="1000" placeholder="Review note (required to reject)"
                      class="mt-1 w-full rounded border border-slate-300 px-2 py-1 text-xs">
                  </td>
                  <td class="px-4 py-3">
                    <span class="rounded-full px-2 py-1 text-xs font-semibold" [ngClass]="statusClass(request.status)">
                      {{ request.status }}
                    </span>
                  </td>
                  <td class="whitespace-nowrap px-4 py-3 text-right">
                    <ng-container *ngIf="canManage && request.status === 'pending'">
                      <button type="button" (click)="reviewRequest(request, 'approved')" [disabled]="isSaving"
                        class="mr-2 rounded px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50">Approve</button>
                      <button type="button" (click)="reviewRequest(request, 'rejected')" [disabled]="isSaving"
                        class="rounded px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50">Reject</button>
                    </ng-container>
                    <button *ngIf="request.status === 'pending'" type="button" (click)="cancelRequest(request)" [disabled]="isSaving"
                      class="rounded px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100">Cancel</button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </section>

      <section *ngIf="activeTab === 'balances'" class="space-y-4">
        <div class="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div>
            <h2 class="font-semibold text-slate-900">{{ canManage ? 'Annual leave balances' : 'My leave balances' }}</h2>
            <p class="text-xs text-slate-500">Approved calendar days reduce the available balance; pending days do not.</p>
          </div>
          <label class="text-sm text-slate-700">Calendar year
            <input [(ngModel)]="selectedYear" (ngModelChange)="onYearChanged()" type="number" min="1900" max="9998"
              class="ml-2 w-28 rounded-lg border border-slate-300 px-3 py-2">
          </label>
        </div>
        <form *ngIf="canManage" (ngSubmit)="saveBalance()" class="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
          <h3 class="font-semibold text-slate-900 sm:col-span-2 lg:col-span-5">Set employee balance</h3>
          <label class="text-sm text-slate-700">Employee
            <select [(ngModel)]="balanceForm.employeeEmail" name="balanceEmployee" required
              class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
              <option value="" disabled>Select employee</option>
              <option *ngFor="let employee of employees" [value]="employee.email">{{ employee.firstName }} {{ employee.lastName }} · {{ employee.email }}</option>
            </select>
          </label>
          <label class="text-sm text-slate-700">Leave type
            <select [(ngModel)]="balanceForm.leaveTypeId" name="balanceType" required
              class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
              <option value="" disabled>Select leave type</option>
              <option *ngFor="let type of activeLeaveTypes" [value]="type.recordId">{{ type.name }}</option>
            </select>
          </label>
          <label class="text-sm text-slate-700">Year
            <input [(ngModel)]="balanceForm.year" name="balanceYear" type="number" min="1900" max="9998" required
              class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
          </label>
          <label class="text-sm text-slate-700">Granted days
            <input [(ngModel)]="balanceForm.grantedDays" name="grantedDays" type="number" min="0" max="3660" required
              class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
          </label>
          <div class="flex items-end">
            <button type="submit" [disabled]="isSaving"
              class="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">Save balance</button>
          </div>
        </form>
        <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table class="w-full min-w-[700px] text-left text-sm">
            <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th *ngIf="canManage" class="px-4 py-3">Employee</th><th class="px-4 py-3">Leave type</th>
                <th class="px-4 py-3">Year</th><th class="px-4 py-3">Granted</th><th class="px-4 py-3">Used</th><th class="px-4 py-3">Available</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr *ngFor="let balance of balances">
                <td *ngIf="canManage" class="px-4 py-3">{{ balance.employeeName }} <span class="text-xs text-slate-500">({{ balance.employeeEmail }})</span></td>
                <td class="px-4 py-3">{{ balance.leaveTypeName }}</td><td class="px-4 py-3">{{ balance.year }}</td>
                <td class="px-4 py-3">{{ balance.grantedDays }}</td><td class="px-4 py-3">{{ balance.usedDays }}</td>
                <td class="px-4 py-3 font-semibold" [class.text-rose-700]="balance.availableDays < 0">{{ balance.availableDays }}</td>
              </tr>
              <tr *ngIf="!balances.length"><td colspan="6" class="px-4 py-5 text-center text-slate-500">No balances configured for {{ selectedYear }}.</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section *ngIf="activeTab === 'types' && canManage" class="space-y-4">
        <form (ngSubmit)="saveLeaveType()" class="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <label class="min-w-64 flex-1 text-sm text-slate-700">Leave type name
            <input [(ngModel)]="newLeaveTypeName" name="leaveTypeName" required maxlength="100"
              class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2">
          </label>
          <button type="submit" [disabled]="isSaving || !newLeaveTypeName.trim()"
            class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">Add leave type</button>
        </form>
        <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table class="w-full text-left text-sm">
            <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr><th class="px-4 py-3">Name</th><th class="px-4 py-3">Status</th><th class="px-4 py-3 text-right">Actions</th></tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr *ngFor="let type of leaveTypes">
                <td class="px-4 py-3"><input [(ngModel)]="type.name" [name]="'type-' + type.recordId" maxlength="100"
                  class="w-full max-w-sm rounded border border-slate-300 px-2 py-1"></td>
                <td class="px-4 py-3">{{ type.isActive ? 'Active' : 'Inactive' }}</td>
                <td class="px-4 py-3 text-right">
                  <button type="button" (click)="updateLeaveType(type)" [disabled]="isSaving"
                    class="rounded px-3 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-50">Save</button>
                  <button type="button" (click)="toggleLeaveType(type)" [disabled]="isSaving"
                    class="ml-2 rounded px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100">{{ type.isActive ? 'Deactivate' : 'Activate' }}</button>
                  <button type="button" (click)="requestDeleteLeaveType(type)" [disabled]="isSaving"
                    [attr.aria-label]="'Delete ' + type.name" [title]="'Delete ' + type.name"
                    class="ml-2 inline-flex items-center rounded p-1 text-rose-700 hover:bg-rose-50">
                    <mat-icon aria-hidden="true" class="!h-4 !w-4 !text-base">delete</mat-icon>
                  </button>
                </td>
              </tr>
              <tr *ngIf="!leaveTypes.length"><td colspan="3" class="px-4 py-5 text-center text-slate-500">No leave types configured yet.</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section *ngIf="activeTab === 'report' && canManage" class="space-y-4">
        <form (ngSubmit)="loadReport()" class="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <label class="text-sm text-slate-700">From
            <input [(ngModel)]="reportFromDate" name="reportFrom" type="date" required class="mt-1 block rounded-lg border border-slate-300 px-3 py-2">
            <!-- <span *ngIf="reportFromDate" class="mt-1 block text-xs text-slate-500">{{ reportFromDate | date:'dd/MM/yyyy':'UTC' }}</span> -->
          </label>
          <label class="text-sm text-slate-700">To
            <input [(ngModel)]="reportToDate" name="reportTo" type="date" required class="mt-1 block rounded-lg border border-slate-300 px-3 py-2">
            <!-- <span *ngIf="reportToDate" class="mt-1 block text-xs text-slate-500">{{ reportToDate | date:'dd/MM/yyyy':'UTC' }}</span> -->
          </label>
          <button type="submit" [disabled]="isLoading" class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">Generate report</button>
          <button type="button" (click)="exportReport()" [disabled]="!reportRows.length"
            class="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Export CSV</button>
        </form>
        <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table class="w-full min-w-[700px] text-left text-sm">
            <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr><th class="px-4 py-3">Employee</th><th class="px-4 py-3">Leave type</th><th class="px-4 py-3">Status</th><th class="px-4 py-3">Requests</th><th class="px-4 py-3">Days in range</th></tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr *ngFor="let row of reportRows">
                <td class="px-4 py-3">{{ row.employeeName }} <span class="text-xs text-slate-500">({{ row.employeeEmail }})</span></td>
                <td class="px-4 py-3">{{ row.leaveTypeName }}</td><td class="px-4 py-3">{{ row.status }}</td>
                <td class="px-4 py-3">{{ row.requestCount }}</td><td class="px-4 py-3">{{ row.totalDays }}</td>
              </tr>
              <tr *ngIf="!reportRows.length"><td colspan="5" class="px-4 py-5 text-center text-slate-500">No report data for this date range.</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section *ngIf="activeTab === 'employee-balances' && canManage" class="space-y-4">
        <div class="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div>
            <h2 class="font-semibold text-slate-900">Employee leave balances by category</h2>
            <p class="text-xs text-slate-500">Each cell shows available days, with used and granted days for the selected year.</p>
          </div>
          <label class="text-sm text-slate-700">Calendar year
            <input [(ngModel)]="selectedYear" (ngModelChange)="onYearChanged()" type="number" min="1900" max="9998"
              class="ml-2 w-28 rounded-lg border border-slate-300 px-3 py-2">
          </label>
        </div>
        <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
          <table class="w-full min-w-[800px] border-collapse text-left text-sm">
            <thead class="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" class="sticky left-0 bg-slate-50 px-4 py-3">Employee</th>
                <th *ngFor="let type of leaveTypes" scope="col" class="min-w-40 px-4 py-3">{{ type.name }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              <tr *ngFor="let employee of employees" class="hover:bg-slate-50">
                <th scope="row" class="sticky left-0 bg-white px-4 py-3 text-left">
                  <div class="font-medium text-slate-800">{{ employee.firstName }} {{ employee.lastName }}</div>
                  <div class="text-xs font-normal text-slate-500">{{ employee.email }}</div>
                </th>
                <td *ngFor="let type of leaveTypes" class="px-4 py-3">
                  <ng-container *ngIf="getEmployeeBalance(employee.email, type.recordId); let balance">
                    <div class="font-semibold text-indigo-700">{{ balance.availableDays }} available</div>
                    <div class="mt-1 text-xs text-slate-500">{{ balance.usedDays }} used / {{ balance.grantedDays }} granted</div>
                  </ng-container>
                  <span *ngIf="!getEmployeeBalance(employee.email, type.recordId)" class="text-xs text-slate-400">Not configured</span>
                </td>
              </tr>
              <tr *ngIf="!employees.length || !leaveTypes.length">
                <td [attr.colspan]="leaveTypes.length + 1" class="px-4 py-5 text-center text-slate-500">
                  {{ !employees.length ? 'No active employees found.' : 'No leave types configured.' }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </main>
  `
})
export class LeaveManagementComponent implements OnInit, OnDestroy {
  private readonly baseUrl: string;
  private readonly routeSubscription: Subscription;

  employees: LeaveEmployee[] = [];
  leaveTypes: LeaveType[] = [];
  balances: LeaveBalance[] = [];
  requests: LeaveRequest[] = [];
  reportRows: LeaveReportRow[] = [];
  canManage = false;
  isLoading = false;
  isSaving = false;
  errorMessage = '';
  activeTab: ManagementTab = 'requests';
  statusFilter = '';
  newLeaveTypeName = '';
  selectedYear = new Date().getFullYear();
  reportFromDate = '';
  reportToDate = '';
  calendarMonth = `${this.selectedYear}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
  reviewNotes: Record<string, string> = {};
  deleteLeaveTypeTarget: LeaveType | null = null;
  newRequest = { leaveTypeId: '', startDate: '', endDate: '', reason: '' };
  balanceForm = { employeeEmail: '', leaveTypeId: '', year: this.selectedYear, grantedDays: 0 };
  readonly dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  constructor(
    private readonly http: HttpClient,
    route: ActivatedRoute,
    private readonly authService: AuthService,
    envService: EnvService,
    pageTitleService: PageTitleService,
    private readonly toastr: ToastrNotificationService,
    private readonly cdr: ChangeDetectorRef
  ) {
    this.baseUrl = `${envService.siteUrl}/api/LeaveManagement`;
    pageTitleService.setTitle('Leave Management');
    this.routeSubscription = route.queryParamMap.subscribe(params => {
      if (params.has('apply')) {
        this.activeTab = 'requests';
        this.cdr.markForCheck();
      }
    });
    const defaultDates = this.getDefaultRequestDates();
    this.newRequest.startDate = defaultDates.startDate;
    this.newRequest.endDate = defaultDates.endDate;
    this.reportFromDate = this.toIsoDate(new Date(this.selectedYear, 0, 1));
    this.reportToDate = this.toIsoDate(new Date(this.selectedYear, 11, 31));
  }

  ngOnInit(): void {
    void this.loadAll();
  }

  ngOnDestroy(): void {
    this.routeSubscription.unsubscribe();
  }

  get activeLeaveTypes(): LeaveType[] {
    return this.leaveTypes.filter(type => type.isActive);
  }

  get filteredRequests(): LeaveRequest[] {
    return this.statusFilter
      ? this.requests.filter(request => request.status === this.statusFilter)
      : this.requests;
  }

  get pendingCount(): number {
    return this.requests.filter(request => request.status === 'pending').length;
  }

  get myAvailableDays(): number {
    return this.balances.reduce((total, balance) => total + balance.availableDays, 0);
  }

  get myUsedDays(): number {
    return this.balances.reduce((total, balance) => total + balance.usedDays, 0);
  }

  getEmployeeBalance(employeeEmail: string, leaveTypeId: string): LeaveBalance | undefined {
    return this.balances.find(balance =>
      balance.employeeEmail.toLowerCase() === employeeEmail.toLowerCase()
      && balance.leaveTypeId === leaveTypeId);
  }

  get calendarLabel(): string {
    const [year, month] = this.calendarMonth.split('-').map(Number);
    return new Date(year, month - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  }

  get calendarDays(): CalendarDay[] {
    const [year, month] = this.calendarMonth.split('-').map(Number);
    const first = new Date(year, month - 1, 1);
    const start = new Date(year, month - 1, 1 - first.getDay());
    const days: CalendarDay[] = [];
    for (let offset = 0; offset < 42; offset++) {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset);
      const isoDate = this.toIsoDate(date);
      days.push({
        date,
        isoDate,
        isCurrentMonth: date.getMonth() === month - 1,
        requests: this.requests.filter(request =>
          request.status !== 'cancelled' && request.startDate <= isoDate && request.endDate >= isoDate)
      });
    }
    return days;
  }

  async loadAll(): Promise<void> {
    this.isLoading = true;
    this.errorMessage = '';
    try {
      const results = await Promise.allSettled([
        this.get<{ canManage: boolean; employees: LeaveEmployee[] }>('/employees'),
        this.get<LeaveType[]>('/types'),
        this.get<LeaveRequest[]>('/requests')
      ]);
      const [directoryResult, typesResult, requestsResult] = results;
      if (directoryResult.status === 'fulfilled') {
        this.canManage = !!directoryResult.value?.canManage;
        this.employees = directoryResult.value?.employees ?? [];
      }
      if (typesResult.status === 'fulfilled') this.leaveTypes = typesResult.value ?? [];
      if (requestsResult.status === 'fulfilled') this.requests = requestsResult.value ?? [];
      if (!this.canManage && this.activeTab !== 'requests' && this.activeTab !== 'balances') {
        this.activeTab = 'requests';
      }
      await this.loadBalances();
      const failedRequest = results.find(result => result.status === 'rejected');
      if (failedRequest?.status === 'rejected') throw failedRequest.reason;
    } catch (error) {
      this.handleError(error, 'Could not load leave management data.');
    } finally {
      this.isLoading = false;
      this.cdr.detectChanges();
    }
  }

  async loadBalances(): Promise<void> {
    const year = Number(this.selectedYear);
    if (!Number.isInteger(year) || year < 1900 || year > 9998) return;
    try {
      this.balances = await this.get<LeaveBalance[]>(`/balances?year=${encodeURIComponent(String(year))}`) ?? [];
    } catch (error) {
      this.handleError(error, 'Could not load leave balances.');
    } finally {
      this.cdr.detectChanges();
    }
  }

  async submitRequest(): Promise<void> {
    if (!this.newRequest.leaveTypeId || !this.newRequest.startDate || !this.newRequest.endDate) {
      this.toastr.showError('Choose a leave type and both dates.');
      return;
    }
    if (this.newRequest.endDate < this.newRequest.startDate) {
      this.toastr.showError('The end date must be on or after the start date.');
      return;
    }
    this.isSaving = true;
    try {
      await this.post('/requests', {
        leaveTypeId: this.newRequest.leaveTypeId,
        startDate: this.newRequest.startDate,
        endDate: this.newRequest.endDate,
        reason: this.newRequest.reason.trim() || null
      });
      this.newRequest = { leaveTypeId: '', ...this.getDefaultRequestDates(), reason: '' };
      this.toastr.showSuccess('Leave request submitted.');
      await this.loadAll();
    } catch (error) {
      this.handleError(error, 'Could not submit leave request.');
    } finally {
      this.isSaving = false;
    }
  }

  async reviewRequest(request: LeaveRequest, status: 'approved' | 'rejected'): Promise<void> {
    const comment = this.reviewNotes[request.recordId]?.trim() ?? '';
    if (status === 'rejected' && !comment) {
      this.toastr.showError('Enter a review note before rejecting the request.');
      return;
    }
    this.isSaving = true;
    try {
      await this.post(`/requests/${encodeURIComponent(request.recordId)}/review`, { status, comment: comment || null });
      delete this.reviewNotes[request.recordId];
      this.toastr.showSuccess(`Leave request ${status}.`);
      await this.loadAll();
    } catch (error) {
      this.handleError(error, `Could not ${status} leave request.`);
    } finally {
      this.isSaving = false;
    }
  }

  async cancelRequest(request: LeaveRequest): Promise<void> {
    this.isSaving = true;
    try {
      await this.post(`/requests/${encodeURIComponent(request.recordId)}/cancel`, {});
      this.toastr.showSuccess('Pending leave request cancelled.');
      await this.loadAll();
    } catch (error) {
      this.handleError(error, 'Could not cancel leave request.');
    } finally {
      this.isSaving = false;
    }
  }

  async saveLeaveType(): Promise<void> {
    const name = this.newLeaveTypeName.trim();
    if (!name) return;
    this.isSaving = true;
    try {
      const createdType = await this.postData<LeaveType>('/types', { name, isActive: true });
      if (!createdType) throw new Error('The server did not return the created leave type.');
      this.leaveTypes = [...this.leaveTypes, createdType]
        .sort((left, right) => left.name.localeCompare(right.name));
      this.newLeaveTypeName = '';
      this.toastr.showSuccess('Leave type added.');
      await this.loadAll();
    } catch (error) {
      this.handleError(error, 'Could not add leave type.');
    } finally {
      this.isSaving = false;
      this.cdr.detectChanges();
    }
  }

  async updateLeaveType(type: LeaveType): Promise<void> {
    if (!type.name.trim()) {
      this.toastr.showError('Leave type name is required.');
      return;
    }
    await this.persistLeaveType({ ...type });
  }

  async toggleLeaveType(type: LeaveType): Promise<void> {
    await this.persistLeaveType({ ...type, isActive: !type.isActive });
  }

  requestDeleteLeaveType(type: LeaveType): void {
    this.errorMessage = '';
    this.deleteLeaveTypeTarget = type;
  }

  cancelDeleteLeaveType(): void {
    if (!this.isSaving) {
      this.deleteLeaveTypeTarget = null;
      this.errorMessage = '';
    }
  }

  async deleteLeaveType(): Promise<void> {
    const leaveType = this.deleteLeaveTypeTarget;
    if (!leaveType) return;
    this.isSaving = true;
    this.errorMessage = '';
    try {
      await firstValueFrom(this.http.delete(
        `${this.baseUrl}/types/${encodeURIComponent(leaveType.recordId)}`,
        { headers: this.authService.getJwtToken() }
      ));
      this.deleteLeaveTypeTarget = null;
      this.toastr.showSuccess('Leave type deleted.');
      await this.loadAll();
    } catch (error) {
      this.handleError(error, 'Could not delete leave type.');
    } finally {
      this.isSaving = false;
      this.cdr.detectChanges();
    }
  }

  async saveBalance(): Promise<void> {
    if (!this.balanceForm.employeeEmail || !this.balanceForm.leaveTypeId
      || !Number.isInteger(Number(this.balanceForm.grantedDays)) || this.balanceForm.grantedDays < 0) {
      this.toastr.showError('Select an employee and leave type, then enter a valid granted-day amount.');
      return;
    }
    this.isSaving = true;
    try {
      await this.put('/balances', {
        ...this.balanceForm,
        year: Number(this.balanceForm.year),
        grantedDays: Number(this.balanceForm.grantedDays)
      });
      this.toastr.showSuccess('Leave balance saved.');
      await this.loadBalances();
    } catch (error) {
      this.handleError(error, 'Could not save leave balance.');
    } finally {
      this.isSaving = false;
    }
  }

  async loadReport(): Promise<void> {
    if (!this.reportFromDate || !this.reportToDate || this.reportToDate < this.reportFromDate) {
      this.toastr.showError('Choose a valid report date range.');
      return;
    }
    this.isLoading = true;
    try {
      const query = `?fromDate=${encodeURIComponent(this.reportFromDate)}&toDate=${encodeURIComponent(this.reportToDate)}`;
      this.reportRows = await this.get<LeaveReportRow[]>(`/report${query}`) ?? [];
    } catch (error) {
      this.handleError(error, 'Could not generate leave report.');
    } finally {
      this.isLoading = false;
    }
  }

  exportReport(): void {
    const rows = [
      ['Employee', 'Email', 'Leave type', 'Status', 'Requests', 'Days in range'],
      ...this.reportRows.map(row => [
        row.employeeName, row.employeeEmail, row.leaveTypeName, row.status,
        String(row.requestCount), String(row.totalDays)
      ])
    ];
    const csv = rows.map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `leave-report-${this.reportFromDate}-to-${this.reportToDate}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  changeMonth(offset: number): void {
    const [year, month] = this.calendarMonth.split('-').map(Number);
    const date = new Date(year, month - 1 + offset, 1);
    this.calendarMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  }

  onYearChanged(): void {
    this.balanceForm.year = Number(this.selectedYear);
    void this.loadBalances();
  }

  statusClass(status: string): string {
    switch (status) {
      case 'approved': return 'bg-emerald-100 text-emerald-800';
      case 'rejected': return 'bg-rose-100 text-rose-800';
      case 'cancelled': return 'bg-slate-100 text-slate-600';
      default: return 'bg-amber-100 text-amber-800';
    }
  }

  calendarStatusClass(status: string): string {
    switch (status) {
      case 'approved': return 'bg-emerald-100 text-emerald-800';
      case 'rejected': return 'bg-rose-100 text-rose-800';
      default: return 'bg-amber-100 text-amber-800';
    }
  }

  private async persistLeaveType(type: LeaveType): Promise<void> {
    this.isSaving = true;
    try {
      const savedType = await this.putData<LeaveType>(`/types/${encodeURIComponent(type.recordId)}`, {
        name: type.name.trim(),
        isActive: type.isActive
      });
      if (!savedType) throw new Error('The server did not return the updated leave type.');
      this.leaveTypes = this.leaveTypes.map(item =>
        item.recordId === savedType.recordId ? savedType : item);
      this.toastr.showSuccess('Leave type saved.');
      await this.loadAll();
    } catch (error) {
      this.handleError(error, 'Could not save leave type.');
      await this.loadAll();
    } finally {
      this.isSaving = false;
      this.cdr.detectChanges();
    }
  }

  private toIsoDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private getDefaultRequestDates(): { startDate: string; endDate: string } {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    const lastDayOfNextMonth = new Date(year, month + 2, 0).getDate();
    const endDate = new Date(year, month + 1, Math.min(today.getDate(), lastDayOfNextMonth));
    return {
      startDate: this.toIsoDate(today),
      endDate: this.toIsoDate(endDate)
    };
  }

  private async get<T>(path: string): Promise<T> {
    const response = await firstValueFrom(this.http.get<{ apiData: T }>(
      `${this.baseUrl}${path}`, { headers: this.authService.getJwtToken() }
    ));
    return response.apiData;
  }

  private async post(path: string, body: unknown): Promise<void> {
    await firstValueFrom(this.http.post<unknown>(
      `${this.baseUrl}${path}`, body, { headers: this.authService.getJwtToken() }
    ));
  }

  private async postData<T>(path: string, body: unknown): Promise<T | undefined> {
    const response = await firstValueFrom(this.http.post<{ apiData?: T }>(
      `${this.baseUrl}${path}`, body, { headers: this.authService.getJwtToken() }
    ));
    return response?.apiData;
  }

  private async put(path: string, body: unknown): Promise<void> {
    await firstValueFrom(this.http.put<unknown>(
      `${this.baseUrl}${path}`, body, { headers: this.authService.getJwtToken() }
    ));
  }

  private async putData<T>(path: string, body: unknown): Promise<T | undefined> {
    const response = await firstValueFrom(this.http.put<{ apiData?: T }>(
      `${this.baseUrl}${path}`, body, { headers: this.authService.getJwtToken() }
    ));
    return response?.apiData;
  }

  private handleError(error: unknown, fallback: string): void {
    const response = error as { error?: { detail?: string; title?: string } };
    const message = response?.error?.detail || response?.error?.title || fallback;
    this.errorMessage = message;
    this.toastr.showError(message);
  }
}
