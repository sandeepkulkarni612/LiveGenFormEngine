import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { LanguageService } from '../../services/Language.service';

interface QuickActionItem {
  label: string;
  description: string;
  icon: string;
  route: string;
}

interface QuickActionGroup {
  name: string;
  icon: string;
  isExpanded: boolean;
  items: QuickActionItem[];
}

@Component({
  selector: 'app-quick-links',
  standalone: true,
  imports: [CommonModule, RouterModule, MatIconModule],
  template: `
    <div class="overflow-x-auto">
    <div class="flex gap-4 p-3 min-w-max">

        <section
            *ngFor="let group of actionGroups"
            class="w-80 rounded-xl border text-white border-slate-700 bg-slate-800 flex-shrink-0">
            <button  type="button"
                (click)="toggleGroup(group)"
                class="w-full flex items-center justify-between px-4 py-3 hover:bg-slate-700">

                <div class="flex items-center gap-2">
                    <mat-icon>{{ group.icon }}</mat-icon>
                    <span>{{ languageService.translateDynamicText(group.name) }}</span>

                    <span
                        class="rounded-full bg-slate-700 px-2 text-xs">
                        {{ group.items.length }}
                    </span>
                </div>

                <mat-icon
                    [style.transform]="group.isExpanded ? 'rotate(90deg)' : 'rotate(0deg)'">
                    chevron_right
                </mat-icon>

            </button>

            <div *ngIf="group.isExpanded" class="p-3 space-y-2">
                <a  *ngFor="let item of group.items"
                    [routerLink]="item.route"
                    class="flex gap-3 rounded-lg p-2 bg-slate-900 border border-slate-700">
                    <span
                        class="h-9 w-9 flex items-center justify-center rounded-lg bg-slate-700">
                    <mat-icon style="font-size:18px;width:18px;height:18px;line-height:18px;">{{ item.icon }}</mat-icon>
                    </span>
                    <div>
                        <div class="font-semibold">{{ languageService.translateDynamicText(item.label) }}</div>
                        <div class="text-xs text-slate-400">
                            {{ languageService.translateDynamicText(item.description) }}
                        </div>
                    </div>
                </a>
            </div>
        </section>
    </div>
</div>
  `,
  styles: []
})
export class QuickLinksComponent {
  constructor(readonly languageService: LanguageService) {}

  actionGroups: QuickActionGroup[] = [
    {
      name: 'Core',
      icon: 'dashboard',
      isExpanded: true,
      items: [
        {
          label: 'Dashboard',
          description: 'Open the main overview page',
          icon: 'dashboard',
          route: '/dashboard'
        }
      ]
    },
    {
      name: 'Form Management',
      icon: 'description',
      isExpanded: true,
      items: [
        {
          label: 'Create Form',
          description: 'Build a new form design',
          icon: 'post_add',
          route: '/dashboard/create-form'
        },
        {
          label: 'AI Form Builder',
          description: 'Generate forms from prompts',
          icon: 'auto_awesome',
          route: '/dashboard/ai-form-builder'
        },
        {
          label: 'Livegen AI Trainer',
          description: 'Review generated forms and save approved examples',
          icon: 'model_training',
          route: '/dashboard/livegen-ai-trainer'
        },
        {
          label: 'Form Setting',
          description: 'Configure form behavior',
          icon: 'settings',
          route: '/dashboard/form-setting'
        },
        {
          label: 'Grid Setting',
          description: 'Adjust grid layouts',
          icon: 'table_chart',
          route: '/dashboard/grid-setting'
        },
        {
          label: 'Sample Forms',
          description: 'Browse 25 field service form templates',
          icon: 'inventory_2',
          route: '/dashboard/sample-forms'
        },
        {
          label: 'Bulk Upload',
          description: 'Import spreadsheet data',
          icon: 'upload_file',
          route: '/dashboard/bulk-upload'
        }
      ]
    },
    {
      name: 'Approval workflow',
      icon: 'fact_check',
      isExpanded: true,
      items: [
        {
          label: 'Approval setup',
          description: 'Choose reviewers and configure approval stages',
          icon: 'rule',
          route: '/dashboard/approval-workflow/setup'
        },
        {
          label: 'Review requests',
          description: 'Review submissions assigned to you',
          icon: 'rate_review',
          route: '/dashboard/approval-workflow/review-requests'
        }
      ]
    },
    {
      name: 'Document & Storage',
      icon: 'folder',
      isExpanded: true,
      items: [
        {
          label: 'LiveGen Vault',
          description: 'Secure file storage',
          icon: 'lock',
          route: '/dashboard/cloud-drive'
        },
        {
          label: 'Sticky Notes',
          description: 'Capture quick notes',
          icon: 'sticky_note_2',
          route: '/dashboard/sticky-notes'
        },
        {
          label: 'Whiteboard',
          description: 'Collaborate visually',
          icon: 'brush',
          route: '/dashboard/whiteboard'
        }
      ]
    },
    {
      name: 'People & Access',
      icon: 'manage_accounts',
      isExpanded: true,
      items: [
        {
          label: 'Role Management',
          description: 'Manage roles and permissions',
          icon: 'manage_accounts',
          route: '/dashboard/role-management'
        },
        {
          label: 'User Role Assignments',
          description: 'Assign roles to users',
          icon: 'sync',
          route: '/dashboard/role-management/user-role-assignments'
        },
        {
          label: 'Form Permission',
          description: 'Control access to forms',
          icon: 'security',
          route: '/dashboard/role-management/form-permission'
        },
        {
          label: 'Mobile Users',
          description: 'Register mobile users',
          icon: 'phone_android',
          route: '/dashboard/mobile-user-registration'
        },
        {
          label: 'Portal Users',
          description: 'Create portal users',
          icon: 'language',
          route: '/dashboard/portal-user-creation'
        }
      ]
    },
    {
      name: 'Planning & Support',
      icon: 'event',
      isExpanded: true,
      items: [
        {
          label: 'Job Board',
          description: 'View job and work items',
          icon: 'work',
          route: '/dashboard/job-board'
        },
        {
          label: 'Schedule Manager',
          description: 'Plan events and meetings',
          icon: 'event',
          route: '/dashboard/calendar-event-management'
        },
        {
          label: 'Live Meetings',
          description: 'Open collaboration sessions',
          icon: 'video_call',
          route: '/dashboard/live-meetings'
        },
        {
          label: 'Knowledge Hub',
          description: 'Browse knowledge resources',
          icon: 'library_books',
          route: '/dashboard/knowledge-hub'
        },
        {
          label: 'Form Coach',
          description: 'Read support docs',
          icon: 'help_center',
          route: '/dashboard/application-help'
        }
      ]
    }
  ];

  toggleGroup(group: QuickActionGroup): void {
    group.isExpanded = !group.isExpanded;
  }
}
