import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { RoleService } from '../../../services/Role.service';
import { ToastrNotificationService } from '../../../services/ToastrNotification.service';
import { PageTitleService } from '../../../services/PageTitle.service';
import { RoleItem, UserItem } from './role-management.models';

@Component({
  selector: 'app-user-role-assignments',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  template: `
<div class="bg-white rounded-xl shadow overflow-hidden">
  <div class="flex justify-between items-center mb-4 mr-4 px-2 pt-3">
    <div class="flex items-center space-x-2 ml-4 mt-1">
      <label for="userSearch" class="text-gray-700 font-medium">Filter:</label>
      <input
        id="userSearch"
        type="text"
        [(ngModel)]="userSearch"
        (ngModelChange)="applyUserFilter()"
        placeholder="Search name/email..."
        class="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm" />
      <button *ngIf="userSearch" (click)="clearUserFilter()" class="px-3 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition" title="Clear filter">
        Clear
      </button>
    </div>
    <button (click)="loadUsers()" type="button" class="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full mt-1">
      Refresh
    </button>
  </div>

  <div class="overflow-y-auto max-h-[76vh]" style="scrollbar-width: thin;">
    <table class="min-w-full bg-white text-start overflow-y-auto text-nowrap text-sm">
      <thead class="bg-[#3f4d67] text-white">
        <tr>
          <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Sr.</th>
          <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Name</th>
          <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Email</th>
          <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Current Role</th>
          <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">Assign Role</th>
        </tr>
      </thead>
      <tbody>
        <tr *ngIf="isLoadingUsers">
          <td colspan="5" class="px-4 py-4 text-center text-slate-500 border-b border-gray-300">Loading users...</td>
        </tr>
        <tr *ngIf="!isLoadingUsers && filteredUsers.length === 0">
          <td colspan="5" class="px-4 py-8 text-center text-gray-500 border-b border-gray-300">No users found.</td>
        </tr>
        <tr *ngFor="let user of filteredUsers; let i = index" class="hover:bg-gray-200 text-nowrap">
          <td class="px-4 py-2 border-b border-gray-300 text-gray-500">{{ i + 1 }}</td>
          <td class="px-4 py-2 border-b border-gray-300 font-medium text-gray-800">{{ user.firstName }} {{ user.lastName }}</td>
          <td class="px-4 py-2 border-b border-gray-300 text-gray-600">{{ user.email }}</td>
          <td class="px-4 py-2 border-b border-gray-300">
            <span *ngIf="user.roleName" class="px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-700">
              {{ user.roleName }}
            </span>
            <span *ngIf="!user.roleName" class="text-gray-400 text-xs">No role</span>
          </td>
          <td class="px-4 py-2 border-b border-gray-300">
            <div class="flex items-center gap-2">
              <select [(ngModel)]="user.pendingRoleId"
                class="px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm bg-white">
                <option [ngValue]="null">- None -</option>
                <option *ngFor="let r of roles" [ngValue]="r.recordId">{{ r.name }}</option>
              </select>
              <button (click)="assignRole(user)" [disabled]="user.saving"
                class="text-white font-bold py-2 px-4 rounded-full"
                [ngClass]="user.saving ? 'bg-gray-300 cursor-not-allowed' : 'bg-green-500 hover:bg-green-700'">
                {{ user.saving ? '...' : 'Save' }}
              </button>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</div>
  `
})
export class UserRoleAssignmentsSectionComponent implements OnInit {
  roles: RoleItem[] = [];
  users: UserItem[] = [];
  filteredUsers: UserItem[] = [];
  isLoadingUsers = false;
  userSearch = '';

  constructor(
    private roleService: RoleService,
    private toastr: ToastrNotificationService,
    private cdr: ChangeDetectorRef,
    private pageTitleService: PageTitleService
  ) {}

  async ngOnInit(): Promise<void> {
    this.pageTitleService.setTitle('User Role Assignments');
    await this.loadRoles();
    await this.loadUsers();
  }

  private async loadRoles(): Promise<void> {
    try {
      const data = await this.roleService.getAllRoles();
      this.roles = (data || []).map((r: any) => ({
        recordId: r.recordId,
        name: r.name,
        description: r.description || '',
        active: r.active ?? true
      }));
    } catch {
      this.roles = [];
    }
  }

  async loadUsers(): Promise<void> {
    this.isLoadingUsers = true;
    try {
      const data = await this.roleService.getAllUsersWithRoles();
      this.users = (data || []).map((u: any) => ({
        recordId: u.recordId,
        firstName: u.firstName || '',
        lastName: u.lastName || '',
        email: u.email || '',
        roleId: u.roleId || null,
        roleName: u.roleName || '',
        pendingRoleId: u.roleId || null,
        saving: false
      }));
      this.applyUserFilter();
    } catch {
      this.toastr.showError('Failed to load users');
    } finally {
      this.isLoadingUsers = false;
      this.cdr.detectChanges();
    }
  }

  applyUserFilter(): void {
    const query = (this.userSearch || '').trim().toLowerCase();
    if (!query) {
      this.filteredUsers = [...this.users];
      return;
    }

    this.filteredUsers = this.users.filter((user) => {
      const name = `${user.firstName || ''} ${user.lastName || ''}`.trim().toLowerCase();
      const email = (user.email || '').toLowerCase();
      return name.includes(query) || email.includes(query);
    });
  }

  clearUserFilter(): void {
    this.userSearch = '';
    this.applyUserFilter();
  }

  async assignRole(user: UserItem): Promise<void> {
    user.saving = true;
    try {
      await this.roleService.assignRoleToUser(user.recordId, user.pendingRoleId);
      user.roleId = user.pendingRoleId;
      user.roleName = this.roles.find((r) => r.recordId === user.pendingRoleId)?.name ?? '';
      this.users = [...this.users];
      this.applyUserFilter();
      this.toastr.showSuccess(`Role assigned to ${user.firstName} ${user.lastName}. They need to relogin to see the changes.`);
    } catch {
      this.toastr.showError('Failed to assign role');
    } finally {
      user.saving = false;
      this.cdr.detectChanges();
    }
  }
}
