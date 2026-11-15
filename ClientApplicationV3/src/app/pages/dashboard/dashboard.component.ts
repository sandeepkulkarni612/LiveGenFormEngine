import { Component, OnInit, OnDestroy, AfterViewInit, ChangeDetectorRef, ElementRef, ViewChild, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router, RouterModule } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { FormCSSService } from '../../services/FormCSS.service';
import { MobileUsersService } from '../../services/MobileUsers.service';
import { PageTitleService } from '../../services/PageTitle.service';
import { AuthService } from '../../services/AuthService';
import { EnvService } from '../../services/EnvService';
import { MatIconModule } from '@angular/material/icon';
import { RoleService } from '../../services/Role.service';
import { normalizeRoleFormCode } from '../settings/role-management/role-management.models';


@Component({
    selector: 'app-dashboard',
    standalone: true,
    imports: [CommonModule, RouterModule, MatIconModule],
    template: `
  <ng-container *ngIf="!isCheckingRoleAccess; else roleAccessLoading">
  <div *ngIf="hasAssignedForms; else noAssignedForms" class="min-h-screen bg-gray-100 p-2">

    <!-- ================= HERO ================= -->

    <!-- Hero Banner -->
<div class="relative overflow-hidden rounded-3xl bg-white border border-slate-200 shadow-sm mb-2">

    <!-- Background -->
    <div class="absolute inset-0 bg-linear-to-r from-indigo-50 via-white to-violet-50"></div>

    <!-- Decorative Blur -->
    <div class="absolute -top-24 right-0 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl"></div>
    <div class="absolute -bottom-24 left-0 w-80 h-80 bg-cyan-400/10 rounded-full blur-3xl"></div>

    <!-- Wave -->
    <svg class="absolute right-0 top-0 h-full w-2/5 opacity-80"
         viewBox="0 0 600 300"
         fill="none"
         xmlns="http://www.w3.org/2000/svg">

        <path
            d="M20 250C120 180 180 150 280 180C360 205 420 110 600 120"
            stroke="#6366F1"
            stroke-width="2" />

        <path
            d="M0 210C140 120 250 150 340 170C420 190 500 70 620 90"
            stroke="#8B5CF6"
            stroke-width="2"
            opacity=".5" />

        <path
            d="M10 280C170 220 260 240 360 200C470 160 520 210 620 170"
            stroke="#60A5FA"
            stroke-width="2"
            opacity=".4" />
    </svg>

    <div class="relative z-10 flex flex-col lg:flex-row justify-between items-center px-10 py-10">

        <!-- Left -->
        <div class="max-w-2xl">

            <!-- <div
                class="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-100 text-indigo-700 text-sm font-semibold">

                <svg xmlns="http://www.w3.org/2000/svg"
                     class="h-4 w-4"
                     fill="currentColor"
                     viewBox="0 0 20 20">
                    <path
                        d="M4 3a2 2 0 100 4 2 2 0 000-4zm6 0a2 2 0 100 4 2 2 0 000-4zm6 0a2 2 0 100 4 2 2 0 000-4zM4 9a2 2 0 100 4 2 2 0 000-4zm6 0a2 2 0 100 4 2 2 0 000-4zm6 0a2 2 0 100 4 2 2 0 000-4z"/>
                </svg>

                LIVEGEN DASHBOARD

            </div> -->

            <h1 class="mt-5 text-4xl font-bold text-slate-900 leading-tight">

                Welcome Back,
                <span
                    class="bg-linear-to-r from-indigo-600 via-violet-600 to-blue-600 bg-clip-text text-transparent">
                    LiveGen Dashboard
                </span>

                <mat-icon class="align-middle text-amber-500" style="font-size:32px;width:32px;height:32px;line-height:32px;">emoji_people</mat-icon>

            </h1>

            <p class="mt-5 text-lg text-slate-500 leading-relaxed">

                Build forms, automate workflows, monitor business
                activities, and collaborate with your team from one
                intelligent platform.

            </p>

            <div class="flex gap-4 mt-8">

                <button
                    type="button"
                    (click)="goToSampleForms()"
                    class="px-7 py-3 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-semibold shadow-lg transition">

                    Sample Forms

                </button>

                <button
                    type="button"
                    (click)="goToSelectedForm('AI-FORM-BUILDER-001')"
                    class="px-7 py-3 rounded-xl bg-amber-600 hover:bg-green-700 text-white font-semibold shadow-lg transition">

                    + AI Form Builder

                </button>

                <button
                    type="button"
                    (click)="goToSelectedForm('CREATE-FORM-001')"
                    class="px-7 py-3 rounded-xl bg-indigo-600 hover:bg-green-700 text-white font-semibold shadow-lg transition">

                    + Create Form

                </button>

                <!-- <button
                    type="button"
                    (click)="goToFormSettings()"
                    class="px-7 py-3 rounded-xl border border-slate-300 hover:bg-slate-100 font-medium">

                    View Reports

                </button> -->

            </div>

        </div>

        <!-- Right Illustration -->

        <div class="hidden xl:flex items-center gap-5">

            <div
                class="bg-white rounded-2xl shadow-xl p-5 border w-24 h-24 flex items-center justify-center">

                <mat-icon class="text-indigo-500" style="font-size:34px;width:34px;height:34px;line-height:34px;">bar_chart</mat-icon>

            </div>

            <div
                class="bg-white rounded-2xl shadow-xl p-6 border">

                <div class="flex gap-2 items-end h-20">

                    <div class="w-3 bg-indigo-300 rounded h-8"></div>
                    <div class="w-3 bg-indigo-400 rounded h-14"></div>
                    <div class="w-3 bg-indigo-500 rounded h-10"></div>
                    <div class="w-3 bg-indigo-600 rounded h-16"></div>
                    <div class="w-3 bg-violet-500 rounded h-12"></div>

                </div>

                <p class="text-xs mt-3 text-slate-500 text-center">
                    Analytics
                </p>

            </div>

        </div>

    </div>

</div>



    <!-- ================= STATS ================= -->

    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2 mb-2">
        <!-- Card -->
        <div class="bg-white rounded-2xl shadow hover:shadow-xl transition-all duration-300 p-6">
            <div class="flex justify-between items-center">
                <div>
                    <p class="text-gray-500">Portal Users</p>

                    <h2 class="text-4xl font-bold mt-3">
                        {{totalPortalUsers}}
                    </h2>

                    <p class="text-green-600 mt-3 text-sm">
                         8% Increase
                    </p>

                </div>
                <div
                    class="w-16 h-16 rounded-xl bg-blue-100 flex items-center justify-center text-3xl">
                    <mat-icon class="text-blue-600" style="font-size:30px;width:30px;height:30px;line-height:30px;">public</mat-icon>
                </div>
            </div>
        </div>



        <div class="bg-white rounded-2xl shadow hover:shadow-xl transition-all duration-300 p-6">
            <div class="flex justify-between items-center">
                <div>
                    <p class="text-gray-500">Mobile Users</p>

                    <h2 class="text-4xl font-bold mt-3">
                        {{totalMobileUsers}}
                    </h2>

                    <p class="text-green-600 mt-3 text-sm">
                         6%
                    </p>

                </div>
                <div
                    class="w-16 h-16 rounded-xl bg-green-100 flex items-center justify-center text-3xl">
                    <mat-icon class="text-green-600" style="font-size:30px;width:30px;height:30px;line-height:30px;">phone_android</mat-icon>
                </div>
            </div>
        </div>



        <div class="bg-white rounded-2xl shadow hover:shadow-xl transition-all duration-300 p-6">
            <div class="flex justify-between items-center">
                <div>
                    <p class="text-gray-500">Forms</p>
                    <h2 class="text-4xl font-bold mt-3">
                        {{totalForms}}
                    </h2>

                    <p class="text-indigo-600 mt-3 text-sm">
                        Active Forms
                    </p>

                </div>
                <div
                    class="w-16 h-16 rounded-xl bg-purple-100 flex items-center justify-center text-3xl">
                    <mat-icon class="text-purple-600" style="font-size:30px;width:30px;height:30px;line-height:30px;">description</mat-icon>
                </div>
            </div>
        </div>



        <div class="bg-white rounded-2xl shadow hover:shadow-xl transition-all duration-300 p-6">
            <div class="flex justify-between items-center">
                <div>
                    <p class="text-gray-500">
                        Responses
                    </p>

                    <h2 class="text-4xl font-bold mt-3">
                        {{ isLoadingPendingReviewCount ? '...' : (pendingReviewCount ?? '—') }}
                    </h2>

                    <p class="text-orange-600 mt-3 text-sm">
                        {{ pendingReviewCount === null && !isLoadingPendingReviewCount
                            ? 'Unable to load pending reviews'
                            : 'Pending review requests' }}
                    </p>
                </div>
                <div class="w-16 h-16 rounded-xl bg-orange-100 flex items-center justify-center text-3xl">
                    <mat-icon class="text-orange-600" style="font-size:30px;width:30px;height:30px;line-height:30px;">assignment</mat-icon>
                </div>
            </div>
        </div>



        <div class="bg-white rounded-2xl shadow hover:shadow-xl transition-all duration-300 p-6">
            <div class="flex justify-between items-center">
                <div>
                    <p class="text-gray-500">
                        Completion
                    </p>

                    <h2 class="text-4xl font-bold mt-3">
                        92%
                    </h2>

                    <p class="text-green-600 mt-3 text-sm">
                        Excellent
                    </p>
                </div>
                <div  class="w-16 h-16 rounded-xl bg-emerald-100 flex items-center justify-center text-3xl">
                    <mat-icon class="text-emerald-600" style="font-size:30px;width:30px;height:30px;line-height:30px;">check_circle</mat-icon>
                </div>
            </div>
        </div>
    </div>



    <!-- ================= CONTENT ================= -->

    <div class="grid grid-cols-1 gap-8">
        <!-- Analytics -->
        <div class="bg-white rounded-2xl shadow p-6">
            <div class="flex flex-wrap items-center justify-between gap-3 mb-6">
                <h2 class="text-xl font-bold">
                    Form Analytics
                </h2>

                <div class="flex flex-wrap items-center gap-2">
                    <select class="border rounded-lg px-3 py-2 text-sm" [value]="selectedCurrencyRange" (change)="onCurrencyRangeChange($event)">
                        <option value="7d">Last 7 Days</option>
                        <option value="15d">Last 15 Days</option>
                        <option value="30d">Last 30 Days</option>
                        <option value="90d">Last 90 Days</option>
                        <option value="180d">Last 180 Days</option>
                        <option value="365d">Last 365 Days</option>
                    </select>

                    <select class="border rounded-lg px-3 py-2 text-sm min-w-52" [value]="selectedCurrencyFormCode" (change)="onCurrencyFormChange($event)">
                        <option value="ALL">All Currency Forms</option>
                        <option *ngFor="let f of currencyFormsForFilter" [value]="f.formCode">{{ f.formName }}</option>
                    </select>

                    <select class="border rounded-lg px-3 py-2 text-sm" [value]="selectedCurrencyChartType" (change)="onCurrencyChartTypeChange($event)">
                        <option value="bar">Bar</option>
                        <option value="line">Line</option>
                        <option value="area">Area</option>
                        <option value="scatter">Scatter</option>
                        <option value="pie">Pie</option>
                        <option value="doughnut">Doughnut</option>
                        <option value="radar">Radar</option>
                    </select>

                    <button type="button"
                        class="h-10 w-10 inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-600 hover:bg-slate-100 hover:text-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                        [disabled]="isCurrencyChartRefreshing"
                        (click)="refreshCurrencyChart()"
                        title="Refresh chart"
                        aria-label="Refresh chart">
                        <svg class="h-5 w-5" [class.animate-spin]="isCurrencyChartRefreshing" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                                d="M20 11a8.1 8.1 0 00-15.5-2M4 4v5h5m-5 4a8.1 8.1 0 0015.5 2M20 20v-5h-5" />
                        </svg>
                    </button>
                </div>

            </div>

            <div *ngIf="currencyChartHasData" class="grid grid-cols-1 md:grid-cols-5 gap-3 mb-4">
                <div class="rounded-xl border border-indigo-200 bg-indigo-50 p-4">
                    <p class="text-xs uppercase tracking-wide text-indigo-700 font-semibold">Initial Investment</p>
                    <p class="text-2xl font-bold text-indigo-800 mt-1">{{ getCurrencySummarySymbol() }} {{ formatCurrencyValue(currencyTotalInitialInvestment) }}</p>
                </div>
                <div class="rounded-xl border border-sky-200 bg-sky-50 p-4">
                    <p class="text-xs uppercase tracking-wide text-sky-700 font-semibold">Final Total Sum</p>
                    <p class="text-2xl font-bold text-sky-800 mt-1">{{ getCurrencySummarySymbol() }} {{ formatCurrencyValue(currencyFinalTotalSum) }}</p>
                </div>
                <div class="rounded-xl border border-green-200 bg-green-50 p-4">
                    <p class="text-xs uppercase tracking-wide text-green-700 font-semibold">Total Profit</p>
                    <p class="text-2xl font-bold text-green-800 mt-1">{{ getCurrencySummarySymbol() }} {{ formatCurrencyValue(currencyTotalProfit) }}</p>
                </div>
                <div class="rounded-xl border border-red-200 bg-red-50 p-4">
                    <p class="text-xs uppercase tracking-wide text-red-700 font-semibold">Total Loss</p>
                    <p class="text-2xl font-bold text-red-800 mt-1">{{ getCurrencySummarySymbol() }} {{ formatCurrencyValue(currencyTotalLoss) }}</p>
                </div>
                <div class="rounded-xl border border-blue-200 bg-blue-50 p-4">
                    <p class="text-xs uppercase tracking-wide text-blue-700 font-semibold">Net P/L</p>
                    <p class="text-2xl font-bold mt-1" [ngClass]="currencyNetPL >= 0 ? 'text-blue-800' : 'text-red-700'">
                        {{ getCurrencySummarySymbol() }} {{ formatCurrencyValue(currencyNetPL) }}
                    </p>
                </div>
            </div>

            <div class="h-96 rounded-xl bg-linear-to-br from-gray-50 to-blue-50 border border-slate-200/70 p-3">
                <div #currencyChartContainer class="h-full w-full" [class.hidden]="!currencyChartHasData"></div>
                <div *ngIf="!currencyChartHasData" class="h-full flex items-center justify-center text-center">
                    <div>
                        <div class="mb-3">
                            <mat-icon class="text-indigo-400" style="font-size:48px;width:48px;height:48px;line-height:48px;">savings</mat-icon>
                        </div>
                        <p class="text-gray-600 font-medium">No currency fields found in recent forms</p>
                        <p class="text-gray-400 text-sm mt-1">Create a Currency control in form builder to populate this chart.</p>
                    </div>
                </div>
            </div>

            <div *ngIf="selectedCurrencyFormCode !== 'ALL' && selectedFormCurrencyDetails.length" class="mt-4 rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div class="px-4 py-3 bg-slate-50 border-b border-slate-200">
                    <h3 class="text-sm font-semibold text-slate-700">{{ getSelectedCurrencyFormName() }} - Currency Field Details</h3>
                    <p class="text-xs text-slate-500 mt-0.5">Field-level summary for selected form</p>
                </div>
                <div class="overflow-x-auto">
                    <table class="min-w-full text-sm">
                        <thead class="bg-slate-100 text-slate-600">
                            <tr>
                                <th class="text-left px-4 py-2 font-semibold">Currency Field Name</th>
                                <th class="text-right px-4 py-2 font-semibold">Initial</th>
                                <th class="text-right px-4 py-2 font-semibold">Final</th>
                                <th class="text-right px-4 py-2 font-semibold">Profit</th>
                                <th class="text-right px-4 py-2 font-semibold">Loss</th>
                                <th class="text-right px-4 py-2 font-semibold">Net</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr *ngFor="let detail of selectedFormCurrencyDetails" class="border-t border-slate-100">
                                <td class="px-4 py-2 text-slate-700">{{ detail.fieldLabel }}</td>
                                <td class="px-4 py-2 text-right text-slate-700">{{ getCurrencySummarySymbol() }} {{ formatCurrencyValue(detail.initialInvestment) }}</td>
                                <td class="px-4 py-2 text-right text-slate-700">{{ getCurrencySummarySymbol() }} {{ formatCurrencyValue(detail.finalAmount) }}</td>
                                <td class="px-4 py-2 text-right text-green-700">{{ getCurrencySummarySymbol() }} {{ formatCurrencyValue(detail.profit) }}</td>
                                <td class="px-4 py-2 text-right text-red-700">{{ getCurrencySummarySymbol() }} {{ formatCurrencyValue(detail.loss) }}</td>
                                <td class="px-4 py-2 text-right" [ngClass]="detail.net >= 0 ? 'text-blue-700' : 'text-red-700'">{{ getCurrencySummarySymbol() }} {{ formatCurrencyValue(detail.net) }}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>



    </div>



    <!-- ================= RECENT FORMS ================= -->

    <div class="bg-white rounded-2xl shadow mt-2 p-6">

        <div class="flex justify-between mb-6">

            <h2 class="text-xl font-bold">

                Recent Forms

            </h2>

            <!-- <button type="button" (click)="goToForms()" class="text-indigo-600 font-semibold">

                View All 

            </button> -->

        </div>

        <div class="overflow-x-auto">

            <table class="min-w-full">

                <thead>

                    <tr class="border-b">

                        <th class="text-left py-3">Form Name</th>

                        <th class="text-left py-3">No of Records</th>

                        <th class="text-left py-3">Current Balance</th>

                        <th class="text-left py-3">Created By</th>

                        <th class="text-left py-3">Status</th>

                    </tr>

                </thead>

                <tbody>

                    <tr *ngFor="let form of recentForms"
                        class="border-b"
                        [ngClass]="form.status === 'Active' ? 'hover:bg-gray-50 cursor-pointer' : 'cursor-not-allowed opacity-70'"
                        [attr.aria-disabled]="form.status !== 'Active'"
                        (click)="openForm(form)">

                        <td class="py-4">{{ form.formName }}</td>

                        <td>{{ form.totalRecords }}</td>

                        <td>{{ getRecentFormCurrencyTotalDisplay(form.formCode) }}</td>

                        <td>{{ form.createdBy }}</td>

                        <td>
                            <span class="px-3 py-1 rounded-full text-sm"
                                  [ngClass]="form.status === 'Active' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'">
                                {{ form.status }}
                            </span>
                        </td>

                    </tr>

                    <tr *ngIf="recentForms.length === 0">
                        <td colspan="5" class="py-6 text-center text-gray-500">No forms found.</td>
                    </tr>

                </tbody>

            </table>

        </div>

    </div>

</div>
  </ng-container>

  <ng-template #roleAccessLoading>
    <div class="min-h-[60vh] flex items-center justify-center p-6">
      <p class="text-slate-600">Checking your form access...</p>
    </div>
  </ng-template>

  <ng-template #noAssignedForms>
    <div class="min-h-[60vh] flex items-center justify-center bg-gray-100 p-6">
      <div class="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <mat-icon class="mb-4 text-amber-500" style="font-size:48px;width:48px;height:48px;line-height:48px;">admin_panel_settings</mat-icon>
        <h1 class="text-2xl font-semibold text-slate-900">No forms assigned</h1>
        <p class="mt-3 text-slate-600">
          {{ roleAccessCheckFailed
            ? 'We could not verify your form access.'
            : 'There are no forms assigned to your role yet.' }}
          Please contact your administrator for assistance.
        </p>
      </div>
    </div>
  </ng-template>
  `,
    styles: []
})
export class DashboardComponent implements OnInit, AfterViewInit, OnDestroy {
    @ViewChild('currencyChartContainer') currencyChartContainer?: ElementRef<HTMLDivElement>;

