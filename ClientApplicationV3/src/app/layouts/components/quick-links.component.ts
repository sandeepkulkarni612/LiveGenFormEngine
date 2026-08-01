import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { RouterModule } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';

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
                    <span>{{ group.name }}</span>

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
                        {{ item.icon }}
                    </span>
                    <div>
                        <div class="font-semibold">{{ item.label }}</div>
                        <div class="text-xs text-slate-400">
                            {{ item.description }}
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
  actionGroups: QuickActionGroup[] = [
    {
      name: 'Core',
      icon: 'dashboard',
      isExpanded: true,
      items: [
        {
          label: 'Dashboard',
          description: 'Open the main overview page',
          icon: '🏠',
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
          icon: '➕',
          route: '/dashboard/create-form'
        },
        {
          label: 'AI Form Builder',
          description: 'Generate forms from prompts',
          icon: '✨',
          route: '/dashboard/ai-form-builder'
        },
        {
          label: 'Form Setting',
          description: 'Configure form behavior',
          icon: '⚙️',
          route: '/dashboard/form-setting'
        },
        {
          label: 'Grid Setting',
          description: 'Adjust grid layouts',
          icon: '▦',
          route: '/dashboard/grid-setting'
        },
        {
          label: 'Bulk Upload',
          description: 'Import spreadsheet data',
          icon: '📤',
          route: '/dashboard/bulk-upload'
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
          icon: '🔐',
          route: '/dashboard/cloud-drive'
        },
        {
          label: 'Sticky Notes',
          description: 'Capture quick notes',
          icon: '📌',
          route: '/dashboard/sticky-notes'
        },
        {
          label: 'Whiteboard',
          description: 'Collaborate visually',
          icon: '🧠',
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
          icon: '👥',
          route: '/dashboard/role-management'
        },
        {
          label: 'User Role Assignments',
          description: 'Assign roles to users',
          icon: '🔁',
          route: '/dashboard/role-management/user-role-assignments'
        },
        {
          label: 'Form Permission',
          description: 'Control access to forms',
          icon: '🛡️',
          route: '/dashboard/role-management/form-permission'
        },
        {
          label: 'Mobile Users',
          description: 'Register mobile users',
          icon: '📱',
          route: '/dashboard/mobile-user-registration'
        },
        {
          label: 'Portal Users',
          description: 'Create portal users',
          icon: '🌐',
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
          icon: '🧰',
          route: '/dashboard/job-board'
        },
        {
          label: 'Schedule Manager',
          description: 'Plan events and meetings',
          icon: '📅',
          route: '/dashboard/calendar-event-management'
        },
        {
          label: 'Live Meetings',
          description: 'Open collaboration sessions',
          icon: '🎥',
          route: '/dashboard/live-meetings'
        },
        {
          label: 'Knowledge Hub',
          description: 'Browse knowledge resources',
          icon: '📚',
          route: '/dashboard/knowledge-hub'
        },
        {
          label: 'Application Help',
          description: 'Read support docs',
          icon: '❓',
          route: '/dashboard/application-help'
        }
      ]
    }
  ];

  toggleGroup(group: QuickActionGroup): void {
    group.isExpanded = !group.isExpanded;
  }
}
