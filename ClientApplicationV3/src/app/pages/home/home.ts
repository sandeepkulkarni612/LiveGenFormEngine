import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { ChangeDetectorRef } from '@angular/core';

interface ProductCard {
  icon: string;
  iconColor: string;
  title: string;
  description: string;
  route?: string;
  highlights?: string[];
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterLink, MatIconModule],
  template: `
    <header class="fixed top-0 w-full bg-white/90 backdrop-blur border-b z-50">
      <div class="max-w-7xl mx-auto px-3 py-3 flex flex-col items-center gap-3 md:flex-row md:justify-between md:gap-4 md:px-6 md:py-4">
        <div class="flex items-center gap-3">
          <img src="/Site.png" alt="LiveGen logo" class="h-10 w-10 object-contain" />
          <!-- <div class="w-12 h-12 rounded-xl  from-orange-500 to-amber-500 flex items-center justify-center shadow-md">
            <span class="text-orange-500 font-extrabold text-xl tracking-wide">LG</span>
          </div> -->
          <div>
            <h1 class="font-bold text-2xl md:text-3xl">LiveGen</h1>
            <!-- <p class="text-md text-gray-500">Technologies Pvt. Ltd.</p> -->
             <!-- <p class="text-md text-gray-500 text-center">Technologies</p> -->
          </div>
           <span class="hidden h-5 w-px bg-gray-300 lg:inline"></span>
           <span class="hidden text-sm font-semibold uppercase tracking-wide text-orange-500 lg:inline">AI-Powered No-Code Business Automation Platform</span>
        </div>  

      <div class="grid w-full max-w-lg grid-cols-2 gap-2 md:flex md:w-auto md:max-w-none md:items-center md:gap-3">
        <a href="/Watch_Demo.mp4"
          class="flex items-center justify-center gap-1 rounded-lg border border-orange-500 px-2 py-2 text-center text-sm font-semibold text-orange-500 transition hover:bg-orange-50 md:gap-2 md:px-5 md:py-2.5">
          <mat-icon class="shrink-0 text-orange-500" style="font-size:18px;width:18px;height:18px;line-height:18px;">play_circle</mat-icon>
          <span>Watch Demo</span>
        </a>

        <button
          type="button"
          (click)="startFreeTrial()"
          class="flex items-center justify-center gap-1 rounded-lg border border-gray-300 px-2 py-2 text-center text-sm font-semibold hover:bg-gray-100 md:gap-2 md:px-5 md:py-2.5">
          <mat-icon class="shrink-0 text-indigo-600" style="font-size:18px;width:18px;height:18px;line-height:18px;">rocket_launch</mat-icon>
          <span>Start Free Trial</span>
        </button>

        <button
          routerLink="/login"
          type="button"
          class="rounded-lg border border-gray-300 px-2 py-2 text-sm font-semibold hover:bg-gray-100 md:px-5 md:py-2.5">
          Sign In
        </button>
        <button
          routerLink="/register"
          type="button"
          class="rounded-lg bg-orange-500 px-2 py-2 text-sm font-semibold text-white hover:bg-orange-600 md:px-5 md:py-2.5">
          Sign Up
        </button>
      </div>
      </div>
    </header>

    

    <section id="products" class="bg-gray-50 pt-44 pb-24 md:pt-28">
      <div class="max-w-7xl mx-auto px-6">
        <div class="text-center mb-16">
          <span class="bg-orange-100 text-orange-700 px-4 py-2 rounded-full text-sm font-semibold">
            One Platform. Everything Connected. 
          </span>

          <h2 class="text-5xl font-bold mt-6">Complete Business Productivity Suite</h2>

          <p class="mt-6 text-xl text-gray-600 max-w-4xl mx-auto">
            Transform your business with AI-powered forms, secure cloud storage,
            knowledge management, scheduling, field service solutions, and role management.
          </p>
        </div>

        <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          <div
            *ngFor="let product of products"
            class="bg-white p-8 rounded-3xl border hover:shadow-xl transition cursor-pointer"
            role="button"
            tabindex="0"
            (click)="onProductCardClick(product)"
            (keydown.enter)="onProductCardClick(product)"
            (keydown.space)="onProductCardClick(product); $event.preventDefault()">
            <div class="text-5xl">
              <mat-icon [style.color]="product.iconColor" style="font-size:48px;width:48px;height:48px;line-height:48px;">{{ product.icon }}</mat-icon>
            </div>
            <h3 class="text-2xl font-bold mt-4">{{ product.title }}</h3>
            <p class="mt-3 text-gray-600">{{ product.description }}</p>
          </div>
        </div>
      </div>
    </section>

    <div *ngIf="showProductInfoPopup && selectedProduct"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      (click)="closeProductInfoPopup()">
      <div class="relative w-full max-w-3xl overflow-hidden rounded-3xl border border-orange-200 bg-white shadow-[0_30px_90px_rgba(15,23,42,0.35)]"
        (click)="$event.stopPropagation()">
        <div class="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-orange-300/40 blur-2xl"></div>
        <div class="pointer-events-none absolute -bottom-16 -left-14 h-40 w-40 rounded-full bg-cyan-300/40 blur-2xl"></div>

        <div class="relative border-b border-orange-100 bg-linear-to-r from-orange-50 via-amber-50 to-cyan-50 px-6 py-5">
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-start gap-4">
              <div class="flex h-14 w-14 items-center justify-center rounded-2xl border border-orange-200 bg-white text-3xl shadow-sm">
                <mat-icon [style.color]="selectedProduct.iconColor" style="font-size:32px;width:32px;height:32px;line-height:32px;">{{ selectedProduct.icon }}</mat-icon>
              </div>
              <div>
                <h3 class="text-2xl font-extrabold tracking-tight text-slate-900">{{ selectedProduct.title }}</h3>
                <p class="mt-1 text-sm text-slate-600">{{ selectedProduct.description }}</p>
                <span class="mt-2 inline-flex rounded-full border border-orange-200 bg-orange-100 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-orange-700">
                  LiveGen Module Overview
                </span>
              </div>
            </div>
            <button type="button" (click)="closeProductInfoPopup()"
              class="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100">
              Close
            </button>
          </div>
        </div>

        <div class="relative px-6 py-5">
          <h4 class="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-orange-600">Tool Information</h4>
          <div class="grid gap-3 md:grid-cols-2">
            <div *ngFor="let line of selectedProduct.highlights || []"
              class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-700 shadow-sm">
              <div class="flex items-start gap-2">
                <span class="mt-1 inline-block h-2 w-2 shrink-0 rounded-full bg-orange-500"></span>
                <span>{{ line }}</span>
              </div>
            </div>
          </div>
        </div>

        <div class="relative flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-3">
          <p class="text-xs text-slate-500">Explore this capability in the LiveGen ecosystem.</p>
          <button type="button" (click)="closeProductInfoPopup()"
            class="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700">
            Got It
          </button>
        </div>
      </div>
    </div>

    <!-- About -->
<section id="about" class="py-12 bg-white border-t">
  <div class="max-w-6xl mx-auto px-6 text-center">

    <span class="inline-block px-4 py-2 bg-orange-100 text-orange-600 rounded-full text-sm font-semibold">
      About LiveGen
    </span>

    <h2 class="mt-6 text-4xl md:text-5xl font-bold text-gray-900">
      About LiveGen  
    </h2>

    <p class="mt-6 text-lg text-gray-600 leading-8 max-w-4xl mx-auto">
      LiveGen delivers next-generation business productivity
      solutions that help organizations digitize, automate, and streamline their
      operations. Our platform includes AI Form Builder, Dynamic Forms, Cloud Storage,
      Knowledge Hub, Schedule Management, Mobile Workforce Solutions, PDF Reporting,
      Role Management, Workflow Automation, and enterprise-grade security-all in one
      integrated platform.
    </p>

  </div>
</section>

<!-- Footer -->
<footer class="bg-slate-900 text-white">
  <div class="max-w-7xl mx-auto px-6 py-10">

    <!-- India Data Center Notice -->
    <div class="bg-cyan-50 border border-cyan-200 rounded-xl px-4 py-3 text-center mb-8">
     <p class="text-sm font-medium text-cyan-800">
      <span class="inline-flex items-center gap-1"><mat-icon style="font-size:16px;width:16px;height:16px;line-height:16px;">verified_user</mat-icon> LiveGen securely hosts all customer data on our self-managed infrastructure located in India.</span>
     </p>
    </div>

    <!-- Company -->
    <div class="text-center">
      <h3 class="text-2xl font-bold">
        LiveGen 
      </h3>

      <p class="mt-3 text-slate-300 max-w-3xl mx-auto">
        Build Forms. Automate Processes. Transform Businesses.
      </p>

     <div class="mt-6 flex flex-col items-center gap-3 text-gray-300 text-sm">

      <!-- Email -->
      <div class="flex items-center gap-2">
        
         
         <svg class="w-5 h-5 text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"
            d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
         <a href="mailto:support@livegentechnologies.com"
          class="text-orange-400 hover:text-orange-300 transition">
          support&#64;livegentechnologies.com
        </a>
         <!-- &nbsp;&nbsp;
        <svg class="w-5 h-5 text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"
            d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>

        <a href="mailto:support@livegentechnologies.com"
          class="text-orange-400 hover:text-orange-300 transition">
          support&#64;livegentechnologies.com
        </a> -->
      </div>

      <!-- Phone -->
      <div class="flex items-center gap-2">
        <svg class="w-5 h-5 text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"
            d="M3 5a2 2 0 012-2h3.28a1 1 0 01.95.68l1.5 4.5a1 1 0 01-.5 1.21l-2.2 1.1a16 16 0 007.98 7.98l1.1-2.2a1 1 0 011.21-.5l4.5 1.5a1 1 0 01.68.95V19a2 2 0 01-2 2h-1C10.16 21 3 13.84 3 5V5z" />
        </svg>

        <a href="tel:+919975263368"
          class="text-orange-400 hover:text-orange-300 transition">
          +91 99752 63368
        </a>
      </div>

      <!-- Address -->
      <div class="flex items-center gap-2 text-center">
        <svg class="w-5 h-5 text-orange-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"
            d="M17.657 16.657L13.414 20.9a2 2 0 01-2.828 0l-4.243-4.243a8 8 0 1111.314 0z" />
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"
            d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>

        <span>
          104, Aryanandi Nagar, Vasant Vihar Street, Puna Naka, Solapur - 413001, Maharashtra, India 
        </span>
      </div>

    </div>

      <div class="mt-8 border-t border-slate-700 pt-6">
        <p class="text-sm text-slate-400">
          &copy; 2026 <strong> LiveGen </strong> All Rights Reserved
          Developed by <strong>Sandeep Kulkarni</strong> | <strong> https://livegentechnologies.com</strong>
        </p>
      </div>

    </div>

  </div>
</footer>
   
    
  `,
  styles: [
    `
      :host {
        display: block;
      }
    `,
  ],
})
export class HomeComponent {
  private readonly demoCredentials = {
    email: 'demouser@livegentechnologies.com',
    password: 'demouser'
  };