    totalForms: number = 0;
    pendingReviewCount: number | null = null;
    isLoadingPendingReviewCount = true;
    totalMobileUsers: number = 0;
    totalPortalUsers: number = 0;
    recentForms: Array<{ recordId: string; formName: string; formCode: string; tableName: string; totalRecords: number; createdBy: string; status: string }> = [];
    currencyChartHasData = false;
    selectedCurrencyRange: '7d' | '15d' | '30d' | '90d' | '180d' | '365d' = '30d';
    selectedCurrencyFormCode = 'ALL';
    selectedCurrencyChartType: 'bar' | 'line' | 'area' | 'scatter' | 'pie' | 'doughnut' | 'radar' = 'bar';
    currencyFormsForFilter: Array<{ formCode: string; formName: string }> = [];
    isCurrencyChartRefreshing = false;
    currencyTotalInitialInvestment = 0;
    currencyFinalTotalSum = 0;
    currencyTotalProfit = 0;
    currencyTotalLoss = 0;
    currencyNetPL = 0;

    private currencyChart: any = null;
    private echartsModule: any | null = null;
    private echartsModuleLoading: Promise<any> | null = null;
    private allFormsSource: any[] = [];
    private currencyChartRows: Array<{ label: string; amount: number; symbol: string; formCode: string; initialInvestment: number; profit: number; loss: number; net: number }> = [];
    private currencyRecordRowsByFormCode = new Map<string, Array<{ label: string; amount: number; symbol: string; formCode: string; initialInvestment: number; profit: number; loss: number; net: number }>>();
    private currencyTotalByFormCode = new Map<string, { symbol: string; amount: number }>();
    private filteredCurrencyChartRows: Array<{ label: string; amount: number; symbol: string; formCode: string; initialInvestment: number; profit: number; loss: number; net: number }> = [];
    selectedFormCurrencyDetails: Array<{ fieldName: string; fieldLabel: string; initialInvestment: number; finalAmount: number; profit: number; loss: number; net: number }> = [];
    private currencyFormDetailsByCode = new Map<string, Array<{ fieldName: string; fieldLabel: string; initialInvestment: number; finalAmount: number; profit: number; loss: number; net: number }>>();
    private lastChartStateKey = '';
    private chartRenderFrame: number | null = null;
    private quickActionAccessReady = false;
    private quickActionAllowedCodes = new Set<string>();
    isCheckingRoleAccess = true;
    hasAssignedForms = true;
    roleAccessCheckFailed = false;
    constructor(
        private formCSSService: FormCSSService,
        private mobileUsersService: MobileUsersService,
        private pageTitleService: PageTitleService,
        private http: HttpClient,
        private authService: AuthService,
        private envService: EnvService,
        private roleService: RoleService,
        private router: Router,
        private cdr: ChangeDetectorRef
    ) { }

