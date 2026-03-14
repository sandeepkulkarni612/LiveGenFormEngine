import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router, ActivatedRoute, NavigationEnd } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Subject } from 'rxjs';
import { takeUntil, filter } from 'rxjs/operators';
import { CompanyInfoComponent } from './company-info.component';
import { QuickLinksComponent } from './quick-links.component';
import { SupportSectionComponent } from './support-section.component';
import { ContactInfoComponent } from './contact-info.component';
import { SocialLinksComponent } from './social-links.component';

import { inspectionFormSchema } from '../../jsonforms/inispection';
import { customerFormSchema } from '../../jsonforms/customer';
import { employeeFormSchema } from '../../jsonforms/employee';
import { fieldServiceFormSchema } from '../../jsonforms/fieldserviceform';
import { productFormSchema } from '../../jsonforms/product';
import { supportTicketFormSchema } from '../../jsonforms/supportticket';
import { FormCSSService } from '../../services/FormCSS.service';
import { customerFormSchema2 } from '../../jsonforms/testForm';


interface FormItem {
  id: string;
  name: string;
  code: string;
  icon: string;
  json?: any;
}

@Component({
  selector: 'app-left-sidebar',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    // CompanyInfoComponent,
    // QuickLinksComponent,
    // SupportSectionComponent,
    // ContactInfoComponent,
    // SocialLinksComponent
],
  template: `
    <div class="w-64 bg-gray-900 text-white min-h-screen shadow-lg fixed left-0 top-0 pt-20 overflow-y-auto">
      <!-- Navigation Title -->
      <div class="px-6 py-4 border-b border-gray-700">
        <h2 class="text-lg font-bold flex items-center gap-2">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path>
          </svg>
          Your Forms
        </h2>
      </div>

      <!-- Search Forms -->
      <div class="px-4 py-3">
        <input
          type="text"
          placeholder="Search forms..."
          [(ngModel)]="searchQuery"
          (ngModelChange)="filterForms()"
          class="w-full px-3 py-2 bg-gray-800 text-white rounded border border-gray-700 focus:border-blue-500 focus:outline-none text-sm"
        />
      </div>

      <!-- Loading State -->
      <div *ngIf="isLoading" class="px-4 py-8 text-center text-gray-400">
        <div class="inline-block animate-spin">⌛</div>
        <p class="text-sm mt-2">Loading forms...</p>
      </div>

      <!-- Error State -->
      <div *ngIf="errorMessage" class="mx-3 mt-3 px-3 py-2 bg-red-900 border border-red-700 text-red-200 text-xs rounded">
        <p>{{ errorMessage }}</p>
      </div>

      <!-- Forms List -->
      <nav class="px-3 py-4">
        <div *ngIf="!isLoading && filteredForms.length === 0" class="px-3 py-4 text-gray-400 text-sm">
          No forms found
        </div>

        <div class="space-y-2 overflow-y-auto pr-2 forms-scroll h-[calc(82vh-200px)]">
          <button
            *ngFor="let form of filteredForms"
            (click)="selectForm(form)"
            [class.bg-blue-600]="selectedFormId === form.id"
            class="w-full text-left px-4 py-2 rounded hover:bg-gray-800 transition flex items-center gap-3 text-sm">
            <!-- <span class="text-lg">{{ form.icon }}</span> -->
            <div class="flex-1">
              <div class="font-medium">{{ form.name }}</div>
              <div class="text-xs text-gray-400">{{ form.code }}</div>
            </div>
            <svg *ngIf="selectedFormId === form.id" class="w-4 h-4 text-blue-400" fill="currentColor" viewBox="0 0 20 20">
              <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"></path>
            </svg>
          </button>
        </div>
      </nav>

      <!-- Recent Forms Section -->
      <!-- <div class="px-6 py-4 border-t border-gray-700 mt-4">
        <h3 class="text-sm font-semibold text-gray-400 mb-3">RECENT</h3>
        <div class="space-y-2">
          <button class="w-full text-left px-3 py-2 rounded hover:bg-gray-800 transition text-sm text-gray-300">
            Customer Registration
          </button>
          <button class="w-full text-left px-3 py-2 rounded hover:bg-gray-800 transition text-sm text-gray-300">
            Employee Registration
          </button>
        </div>
      </div> -->

      <!-- Statistics -->
      <div class="px-6 py-4 border-t border-gray-700 mt-4">
        <h3 class="text-sm font-semibold text-gray-400 mb-3">STATISTICS</h3>
        <div class="space-y-2 text-xs">
          <div class="flex justify-between">
            <span class="text-gray-400">Total Forms:</span>
            <span class="font-bold">{{ forms.length }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-gray-400">Last Updated:</span>
            <span class="font-bold">Today</span>
          </div>
        </div>
      </div>

      <!-- Company Info Panel -->
      <!-- <app-company-info></app-company-info> -->

      <!-- Quick Links Panel -->
      <!-- <app-quick-links></app-quick-links> -->

      <!-- Support Section Panel -->
      <!-- <app-support-section></app-support-section> -->

      <!-- Contact Info Panel -->
      <!-- <app-contact-info></app-contact-info> -->

      <!-- Social Links Panel -->
      <!-- <app-social-links></app-social-links> -->
    </div>
  `,
 styles: [``]
})
export class LeftSidebarComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  private defaultForms: FormItem[] = [
    {
      id: '1',
      name: 'Customer Registration',
      code: 'CUST-REG-001',
      icon: '👤',
      json : customerFormSchema
    },
    {
      id: '2',
      name: 'Employee Registration',
      code: 'EMP-REG-001',
      icon: '👨‍💼',
      json : employeeFormSchema
    },
    {
      id: '3',
      name: 'Product Entry',
      code: 'PROD-ENTRY-001',
      icon: '📦',
        json : productFormSchema
    },
    {
      id: '4',
      name: 'Support Ticket',
      code: 'SUP-TICKET-001',
      icon: '🎫',
      json : supportTicketFormSchema
    },
    {
      id: '5',
      name: 'Field Service Form',
      code: 'FIELD-SVC-001',
      icon: '🔧',
        json : fieldServiceFormSchema
    },
    {
      id: '6',
      name: 'Inspection Checklist',
      code: 'QUALITY-001',
      icon: '✅',
        json : inspectionFormSchema
    },
    {
      id: '7',
      name: 'Test Form',
      code: 'TEST-FORM-001',
      icon: '✅',
        json : customerFormSchema2
    }
  ];

  forms: FormItem[] = [];
  filteredForms: FormItem[] = [];
  searchQuery: string = '';
  selectedFormId: string | null = null;
  isLoading: boolean = false;
  errorMessage: string = '';

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private formcss: FormCSSService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    // Initialize with default forms immediately to show something
    this.forms = [...this.defaultForms];
    this.filteredForms = [...this.defaultForms];
    debugger;
    // Load forms from API in the background
    this.loadForms();
    
    // Listen to router navigation events to update selected form
    this.router.events
      .pipe(
        filter(event => event instanceof NavigationEnd),
        takeUntil(this.destroy$)
      )
      .subscribe((event: any) => {
        // Extract form code from URL (e.g., /forms/FIELD-SVC-001)
        const urlSegments = event.urlAfterRedirects.split('/');
        const formCode = urlSegments[urlSegments.length - 1];
        
        // Find the form with this code and set its ID as selected
        const selectedForm = this.forms.find(form => form.code === formCode);
        if (selectedForm) {
          this.selectedFormId = selectedForm.id;
        }
      });
  }

  async loadForms() {
    this.isLoading = true;
    this.errorMessage = '';

    try {
      const apiFormsData = await this.formcss.GetAllFormList();
      
      console.log('Forms loaded from API:', apiFormsData);
      // Transform API response to FormItem[] if valid data received
      if (Array.isArray(apiFormsData) && apiFormsData.length > 0) {
        this.forms = apiFormsData.map((form: any, index: number) => ({
          id: form.id || String(index + 1),
          name: form.title || 'Unnamed Form',
          code: form.formCode || 'UNKNOWN',
          icon: form.formIcon || this.getDefaultIcon(form),
          json: JSON.parse(form.formJson || '{}').fields || null
        }));
      } else {
        // If API returns empty or invalid data, keep using default forms
        console.log('API returned empty data, using default forms');
        this.forms = [...this.defaultForms];
      }
      
      // Update filtered forms to match the current forms list
      this.filteredForms = [...this.forms];
      console.log('Final forms list after loading:', this.forms);
      this.isLoading = false;
      this.cdr.detectChanges();
    } catch (error: any) {
      // Fallback to default forms on error
      console.error('Error loading forms from API:', error);
      this.errorMessage = 'Failed to load forms from API. Using default forms.';
      this.forms = [...this.defaultForms];
      this.filteredForms = [...this.defaultForms];
      this.isLoading = false;
      this.cdr.detectChanges();
    }
  }

  private getDefaultIcon(form: any): string {
    const code = (form.code || form.formCode || '').toLowerCase();
    const icons: { [key: string]: string } = {
      'cust': '👤',
      'emp': '👨‍💼',
      'prod': '📦',
      'sup': '🎫',
      'field': '🔧',
      'quality': '✅',
      'insp': '🔍',
      'services': '⚙️',
      'report': '📊'
    };
    
    for (const key in icons) {
      if (code.includes(key)) {
        return icons[key];
      }
    }
    return '📋';
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  filterForms() {
    const query = this.searchQuery.toLowerCase();
    if (!query.trim()) {
      // Show all forms if search is empty
      this.filteredForms = [...this.forms];
    } else {
      this.filteredForms = this.forms.filter(form =>
        form.name.toLowerCase().includes(query) ||
        form.code.toLowerCase().includes(query)
      );
    }
  }

  selectForm(form: FormItem) {
    debugger;
    this.selectedFormId = form.id;
    // Navigate to form view/edit page with form code (as child of dashboard)
    // Pass the form schema in the navigation state so it's available in the form-builder component
    this.router.navigate(['/dashboard', 'forms', form.code]);
  }
}
