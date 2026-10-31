import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { PageTitleService } from '../../services/PageTitle.service';

interface HelpGuide {
  id: string;
  title: string;
  icon: string;
  summary: string;
  steps: string[];
  tips: string[];
  category: string;
}

@Component({
  selector: 'app-application-help',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  template: `
    <div class="h-[calc(90vh-25px)] overflow-auto rounded-xl border border-slate-200 bg-linear-to-br from-slate-50 via-white to-teal-50 p-4 shadow">
      <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div class="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <!-- <div class="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-teal-700">
              <mat-icon style="font-size:14px;width:14px;height:14px;line-height:14px;">help_center</mat-icon>
              Application Help
            </div> -->
            <h1 class="mt-1 text-2xl font-bold text-slate-900">How-To Guides and SOPs</h1>
            <p class="mt-1 text-sm text-slate-600">Step-by-step platform usage instructions for teams and admins.</p>
          </div>

          <div class="flex items-center gap-2">
            <select
              [(ngModel)]="selectedCategory"
              class="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-teal-400 focus:outline-none">
              <option value="ALL">All Categories</option>
              <option *ngFor="let category of categories" [value]="category">{{ category }}</option>
            </select>
            <input
              [(ngModel)]="searchText"
              type="text"
              placeholder="Search help..."
              class="h-9 w-52 rounded-lg border border-slate-300 px-3 text-sm focus:border-teal-400 focus:outline-none" />
          </div>
        </div>
      </section>

      <section class="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
        <article *ngFor="let guide of filteredGuides" class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div class="flex items-start gap-3">
            <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
              <mat-icon>{{ guide.icon }}</mat-icon>
            </div>
            <div class="min-w-0">
              <div class="inline-flex rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                {{ guide.category }}
              </div>
              <h2 class="mt-2 text-base font-semibold text-slate-900">{{ guide.title }}</h2>
              <p class="mt-1 text-sm text-slate-600">{{ guide.summary }}</p>
            </div>
          </div>

          <div class="mt-4">
            <div class="text-xs font-semibold uppercase tracking-wide text-slate-500">Steps</div>
            <ol class="mt-2 space-y-2 text-sm text-slate-700">
              <li *ngFor="let step of guide.steps; let idx = index" class="flex gap-2">
                <span class="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[11px] font-bold text-slate-700">{{ idx + 1 }}</span>
                <span>{{ step }}</span>
              </li>
            </ol>
          </div>

          <div class="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
            <div class="text-xs font-semibold uppercase tracking-wide text-amber-700">Tips</div>
            <ul class="mt-2 space-y-1 text-sm text-amber-900">
              <li *ngFor="let tip of guide.tips" class="flex gap-2">
                <mat-icon style="font-size:14px;width:14px;height:14px;line-height:14px;" class="mt-0.5 text-amber-600">lightbulb</mat-icon>
                <span>{{ tip }}</span>
              </li>
            </ul>
          </div>
        </article>

        <div *ngIf="filteredGuides.length === 0" class="col-span-full rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">
          No help guides found.
        </div>
      </section>
    </div>
  `
})
export class ApplicationHelpComponent implements OnInit {
  searchText = '';
  selectedCategory = 'ALL';

  readonly guides: HelpGuide[] = [
    {
      id: 'create-form',
      title: 'How to Create a Form',
      icon: 'post_add',
      category: 'Forms',
      summary: 'Create forms quickly using drag and drop controls and validation rules.',
      steps: [
        'Go to AI Form Builder or Create Form from sidebar.',
        'Add fields like text input, dropdown, date, and checkbox.',
        'Set required flags, labels, and default values.',
        'Save and verify the form from form grid.'
      ],
      tips: [
        'Keep field names readable for report exports.',
        'Test required-field behavior before publishing to users.'
      ]
    },
    {
      id: 'grid-columns',
      title: 'How to Show or Hide Grid Columns',
      icon: 'view_column',
      category: 'Grid Settings',
      summary: 'Control form grid visibility by enabling only useful columns.',
      steps: [
        'Open target form and go to Grid Settings.',
        'Find the columns list and toggle visible/hidden state.',
        'Save settings and refresh the grid page.',
        'Confirm only required columns are shown to users.'
      ],
      tips: [
        'Hide technical/internal columns from business users.',
        'Too many visible columns reduce readability on small screens.'
      ]
    },
    {
      id: 'mobile-user',
      title: 'How to Add a Mobile User',
      icon: 'phone_android',
      category: 'Mobile Users',
      summary: 'Register users for mobile app access and assign relevant permissions.',
      steps: [
        'Open Mobile User Registration in settings.',
        'Fill user details like name, mobile, email, and role.',
        'Assign forms or scope to the user profile.',
        'Save user and share login details securely.'
      ],
      tips: [
        'Verify role permissions before activation.',
        'Run one mobile login test after creating the account.'
      ]
    },
    {
      id: 'schedule-manager',
      title: 'How to Use Schedule Manager',
      icon: 'event',
      category: 'Schedule Manager',
      summary: 'Create recurring or one-time events and manage reminders clearly.',
      steps: [
        'Open Schedule Manager from sidebar tools.',
        'Pick a date and create event with title and timings.',
        'Use repeat options for daily/weekly/monthly/yearly reminders.',
        'Review upcoming panel and update/delete when needed.'
      ],
      tips: [
        'Use all-day only when exact time is not required.',
        'Set clear colors to classify event types quickly.'
      ]
    }
  ];

  constructor(private pageTitleService: PageTitleService) {}

  ngOnInit(): void {
    this.pageTitleService.setTitle('Application Help');
  }

  get categories(): string[] {
    return Array.from(new Set(this.guides.map((guide) => guide.category))).sort((a, b) => a.localeCompare(b));
  }

  get filteredGuides(): HelpGuide[] {
    const q = this.searchText.trim().toLowerCase();
    return this.guides.filter((guide) => {
      const matchCategory = this.selectedCategory === 'ALL' || guide.category === this.selectedCategory;
      if (!matchCategory) {
        return false;
      }

      if (!q) {
        return true;
      }

      const haystack = `${guide.title} ${guide.summary} ${guide.steps.join(' ')} ${guide.tips.join(' ')}`.toLowerCase();
      return haystack.includes(q);
    });
  }
}