    async ngOnInit(): Promise<void> {
        this.pageTitleService.setTitle('Dashboard');
        void this.loadPendingReviewRequestCount();
        await this.loadQuickActionPermissions();
        try {
            const forms = await this.formCSSService.GetAllFormList();
            this.allFormsSource = Array.isArray(forms) ? forms : [];
            this.totalForms = forms?.length ?? 0;
            this.recentForms = this.mapRecentForms(forms);
            await this.populateRecentFormRecordCounts();
            await this.buildCurrencyAnalytics(forms);
            this.cdr.detectChanges();
            this.queueCurrencyChartRender();

        } catch (err) {
            console.error('Error loading total forms count', err);
        }

        try {
            const mobileUsers: any = await this.mobileUsersService.getAllMobileUsersList();
            this.totalMobileUsers = mobileUsers?.apiData?.length ?? 0;
            this.cdr.detectChanges();
        } catch (err) {
            console.error('Error loading mobile users count', err);
        }

        try {
            const portalUsers: any = await this.mobileUsersService.getAllPortalUsersList();
            const portalRows = Array.isArray(portalUsers?.apiData)
                ? portalUsers.apiData
                : Array.isArray(portalUsers?.apiData?.apiData)
                    ? portalUsers.apiData.apiData
                    : [];
            this.totalPortalUsers = portalRows.length;
            this.cdr.detectChanges();
        } catch (err) {
            console.error('Error loading portal users count', err);
        }
    }