  showProductInfoPopup = false;
  selectedProduct: ProductCard | null = null;

  constructor(private router: Router, private cdr: ChangeDetectorRef) {}

  onProductCardClick(product: ProductCard): void {
    if (product.route) {
      this.router.navigate([product.route]);
      return;
    }

    this.selectedProduct = product;
    this.showProductInfoPopup = true;
    this.cdr.detectChanges();
  }

  closeProductInfoPopup(): void {
    this.showProductInfoPopup = false;
    this.selectedProduct = null;
    this.cdr.detectChanges();
  }

  startFreeTrial(): void {
    sessionStorage.setItem('demo_login_credentials', JSON.stringify(this.demoCredentials));
    this.router.navigate(['/login'], {
      queryParams: {
        returnUrl: '/dashboard',
        demo: '1'
      }
    });
  }

 readonly products: ProductCard[] = [
  {
    icon: 'smart_toy',
    iconColor: '#f97316',
    title: 'LiveGen AI Form Builder',
    description: 'Create intelligent forms instantly using AI-powered prompts.',
    highlights: [
      'Generate complete forms from natural-language prompts.',
      'Auto-create field labels, validation rules, and sections.',
      'Accelerate form design for operations, HR, and support teams.'
    ]
  },
  {
    icon: 'description',
    iconColor: '#2563eb',
    title: 'LiveGen Forms',
    description: 'Build dynamic forms with workflows, approvals, and validations.',
    highlights: [
      'Create responsive forms with conditional field behavior.',
      'Configure approval stages and validation policies.',
      'Track submission status and change history.'
    ]
  },
  {
    icon: 'build',
    iconColor: '#7c3aed',
    title: 'Field Service Forms',
    description: 'Design mobile-ready forms for inspections, maintenance, audits, and service requests.',
    highlights: [
      'Capture field data with image, signature, and GPS support.',
      'Use checklist-driven templates for site operations.',
      'Standardize audit and service reporting across teams.'
    ]
  },
  {
    icon: 'phone_android',
    iconColor: '#0891b2',
    title: 'Mobile Workforce',
    description: 'Access forms, jobs, and reports from any mobile device-even while working in the field.',
    highlights: [
      'Mobile-first UI for technicians and remote teams.',
      'View assigned jobs, forms, and status updates.',
      'Reduce delays with instant data sync.'
    ]
  },
  {
    icon: 'work',
    iconColor: '#0d9488',
    title: 'Job Board',
    description: 'Create field service jobs, assign work orders, and capture data using mobile forms.',
    highlights: [
      'Create and assign work orders quickly.',
      'Track progress by owner, priority, and due date.',
      'Integrate job execution with field form submissions.'
    ]
  },
  {
    icon: 'upload_file',
    iconColor: '#ea580c',
    title: 'Bulk Upload',
    description: 'Import thousands of records from Excel and CSV files.',
    highlights: [
      'Map spreadsheet columns to form fields in minutes.',
      'Perform high-volume imports with validation checks.',
      'Reduce manual data entry effort and errors.'
    ]
  },
  {
    icon: 'account_tree',
    iconColor: '#4f46e5',
    title: 'Workflow Automation',
    description: 'Automate business processes with approvals, notifications, and task routing.',
    highlights: [
      'Define rule-based transitions and task assignments.',
      'Send automated notifications and reminders.',
      'Improve turnaround time for business processes.'
    ]
  },
  {
    icon: 'picture_as_pdf',
    iconColor: '#dc2626',
    title: 'PDF Reports',
    description: 'Generate professional PDF reports automatically from form submissions.',
    highlights: [
      'Produce downloadable reports from captured form data.',
      'Use branded templates for consistent reporting.',
      'Share reports with teams and clients quickly.'
    ]
  },
  {
    icon: 'lock',
    iconColor: '#0f766e',
    title: 'LiveGen Vault',
    description: 'Secure cloud storage with AES encryption and enterprise document management.',
    highlights: [
      'Store files securely with controlled access.',
      'Apply document metadata, versioning, and tagging.',
      'Support enterprise-grade storage governance.'
    ]
  },
  {
    icon: 'library_books',
    iconColor: '#1d4ed8',
    title: 'Knowledge Hub',
    description: 'Centralize documents, SOPs, manuals, and organizational knowledge.',
    highlights: [
      'Maintain a searchable repository of internal knowledge.',
      'Organize SOPs, policies, and training material.',
      'Promote collaboration with shared documentation.'
    ]
  },
  {
    icon: 'sticky_note_2',
    iconColor: '#ca8a04',
    title: 'Sticky Notes',
    description: 'Create secure personal and team notes with AES encryption.',
    highlights: [
      'Capture quick reminders and operational notes.',
      'Share contextual notes with team members.',
      'Keep sensitive notes protected and organized.'
    ]
  },
  {
    icon: 'brush',
    iconColor: '#db2777',
    title: 'Whiteboard',
    description: 'Collaborate in real-time with drawing, shapes, comments, and exports.',
    highlights: [
      'Brainstorm visually with live collaboration tools.',
      'Use drawings, comments, and attachments in one board.',
      'Export board content to share outcomes.'
    ]
  },
  {
    icon: 'event',
    iconColor: '#7c3aed',
    title: 'Schedule Manager',
    description: 'Manage appointments, meetings, tasks, and business activities.',
    highlights: [
      'Plan tasks and meetings with calendar views.',
      'Track due items and team availability.',
      'Coordinate operations with timeline visibility.'
    ]
  },
  {
    icon: 'manage_accounts',
    iconColor: '#2563eb',
    title: 'Role Management',
    description: 'Control user roles, permissions, and access across forms and modules.',
    highlights: [
      'Define role-based access by module and feature.',
      'Manage user permissions centrally.',
      'Strengthen platform security and governance.'
    ]
  },
  {
    icon: 'construction',
    iconColor: '#475569',
    title: 'LiveGen Developer Tools',
    description: 'Access 30 developer utilities across JSON, SQL, Encoding, Date/Time, Web, and more.',
    route: '/developer-tools',
    highlights: [
      'Includes formatter, validator, encoder, and converter tools.',
      'Offers advanced SQL builder and regex helper presets.',
      'Provides quick utilities for everyday developer workflows.'
    ]
  },
];
}

