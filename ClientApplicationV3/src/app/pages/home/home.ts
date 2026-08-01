import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <header class="fixed top-0 w-full bg-white/90 backdrop-blur border-b z-50">
      <div class="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <div class="w-25 h-10 bg-linear-to-r from-orange-500 to-amber-500 flex items-center justify-center text-white font-bold text-xl">
            <img src="/Site.png" alt="Logo" class="w-30 h-25 object-cover" />
          </div>
          <!-- <div class="w-12 h-12 rounded-xl  from-orange-500 to-amber-500 flex items-center justify-center shadow-md">
            <span class="text-orange-500 font-extrabold text-xl tracking-wide">LG</span>
          </div> -->
          <div>
            <h1 class="font-bold text-3xl">LiveGen</h1>
            <!-- <p class="text-md text-gray-500">Technologies Pvt. Ltd.</p> -->
             <p class="text-md text-gray-500 text-center">Technologies</p>
          </div>
           <span class="h-5 w-px bg-gray-300"></span>
           <span class="text-sm font-semibold text-orange-500 uppercase tracking-wide">AI-Powered No-Code Business Automation Platform</span>
        </div>  

      <div class="flex items-center gap-4">
           <!-- Right Buttons -->
          <div class="flex items-center gap-3">      
            <a href="/Watch_Demo.mp4"
              class="px-5 py-2.5 rounded-lg border border-orange-500 text-orange-500 font-semibold hover:bg-orange-50 transition flex items-center gap-2">
              ▶ Watch Demo
            </a>

            <button
              type="button"
              (click)="startFreeTrial()"
              class="px-5 py-2.5 rounded-lg border border-gray-300 hover:bg-gray-100 font-semibold">
              🚀 Start Free Trial
            </button>
          </div>
        
        <button
          routerLink="/login"
          type="button"
          class="px-5 py-2.5 rounded-lg border border-gray-300 hover:bg-gray-100 font-semibold">
          Sign In 
        </button>
        <button
          routerLink="/register"
          type="button"
          class="bg-orange-500 hover:bg-orange-600 text-white px-5 py-2 rounded-lg font-semibold">
          Sign Up
        </button>
        </div>
      </div>
    </header>

    

    <section id="products" class="pt-28 pb-24 bg-gray-50">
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
          <div *ngFor="let product of products" class="bg-white p-8 rounded-3xl border hover:shadow-xl transition">
            <div class="text-5xl">{{ product.icon }}</div>
            <h3 class="text-2xl font-bold mt-4">{{ product.title }}</h3>
            <p class="mt-3 text-gray-600">{{ product.description }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- About -->
<section id="about" class="py-12 bg-white border-t">
  <div class="max-w-6xl mx-auto px-6 text-center">

    <span class="inline-block px-4 py-2 bg-orange-100 text-orange-600 rounded-full text-sm font-semibold">
      About LiveGen
    </span>

    <h2 class="mt-6 text-4xl md:text-5xl font-bold text-gray-900">
      About LiveGen Technologies 
    </h2>

    <p class="mt-6 text-lg text-gray-600 leading-8 max-w-4xl mx-auto">
      LiveGen Technologies delivers next-generation business productivity
      solutions that help organizations digitize, automate, and streamline their
      operations. Our platform includes AI Form Builder, Dynamic Forms, Cloud Storage,
      Knowledge Hub, Schedule Management, Mobile Workforce Solutions, PDF Reporting,
      Role Management, Workflow Automation, and enterprise-grade security—all in one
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
      🇮🇳 LiveGen securely hosts all customer data on our self-managed infrastructure located in India.
     </p>
    </div>

    <!-- Company -->
    <div class="text-center">
      <h3 class="text-2xl font-bold">
        LiveGen Technologies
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
          support&#64;livegentechnologies.com, support&#64;livegenformengine.com
        </a>
         <!-- &nbsp;&nbsp;
        <svg class="w-5 h-5 text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"
            d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>

        <a href="mailto:support@livegentechnologies.com"
          class="text-orange-400 hover:text-orange-300 transition">
          support&#64;livegenformengine.com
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
          104, Vasant Vihar Street, Puna Naka, Solapur - 413001, Maharashtra, India 
        </span>
      </div>

    </div>

      <div class="mt-8 border-t border-slate-700 pt-6">
        <p class="text-sm text-slate-400">
          © 2026 <strong>LiveGen Technologies</strong> |
          Designed & Developed by <strong>Sandeep Kulkarni</strong>.
          All Rights Reserved.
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
    email: 'demouser@livegenformengine.com',
    password: 'demouser'
  };

  constructor(private router: Router) {}

  startFreeTrial(): void {
    sessionStorage.setItem('demo_login_credentials', JSON.stringify(this.demoCredentials));
    this.router.navigate(['/login'], {
      queryParams: {
        returnUrl: '/dashboard',
        demo: '1'
      }
    });
  }

 readonly products = [
  {
    icon: '🚀',
    title: 'LiveGen AI Form Builder',
    description: 'Create intelligent forms instantly using AI-powered prompts.',
  },
  {
    icon: '📝',
    title: 'LiveGen Forms',
    description: 'Build dynamic forms with workflows, approvals, and validations.',
  },
  {
    icon: '🛠️',
    title: 'Field Service Forms',
    description: 'Design mobile-ready forms for inspections, maintenance, audits, and service requests.',
  },
  {
    icon: '📱',
    title: 'Mobile Workforce',
    description: 'Access forms, jobs, and reports from any mobile device—even while working in the field.',
  },
  {
    icon: '🛠️',
    title: 'Job Bard',
    description: 'Create field service jobs, assign work orders, and capture data using mobile forms.',
  },
  {
    icon: '📤',
    title: 'Bulk Upload',
    description: 'Import thousands of records from Excel and CSV files.',
  },
  {
    icon: '⚡',
    title: 'Workflow Automation',
    description: 'Automate business processes with approvals, notifications, and task routing.',
  },
  {
    icon: '📄',
    title: 'PDF Reports',
    description: 'Generate professional PDF reports automatically from form submissions.',
  },
  {
    icon: '🔐',
    title: 'LiveGen Vault',
    description: 'Secure cloud storage with AES encryption and enterprise document management.',
  },
  {
    icon: '📚',
    title: 'Knowledge Hub',
    description: 'Centralize documents, SOPs, manuals, and organizational knowledge.',
  },
  {
    icon: '📌',
    title: 'Sticky Notes',
    description: 'Create secure personal and team notes with AES encryption.',
  },
  {
    icon: '🧠',
    title: 'Whiteboard',
    description: 'Collaborate in real-time with drawing, shapes, comments, and exports.',
  },
  {
    icon: '📅',
    title: 'Schedule Manager',
    description: 'Manage appointments, meetings, tasks, and business activities.',
  },
  {
    icon: '👥',
    title: 'Role Management',
    description: 'Control user roles, permissions, and access across forms and modules.',
  },
];
}