    private async loadPendingReviewRequestCount(): Promise<void> {
        try {
            const response = await firstValueFrom(this.http.get<any>(
                `${this.envService.siteUrl}/api/FormWorkflow/MyApprovals`,
                { headers: this.authService.getJwtToken() }
            ));
            const approvals = response?.apiData ?? response?.ApiData;
            if (!Array.isArray(approvals)) {
                throw new Error('The review request response was not a list.');
            }
            this.pendingReviewCount = approvals.length;
        } catch (error) {
            console.error('Unable to load the pending review request count:', error);
            this.pendingReviewCount = null;
        } finally {
            this.isLoadingPendingReviewCount = false;
            this.cdr.detectChanges();
        }
    }

    canShowQuickAction(formCode: string): boolean {
        if (!this.quickActionAccessReady) return true;

        const normalizedFormCode = this.normalizeCode(formCode);
        return this.quickActionAllowedCodes.has(normalizeRoleFormCode(normalizedFormCode));
    }

    private async loadQuickActionPermissions(): Promise<void> {
        const roleName = (localStorage.getItem('userRoleName') || '').trim().toLowerCase();
        const roleId = (localStorage.getItem('userRoleId') || '').trim();

        // Keep admin/unassigned behavior unchanged.
        if (!roleId || roleName === 'admin') {
            this.quickActionAccessReady = true;
            this.isCheckingRoleAccess = false;
            return;
        }

        try {
            const accessRows = await this.roleService.getFormAccess(roleId);
            const allowedCodes = (accessRows || [])
                .map((row: any) => normalizeRoleFormCode(row?.formCode))
                .filter((code: string) => !!code);
            this.quickActionAllowedCodes = new Set(allowedCodes);
            this.hasAssignedForms = allowedCodes.length > 0;
        } catch (error) {
            console.error('Failed to load quick-action permissions:', error);
            this.quickActionAllowedCodes = new Set<string>();
            this.hasAssignedForms = false;
            this.roleAccessCheckFailed = true;
        } finally {
            this.quickActionAccessReady = true;
            this.isCheckingRoleAccess = false;
            this.cdr.detectChanges();
        }
    }

    private normalizeCode(value: any): string {
        return String(value ?? '').trim().toUpperCase();
    }

    ngAfterViewInit(): void {
        this.queueCurrencyChartRender();
    }

    ngOnDestroy(): void {
        if (this.chartRenderFrame !== null) {
            cancelAnimationFrame(this.chartRenderFrame);
            this.chartRenderFrame = null;
        }
        this.currencyChart?.dispose();
        this.currencyChart = null;
    }

    @HostListener('window:resize')
    onWindowResize(): void {
        this.currencyChart?.resize();
    }

    async onCurrencyRangeChange(event: Event): Promise<void> {
        const target = event.target as HTMLSelectElement;
        this.selectedCurrencyRange = (target.value as '7d' | '15d' | '30d' | '90d' | '180d' | '365d') || '30d';
        await this.refreshCurrencyAnalytics();
    }

    async onCurrencyFormChange(event: Event): Promise<void> {
        const target = event.target as HTMLSelectElement;
        this.selectedCurrencyFormCode = target.value || 'ALL';
        this.applyCurrencyChartFilter();
        this.cdr.detectChanges();
        this.queueCurrencyChartRender();
    }

    onCurrencyChartTypeChange(event: Event): void {
        const target = event.target as HTMLSelectElement;
        this.selectedCurrencyChartType = (target.value as 'bar' | 'line' | 'area' | 'scatter' | 'pie' | 'doughnut' | 'radar') || 'bar';
        this.queueCurrencyChartRender();
    }

    async refreshCurrencyChart(): Promise<void> {
        if (this.isCurrencyChartRefreshing) return;

        this.isCurrencyChartRefreshing = true;
        this.cdr.detectChanges();
        try {
            this.lastChartStateKey = '';
            await this.refreshCurrencyAnalytics();
            this.queueCurrencyChartRender(true);
        } finally {
            this.isCurrencyChartRefreshing = false;
            this.cdr.detectChanges();
        }
    }

    goToSelectedForm(formCode: string): void {

        if(formCode === 'CREATE-FORM-001') {   
            this.router.navigate(['/dashboard/create-form']);
            return;
        }
        else if(formCode === 'AI-FORM-BUILDER-001') {
            this.router.navigate(['/dashboard/ai-form-builder']);
            return;
        }
        else if(formCode === 'PORTAL-USER-CREATION-001') {
            this.router.navigate(['/dashboard/portal-user-creation']);
            return;
        }
        else if(formCode === 'MOBILE-USER-CREATION-001') {
            this.router.navigate(['/dashboard/mobile-user-registration']);
            return;
        }
        else if(formCode === 'BULK-UPLOAD-001') {
            this.router.navigate(['/dashboard/bulk-upload']);
            return;
        }
        else if(formCode === 'CALENDAR-EVENT-001') {
            this.router.navigate(['/dashboard/calendar-event-management']);
            return;
        }
        else if(formCode === 'CLOUD-DRIVE-001') {
            this.router.navigate(['/dashboard/cloud-drive']);
            return;
        }
        else if(formCode === 'STICKY-NOTES-001') {
            this.router.navigate(['/dashboard/sticky-notes']);
            return;
        }
        else if(formCode === 'WHITEBOARD-001') {
            this.router.navigate(['/dashboard/whiteboard']);
            return;
        }


        this.router.navigate(['/dashboard/form-designer'], { queryParams: { formCode } });
    }

    goToSampleForms(): void {
        this.router.navigate(['/dashboard/sample-forms']);
    }



    // goToCreateForm(): void {
       
    // }

    // goToAiFormBuilder(): void {
       
    // }

    // goToPortalUsers(): void {
    //     this.router.navigate(['/dashboard/portal-user-creation']);
    // }

    //  goToMobileUsers(): void {
    //     this.router.navigate(['/dashboard/mobile-user-creation']);
    // }

    // goToFormSettings(): void {
    //     this.router.navigate(['/dashboard/form-setting']);
    // }

    // goToForms(): void {
    //     this.openForm({ recordId: '' });
    // }

    // goToBulkUpload(): void {
    //     this.router.navigate(['/dashboard/bulk-upload']);
    // }

    // goToGridSettings(): void {
    //     this.router.navigate(['/dashboard/grid-setting']);
    // }

    // goToAccountSettings(): void {
    //     this.router.navigate(['/dashboard/account-settings']);
    // }

    // goToCalendarEvents(): void {
    //     this.router.navigate(['/dashboard/calendar-event-management']);
    // }

    openForm(form: { recordId: string; status: string }): void {
        if (!form?.recordId || form.status !== 'Active') return;
        this.router.navigate(['/dashboard/forms', form.recordId]);
    }

    private mapRecentForms(forms: any[]): Array<{ recordId: string; formName: string; formCode: string; tableName: string; totalRecords: number; createdBy: string; status: string }> {
        if (!Array.isArray(forms)) return [];

        const sorted = [...forms].sort((a: any, b: any) => {
            const aDate = this.getSortTimestamp(a);
            const bDate = this.getSortTimestamp(b);
            if (aDate !== bDate) return bDate - aDate;

            const aId = this.getNumericId(a);
            const bId = this.getNumericId(b);
            if (aId !== bId) return bId - aId;

            const aCode = String(a?.formCode || '').toLowerCase();
            const bCode = String(b?.formCode || '').toLowerCase();
            return bCode.localeCompare(aCode);
        });

        return sorted.slice(0, 10).map((f: any) => {
            const isActiveRaw = f?.formActive ?? f?.form_active ?? f?.isActive ?? f?.is_active ?? true;
            const isDeletedRaw = f?.isDelete ?? f?.is_delete ?? false;
            const isActive = this.toBool(isActiveRaw) && !this.toBool(isDeletedRaw);

            return {
                recordId: String(f?.recordId ?? f?.formId ?? ''),
                formName: String(f?.clientFormName ?? f?.formName ?? f?.formCode ?? 'Untitled Form'),
                formCode: String(f?.formCode ?? ''),
                tableName: String(f?.formName ?? f?.tableName ?? ''),
                totalRecords: this.getTotalRecordsCount(f),
                createdBy: String(f?.createdBy ?? f?.created_by ?? f?.userEmail ?? f?.user_email ?? '-'),
                status: isActive ? 'Active' : 'Inactive'
            };
        });
    }

    private async populateRecentFormRecordCounts(): Promise<void> {
        if (!this.recentForms.length) return;

        const headers = this.authService.getJwtToken();
        const url = `${this.envService.siteUrl}/api/FormOperations/ExecuteOperation`;
        const userEmail = localStorage.getItem('userEmail') || '';

        await Promise.all(
            this.recentForms.map(async (form) => {
                if (!form.formCode) return;

                const payload = {
                    TableName: form.tableName || form.formName || form.formCode,
                    Action: 'SELECT',
                    RecordId: null,
                    JsonData: null,
                    ClientCode: null,
                    FormCode: form.formCode,
                    UserEmail: userEmail,
                    FromDate: '1900-01-01',
                    ToDate: '2100-01-01',
                    FromRowNumber: 0,
                    ToRowNumber: 1
                };

                try {
                    const response: any = await firstValueFrom(this.http.post<any>(url, payload, { headers }));
                    const countValue = Number(response?.[0]?.totalRowCount);
                    if (Number.isFinite(countValue) && countValue >= 0) {
                        form.totalRecords = Math.trunc(countValue);
                    }
                } catch {
                    // Keep fallback value when count fetch fails.
                }
            })
        );
    }

    private getTotalRecordsCount(form: any): number {
        const candidates = [
            form?.totalRecords,
            form?.totalRecord,
            form?.recordCount,
            form?.recordsCount,
            form?.responseCount,
            form?.submissionCount,
            form?.totalResponses,
            form?.totalSubmissions,
            form?.count
        ];

        for (const value of candidates) {
            const parsed = Number(value);
            if (Number.isFinite(parsed) && parsed >= 0) {
                return Math.trunc(parsed);
            }
        }

        return 0;
    }

    private getSortTimestamp(form: any): number {
        const dateCandidates = [
            form?.createdDate,
            form?.created_date,
            form?.updatedDate,
            form?.updated_date
        ];

        for (const candidate of dateCandidates) {
            if (!candidate) continue;
            const ts = new Date(candidate).getTime();
            if (Number.isFinite(ts)) return ts;
        }

        return 0;
    }

    private getNumericId(form: any): number {
        const id = form?.recordId ?? form?.formId ?? 0;
        const parsed = Number(id);
        return Number.isFinite(parsed) ? parsed : 0;
    }

    private toBool(value: any): boolean {
        if (typeof value === 'boolean') return value;
        if (typeof value === 'number') return value === 1;
        if (typeof value === 'string') {
            const normalized = value.trim().toLowerCase();
            return normalized === '1' || normalized === 'true' || normalized === 'yes' || normalized === 'active';
        }
        return false;
    }

    private async buildCurrencyAnalytics(forms: any[]): Promise<void> {
        if (!Array.isArray(forms) || forms.length === 0) {
            this.currencyChartRows = [];
            this.currencyRecordRowsByFormCode.clear();
            this.currencyTotalByFormCode.clear();
            this.filteredCurrencyChartRows = [];
            this.currencyFormsForFilter = [];
            this.currencyFormDetailsByCode.clear();
            this.selectedFormCurrencyDetails = [];
            this.currencyChartHasData = false;
            this.resetCurrencySummary();
            return;
        }

        this.currencyFormDetailsByCode.clear();
    this.currencyRecordRowsByFormCode.clear();
    this.currencyTotalByFormCode.clear();

        const formsByCode = new Map<string, any>();
        forms.forEach((f: any) => {
            const code = String(f?.formCode ?? '').trim().toLowerCase();
            if (code) formsByCode.set(code, f);
        });

        const rows = await Promise.all(this.recentForms.map(async (form) => {
            const code = String(form.formCode || '').trim().toLowerCase();
            if (!code) return null;

            const source = formsByCode.get(code) ?? form;
            const schema = await this.resolveFormSchema(source, form.formCode);
            const currencyFields = this.extractCurrencyFields(schema);
            if (currencyFields.length === 0) return null;
            const lockFieldName = this.extractLockFieldName(schema);
            const lockFieldLabel = this.resolveFieldLabelByName(schema, lockFieldName) || lockFieldName || 'Record';

            const values = await this.fetchFormRecords(form);
            if (!values.length) return null;

            let total = 0;
            let totalInitialInvestment = 0;
            let totalProfit = 0;
            let totalLoss = 0;
            let hasCurrencyValue = false;
            const recordRows: Array<{ label: string; amount: number; symbol: string; formCode: string; initialInvestment: number; profit: number; loss: number; net: number }> = [];
            const fieldDetailMap = new Map<string, { fieldLabel: string; initialInvestment: number; finalAmount: number; profit: number; loss: number; net: number }>();
            for (let rowIndex = 0; rowIndex < values.length; rowIndex++) {
                const row = values[rowIndex];
                let recordAmount = 0;
                let recordInitialInvestment = 0;
                let recordProfit = 0;
                let recordLoss = 0;
                let hasRecordCurrencyValue = false;
                for (const currencyField of currencyFields) {
                    if (!fieldDetailMap.has(currencyField.name)) {
                        fieldDetailMap.set(currencyField.name, {
                            fieldLabel: currencyField.label,
                            initialInvestment: 0,
                            finalAmount: 0,
                            profit: 0,
                            loss: 0,
                            net: 0
                        });
                    }

                    const fieldValue = this.getCaseInsensitiveValue(row, currencyField.name);
                    const num = Number(fieldValue);
                    if (Number.isFinite(num)) {
                        total += num;
                        recordAmount += num;
                        hasCurrencyValue = true;
                        hasRecordCurrencyValue = true;
                        const current = fieldDetailMap.get(currencyField.name)!;
                        current.finalAmount += num;
                    }

                    const finalValue = this.toNumberOrNull(fieldValue);
                    const initialValue = this.toNumberOrNull(this.getCaseInsensitiveValue(row, currencyField.name + '_initial_price'));
                    if (finalValue === null || initialValue === null) continue;

                    totalInitialInvestment += initialValue;
                    recordInitialInvestment += initialValue;
                    const current = fieldDetailMap.get(currencyField.name)!;
                    current.initialInvestment += initialValue;

                    const delta = finalValue - initialValue;
                    if (delta >= 0) {
                        totalProfit += delta;
                        recordProfit += delta;
                        current.profit += delta;
                    }
                    else {
                        const absLoss = Math.abs(delta);
                        totalLoss += absLoss;
                        recordLoss += absLoss;
                        current.loss += absLoss;
                    }
                    current.net += delta;
                }

                if (hasRecordCurrencyValue || recordProfit !== 0 || recordLoss !== 0) {
                    const rawLockValue = lockFieldName ? this.getCaseInsensitiveValue(row, lockFieldName) : null;
                    const lockValueText = String(rawLockValue ?? '').trim();
                    const fallbackName = `Record ${rowIndex + 1}`;
                    const label = lockValueText
                        ? `${lockFieldLabel}: ${lockValueText}`
                        : fallbackName;
                    recordRows.push({
                        label,
                        amount: this.round2(recordAmount),
                        symbol: currencyFields[0]?.currencySymbol || '',
                        formCode: form.formCode,
                        initialInvestment: this.round2(recordInitialInvestment),
                        profit: this.round2(recordProfit),
                        loss: this.round2(recordLoss),
                        net: this.round2(recordProfit - recordLoss)
                    });
                }
            }

            // Keep rows when profit/loss exists even if total is zero or net negative.
            if (!hasCurrencyValue && totalProfit === 0 && totalLoss === 0) return null;

            this.currencyFormDetailsByCode.set(
                String(form.formCode || '').toLowerCase(),
                Array.from(fieldDetailMap.entries()).map(([fieldName, d]) => ({
                    fieldName,
                    fieldLabel: d.fieldLabel || fieldName,
                    initialInvestment: this.round2(d.initialInvestment),
                    finalAmount: this.round2(d.finalAmount),
                    profit: this.round2(d.profit),
                    loss: this.round2(d.loss),
                    net: this.round2(d.net)
                }))
            );

            this.currencyRecordRowsByFormCode.set(
                String(form.formCode || '').toLowerCase(),
                recordRows
            );

            return {
                label: form.formName || form.formCode,
                amount: Math.round((total + Number.EPSILON) * 100) / 100,
                symbol: currencyFields[0]?.currencySymbol || '',
                formCode: form.formCode,
                initialInvestment: Math.round((totalInitialInvestment + Number.EPSILON) * 100) / 100,
                profit: Math.round((totalProfit + Number.EPSILON) * 100) / 100,
                loss: Math.round((totalLoss + Number.EPSILON) * 100) / 100,
                net: Math.round(((totalProfit - totalLoss) + Number.EPSILON) * 100) / 100
            };
        }));

        this.currencyChartRows = rows
            .filter((r): r is { label: string; amount: number; symbol: string; formCode: string; initialInvestment: number; profit: number; loss: number; net: number } => !!r)
            .sort((a, b) => b.amount - a.amount);

        this.currencyChartRows.forEach((row) => {
            const key = String(row.formCode || '').toLowerCase();
            if (!key) return;
            this.currencyTotalByFormCode.set(key, {
                symbol: row.symbol || '',
                amount: row.amount || 0
            });
        });

        const seen = new Set<string>();
        this.currencyFormsForFilter = this.currencyChartRows
            .filter(row => {
                const key = String(row.formCode || '').toLowerCase();
                if (!key || seen.has(key)) return false;
                seen.add(key);
                return true;
            })
            .map(row => ({
                formCode: row.formCode,
                formName: row.label
            }));

        this.applyCurrencyChartFilter();
    }

    private async resolveFormSchema(form: any, formCode: string): Promise<any | null> {
        const directCandidates = [
            form?.formJson,
            form?.formJSON,
            form?.jsonData,
            form?.json_data,
            form?.formDesign,
            form?.form_design
        ];

        for (const candidate of directCandidates) {
            const parsed = this.parseJsonSafe(candidate);
            if (parsed && typeof parsed === 'object') return parsed;
        }

        if (!formCode) return null;

        try {
            const config = await this.formCSSService.GetFormCSSControlAndLabelSettingsList(formCode);
            const row = Array.isArray(config) && config.length > 0 ? config[0] : null;
            const rowCandidates = [
                row?.formJson,
                row?.formJSON,
                row?.jsonData,
                row?.json_data,
                row?.formDesign,
                row?.form_design
            ];
            for (const candidate of rowCandidates) {
                const parsed = this.parseJsonSafe(candidate);
                if (parsed && typeof parsed === 'object') return parsed;
            }
        } catch {
            // best-effort only
        }

        return null;
    }

    private extractCurrencyFields(schema: any): Array<{ name: string; label: string; currencySymbol: string }> {
        const fields: Array<{ name: string; label: string; currencySymbol: string }> = [];

        const visit = (node: any): void => {
            if (!node || typeof node !== 'object') return;

            const list = Array.isArray(node.fields) ? node.fields : [];
            list.forEach((field: any) => {
                const type = String(field?.type || '').toLowerCase();
                const name = String(field?.name || '').trim();

                if (type === 'currency' && name) {
                    fields.push({
                        name,
                        label: String(field?.label || name),
                        currencySymbol: String(field?.currencySymbol || '')
                    });
                }

                if (Array.isArray(field?.fields)) {
                    visit({ fields: field.fields });
                }
            });

            const children = Array.isArray(node.children) ? node.children : [];
            children.forEach((child: any) => visit(child));
        };

        visit(schema);
        return fields;
    }

    private async fetchFormRecords(form: { tableName: string; formName: string; formCode: string }): Promise<any[]> {
        if (!form.formCode) return [];

        const headers = this.authService.getJwtToken();
        const url = `${this.envService.siteUrl}/api/FormOperations/ExecuteOperation`;
        const userEmail = localStorage.getItem('userEmail') || '';

        const range = this.getDateRangeFilter();

        const payload = {
            TableName: form.tableName || form.formName || form.formCode,
            Action: 'SELECT',
            RecordId: null,
            JsonData: null,
            ClientCode: null,
            FormCode: form.formCode,
            UserEmail: userEmail,
            FromDate: range.from,
            ToDate: range.to,
            FromRowNumber: 0,
            ToRowNumber: 100
        };

        try {
            const response: any = await firstValueFrom(this.http.post<any>(url, payload, { headers }));
            const apiData = response?.[0]?.apiData;
            if (Array.isArray(apiData)) return apiData;

            if (typeof apiData?.JsonData === 'string') {
                const parsed = this.parseJsonSafe(apiData.JsonData);
                return Array.isArray(parsed) ? parsed : [];
            }

            if (Array.isArray(apiData?.jsonData)) return apiData.jsonData;
        } catch {
            // best-effort only
        }

        return [];
    }

    private queueCurrencyChartRender(forceRecreate = false): void {
        if (this.chartRenderFrame !== null) {
            cancelAnimationFrame(this.chartRenderFrame);
        }

        let attempts = 0;
        const renderWhenReady = () => {
            this.chartRenderFrame = requestAnimationFrame(() => {
                this.chartRenderFrame = null;
                const rendered = this.renderCurrencyChart(forceRecreate);
                if (!rendered && this.currencyChartHasData && attempts < 4) {
                    attempts++;
                    renderWhenReady();
                }
            });
        };

        renderWhenReady();
    }

    private ensureEchartsLoaded(forceRecreate = false): boolean {
        if (this.echartsModule) {
            return true;
        }

        if (!this.echartsModuleLoading) {
            this.echartsModuleLoading = import('echarts')
                .then((module) => {
                    this.echartsModule = module;
                    this.echartsModuleLoading = null;
                    this.queueCurrencyChartRender(forceRecreate);
                    return module;
                })
                .catch(() => {
                    this.echartsModuleLoading = null;
                    return null;
                });
        }

        return false;
    }

    private renderCurrencyChart(forceRecreate = false): boolean {
        const host = this.currencyChartContainer?.nativeElement;
        if (!host) return false;

        if (!this.currencyChartHasData || this.filteredCurrencyChartRows.length === 0) {
            this.currencyChart?.dispose();
            this.currencyChart = null;
            this.lastChartStateKey = '';
            return true;
        }

        if (host.clientWidth <= 0 || host.clientHeight <= 0) {
            return false;
        }

        if (!this.ensureEchartsLoaded(forceRecreate)) {
            return false;
        }

        const echarts = this.echartsModule;

        const hostChart = echarts.getInstanceByDom(host);
        if (forceRecreate) {
            hostChart?.dispose();
            this.currencyChart = null;
            this.lastChartStateKey = '';
        } else if (hostChart && this.currencyChart !== hostChart) {
            this.currencyChart = hostChart;
        }

        if (!this.currencyChart) {
            this.currencyChart = echarts.init(host);
        }

        const chartStateKey = JSON.stringify({
            type: this.selectedCurrencyChartType,
            form: this.selectedCurrencyFormCode,
            range: this.selectedCurrencyRange,
            rows: this.filteredCurrencyChartRows
        });
        if (chartStateKey === this.lastChartStateKey) {
            this.currencyChart.resize();
            return true;
        }

        const labels = this.filteredCurrencyChartRows.map(x => x.label);
        const amounts = this.filteredCurrencyChartRows.map(x => x.amount);
        const symbols = this.filteredCurrencyChartRows.map(x => x.symbol || '');
        const pieData = this.filteredCurrencyChartRows.map((x, index) => ({
            name: x.label,
            value: x.amount,
            symbol: symbols[index]
        }));

        const isPie = this.selectedCurrencyChartType === 'pie' || this.selectedCurrencyChartType === 'doughnut';
        const isRadar = this.selectedCurrencyChartType === 'radar';
        const isArea = this.selectedCurrencyChartType === 'area';
        const isScatter = this.selectedCurrencyChartType === 'scatter';
        const isCartesian = !isPie && !isRadar;
        const axisTooltipFormatter = (params: any) => {
            const p = Array.isArray(params) ? params[0] : params;
            const idx = Number(p?.dataIndex ?? 0);
            const symbol = symbols[idx] || '';
            const amount = Number(p?.value ?? 0).toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            });
            return `${p?.name ?? ''}<br/><b>${symbol} ${amount}</b>`;
        };
        const pieTooltipFormatter = (p: any) => {
            const symbol = p?.data?.symbol || '';
            const amount = Number(p?.value ?? 0).toLocaleString(undefined, {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            });
            return `${p?.name ?? ''}<br/><b>${symbol} ${amount}</b>`;
        };
        const radarTooltipFormatter = (p: any) => {
            const values: number[] = p?.value || [];
            const lines = labels.map((label, idx) => {
                const symbol = symbols[idx] || '';
                const amount = Number(values[idx] ?? 0).toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2
                });
                return `${label}: ${symbol} ${amount}`;
            });
            return lines.join('<br/>');
        };
        const radarIndicators = labels.map((name, idx) => ({
            name,
            max: Math.max(...amounts, 1) * 1.2,
            axisLabel: { formatter: () => symbols[idx] || '' }
        }));

        this.currencyChart.setOption({
            animationDuration: 600,
            animationEasing: 'cubicOut',
            grid: isCartesian ? { left: 70, right: 28, top: 48, bottom: 50 } : undefined,
            tooltip: {
                trigger: isPie || isRadar ? 'item' : 'axis',
                axisPointer: isPie || isRadar || isScatter ? undefined : { type: 'shadow' },
                formatter: isPie ? pieTooltipFormatter : (isRadar ? radarTooltipFormatter : axisTooltipFormatter)
            },
            legend: isPie || isRadar
                ? { bottom: 8, left: 'center', textStyle: { color: '#475569' } }
                : undefined,
            xAxis: isCartesian ? {
                type: 'category',
                data: labels,
                axisLabel: {
                    interval: 0,
                    rotate: labels.length > 4 ? 20 : 0,
                    color: '#475569'
                },
                axisLine: { lineStyle: { color: '#CBD5E1' } }
            } : undefined,
            yAxis: isCartesian ? {
                type: 'value',
                name: 'Amount',
                nameTextStyle: { color: '#64748B' },
                axisLabel: { color: '#475569' },
                splitLine: { lineStyle: { color: '#E2E8F0' } }
            } : undefined,
            radar: isRadar ? {
                indicator: radarIndicators,
                radius: '60%'
            } : undefined,
            series: isPie
                ? [{
                    type: 'pie',
                    radius: this.selectedCurrencyChartType === 'doughnut' ? ['40%', '70%'] : ['0%', '70%'],
                    center: ['50%', '45%'],
                    padAngle: 2,
                    itemStyle: { borderRadius: 8, borderColor: '#fff', borderWidth: 2 },
                    label: {
                        formatter: ({ name, percent }: any) => `${name}\n${percent}%`,
                        color: '#334155'
                    },
                    data: pieData
                }]
                : isRadar
                    ? [{
                        type: 'radar',
                        data: [{
                            value: amounts,
                            name: 'Currency Totals',
                            areaStyle: { color: 'rgba(99,102,241,0.25)' },
                            lineStyle: { color: '#6366F1', width: 2 },
                            itemStyle: { color: '#22D3EE' }
                        }]
                    }]
                : [{
                    type: isArea ? 'line' : (isScatter ? 'scatter' : this.selectedCurrencyChartType),
                    smooth: this.selectedCurrencyChartType === 'line' || isArea,
                    data: isScatter ? amounts.map((value, index) => [index, value]) : amounts,
                    barMaxWidth: this.selectedCurrencyChartType === 'bar' ? 36 : undefined,
                    itemStyle: {
                        borderRadius: this.selectedCurrencyChartType === 'bar' ? [8, 8, 0, 0] : 0,
                        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                            { offset: 0, color: '#6366F1' },
                            { offset: 1, color: '#22D3EE' }
                        ])
                    },
                    areaStyle: isArea
                        ? {
                            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                                { offset: 0, color: 'rgba(99,102,241,0.35)' },
                                { offset: 1, color: 'rgba(34,211,238,0.08)' }
                            ])
                        }
                        : undefined
                }]
        }, { notMerge: true, lazyUpdate: true });

        this.lastChartStateKey = chartStateKey;
        this.currencyChart.resize();
        return true;
    }

    private applyCurrencyChartFilter(): void {
        const selectedCode = (this.selectedCurrencyFormCode || 'ALL').toLowerCase();

        if (selectedCode === 'all') {
            this.filteredCurrencyChartRows = this.currencyChartRows.slice(0, 10);
        } else {
            const recordRows = this.currencyRecordRowsByFormCode.get(selectedCode) || [];
            this.filteredCurrencyChartRows = recordRows;
        }

        this.currencyChartHasData = this.filteredCurrencyChartRows.length > 0;
        this.updateCurrencySummary();

        if (selectedCode === 'all') {
            this.selectedFormCurrencyDetails = [];
        } else {
            this.selectedFormCurrencyDetails = this.currencyFormDetailsByCode.get(selectedCode) || [];
        }
    }

    private extractLockFieldName(schema: any): string | null {
        let foundName: string | null = null;

        const visit = (node: any): void => {
            if (!node || typeof node !== 'object' || foundName) return;

            const list = Array.isArray(node.fields) ? node.fields : [];
            for (const field of list) {
                if (foundName) break;
                const name = String(field?.name || '').trim();
                if (!name) continue;
                if (field?.fieldLock === true || field?.isLocked === true || field?.lock === true) {
                    foundName = name;
                    break;
                }

                if (Array.isArray(field?.fields)) {
                    visit({ fields: field.fields });
                }
            }

            const children = Array.isArray(node.children) ? node.children : [];
            for (const child of children) {
                if (foundName) break;
                visit(child);
            }
        };

        visit(schema);
        return foundName;
    }

    private resolveFieldLabelByName(schema: any, targetFieldName: string | null): string | null {
        if (!targetFieldName) return null;

        let label: string | null = null;
        const normalizedTarget = targetFieldName.toLowerCase();

        const visit = (node: any): void => {
            if (!node || typeof node !== 'object' || label) return;

            const list = Array.isArray(node.fields) ? node.fields : [];
            for (const field of list) {
                if (label) break;
                const name = String(field?.name || '').trim();
                if (name && name.toLowerCase() === normalizedTarget) {
                    label = String(field?.label || name).trim();
                    break;
                }

                if (Array.isArray(field?.fields)) {
                    visit({ fields: field.fields });
                }
            }

            const children = Array.isArray(node.children) ? node.children : [];
            for (const child of children) {
                if (label) break;
                visit(child);
            }
        };

        visit(schema);
        return label;
    }

    private async refreshCurrencyAnalytics(): Promise<void> {
        await this.buildCurrencyAnalytics(this.allFormsSource);

        const selectedExists = this.selectedCurrencyFormCode === 'ALL' || this.currencyFormsForFilter.some(
            item => item.formCode.toLowerCase() === this.selectedCurrencyFormCode.toLowerCase()
        );

        if (!selectedExists) {
            this.selectedCurrencyFormCode = 'ALL';
            this.applyCurrencyChartFilter();
        }

        this.cdr.detectChanges();
        this.queueCurrencyChartRender();
    }

    private getDateRangeFilter(): { from: string; to: string } {
        const today = new Date();
        const to = this.formatDate(today);
        const fromDate = new Date(today);

        const rangeDays: Record<typeof this.selectedCurrencyRange, number> = {
            '7d': 7,
            '15d': 15,
            '30d': 30,
            '90d': 90,
            '180d': 180,
            '365d': 365
        };
        fromDate.setDate(fromDate.getDate() - rangeDays[this.selectedCurrencyRange]);

        return { from: this.formatDate(fromDate), to };
    }

    private formatDate(date: Date): string {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }

    private getCaseInsensitiveValue(row: any, key: string): any {
        if (!row || typeof row !== 'object' || !key) return null;
        if (Object.prototype.hasOwnProperty.call(row, key)) return row[key];

        const match = Object.keys(row).find((k) => k.toLowerCase() === key.toLowerCase());
        return match ? row[match] : null;
    }

    private parseJsonSafe(value: any): any | null {
        if (!value) return null;
        if (typeof value === 'object') return value;
        if (typeof value !== 'string') return null;

        try {
            return JSON.parse(value);
        } catch {
            return null;
        }
    }

    private toNumberOrNull(value: any): number | null {
        const parsed = Number(value);
        return Number.isFinite(parsed) ? parsed : null;
    }

    private resetCurrencySummary(): void {
        this.currencyTotalInitialInvestment = 0;
        this.currencyFinalTotalSum = 0;
        this.currencyTotalProfit = 0;
        this.currencyTotalLoss = 0;
        this.currencyNetPL = 0;
    }

    private updateCurrencySummary(): void {
        if (!this.filteredCurrencyChartRows.length) {
            this.resetCurrencySummary();
            return;
        }

        this.currencyTotalInitialInvestment = this.filteredCurrencyChartRows.reduce((sum, row) => sum + row.initialInvestment, 0);
        this.currencyFinalTotalSum = this.filteredCurrencyChartRows.reduce((sum, row) => sum + row.amount, 0);
        this.currencyTotalProfit = this.filteredCurrencyChartRows.reduce((sum, row) => sum + row.profit, 0);
        this.currencyTotalLoss = this.filteredCurrencyChartRows.reduce((sum, row) => sum + row.loss, 0);
        this.currencyNetPL = this.filteredCurrencyChartRows.reduce((sum, row) => sum + row.net, 0);
    }

    getCurrencySummarySymbol(): string {
        if (!this.filteredCurrencyChartRows.length) return '';
        if (this.selectedCurrencyFormCode !== 'ALL') {
            return this.filteredCurrencyChartRows[0]?.symbol || '';
        }
        return this.filteredCurrencyChartRows[0]?.symbol || '';
    }

    formatCurrencyValue(value: number): string {
        return Number(value || 0).toLocaleString(undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    getSelectedCurrencyFormName(): string {
        if (this.selectedCurrencyFormCode === 'ALL') return 'All Currency Forms';
        return this.currencyFormsForFilter.find(f =>
            String(f.formCode || '').toLowerCase() === String(this.selectedCurrencyFormCode || '').toLowerCase()
        )?.formName || this.selectedCurrencyFormCode;
    }

    getRecentFormCurrencyTotalDisplay(formCode: string): string {
        const key = String(formCode || '').toLowerCase();
        if (!key) return '-';

        const total = this.currencyTotalByFormCode.get(key);
        if (!total) return '-';

        const amount = Number(total.amount || 0).toLocaleString(undefined, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });

        return `${total.symbol || ''} ${amount}`;
    }

    private round2(value: number): number {
        return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
    }
}
