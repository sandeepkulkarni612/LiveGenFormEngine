import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../services/AuthService';
import { EnvService } from '../../services/EnvService';
import { FormCSSService } from '../../services/FormCSS.service';
import { PageTitleService } from '../../services/PageTitle.service';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';
import { WorkflowFieldTrigger, WorkflowStage, WorkflowUser } from './workflow-approvals.models';

@Component({
  selector: 'app-workflow-setup',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <main class="mx-auto w-full space-y-4 p-4">
      <!-- <header>
        <h1 class="text-2xl font-semibold text-slate-800">Set up approvals</h1>
        <p class="mt-1 text-sm text-slate-600">Choose who reviews each form submission and when approval should start.</p>
      </header> -->

      <p *ngIf="errorMessage" class="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{{ errorMessage }}</p>
      <section class="rounded-lg border bg-white p-5 shadow-sm">
        <!-- <h2 class="text-lg font-semibold text-slate-800">Approval set up in four steps</h2> -->
        <ol class="my-4 grid gap-2 text-sm text-slate-600 md:grid-cols-4">
          <li class="rounded bg-slate-50 p-3"><strong>1.</strong> Choose a form.</li>
          <li class="rounded bg-slate-50 p-3"><strong>2.</strong> Turn on approvals.</li>
          <li class="rounded bg-slate-50 p-3"><strong>3.</strong> Choose who should approve it.</li>
          <li class="rounded bg-slate-50 p-3"><strong>4.</strong> Save the setup.</li>
        </ol>
        <label class="block text-sm font-medium text-slate-700 md:max-w-xl">
          Which form needs approval?
          <select [(ngModel)]="selectedFormCode" name="formCode" (ngModelChange)="loadConfiguration()"
                  [disabled]="isSaving"
                  class="mt-1 block w-full rounded border border-slate-300 p-2">
            <option value="">Choose a form</option>
            <option *ngFor="let form of forms" [value]="form.formCode">{{ form.name }}</option>
          </select>
        </label>

        <p *ngIf="selectedFormCode && isLoadingConfiguration" class="mt-4 text-sm text-slate-500">
          Loading approval settings...
        </p>

        <div *ngIf="selectedFormCode && !isLoadingConfiguration" class="mt-6 space-y-6">
          <label class="flex cursor-pointer items-start gap-3 rounded border p-4 text-sm text-slate-700">
            <input type="checkbox" [(ngModel)]="isEnabled" name="isEnabled" class="mt-1">
            <span><strong>Turn on approvals</strong><span class="mt-1 block text-slate-500">Submissions, updates, and deletions can be sent to the reviewers below.</span></span>
          </label>
          <label class="flex cursor-pointer items-start gap-3 text-sm text-slate-700">
            <input type="checkbox" [(ngModel)]="startOnInsert" name="startOnInsert" class="mt-1">
            <span><strong>Ask for approval when someone submits this form</strong><span class="mt-1 block text-slate-500">Controls new records; leave unchecked if approval should start only on updates or an optional field rule.</span></span>
          </label>
          <label class="flex cursor-pointer items-start gap-3 text-sm text-slate-700">
            <input type="checkbox" [(ngModel)]="startOnUpdate" name="startOnUpdate" class="mt-1">
            <span><strong>Ask for approval when someone updates a record</strong><span class="mt-1 block text-slate-500">Every update will create a review request while approvals are enabled.</span></span>
          </label>
          <label class="flex cursor-pointer items-start gap-3 text-sm text-slate-700">
            <input type="checkbox" [(ngModel)]="startOnDelete" name="startOnDelete" class="mt-1">
            <span><strong>Ask for approval when someone deletes a record</strong><span class="mt-1 block text-slate-500">The record stays available until the final reviewer approves deletion.</span></span>
          </label>

          <div class="mb-3 flex items-center justify-between">
            <div>
              <h3 class="font-semibold text-slate-800">Who should approve?</h3>
              <p class="mt-1 text-xs text-slate-500">Reviewers work in order. Any one reviewer can complete each approval.</p>
            </div>
            <button type="button" (click)="addStage()" class="rounded border px-3 py-2 text-sm text-blue-700 hover:bg-blue-50">Add another approval</button>
          </div>
          <div *ngIf="stages.length === 0" class="rounded bg-amber-50 p-4 text-sm text-amber-800">Add at least one reviewer to turn approvals on.</div>
          <div *ngFor="let stage of stages; let i = index" class="mb-3 rounded border p-4">
            <div class="mb-3 flex items-center justify-between">
              <h4 class="font-medium text-slate-800">Approval {{ i + 1 }}<span *ngIf="i > 0" class="font-normal text-slate-500"> · after the previous approval</span></h4>
              <button *ngIf="stages.length > 1" type="button" (click)="removeStage(i)" class="text-sm text-red-700 hover:underline">Remove approval</button>
            </div>
            <p *ngIf="users.length === 0" class="text-sm text-amber-700">No team members found. Add users to your account first.</p>
            <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              <label *ngFor="let user of users" class="flex cursor-pointer items-center gap-2 rounded bg-slate-50 p-3 text-sm text-slate-700">
                <input type="checkbox" [checked]="stage.assigneeEmails.includes(user.email)" (change)="toggleAssignee(stage, user.email, $event)">
                <span>{{ user.displayName }}</span>
              </label>
            </div>
            <p class="mt-2 text-xs text-slate-500">Select one or more people. The first person to respond completes this approval. Set a time limit below if you want a late reminder.</p>
            <label class="mt-3 block max-w-xs text-sm text-slate-700">
              Optional: remind after (hours)
              <input type="number" min="0" max="8760" [(ngModel)]="stage.dueAfterHours" [name]="'stageDue' + i"
                     class="mt-1 w-full rounded border border-slate-300 p-2" placeholder="No reminder">
            </label>
          </div>

          <div class="rounded border">
            <label class="flex cursor-pointer items-center gap-3 p-4 text-sm text-slate-700">
              <input type="checkbox" [(ngModel)]="enableEscalation" name="enableEscalation">
              <span><strong>Remind someone if approval is late</strong><span class="mt-1 block text-slate-500">Optional. Reminders go to one person and do not change who can approve.</span></span>
            </label>
            <label *ngIf="enableEscalation" class="block px-4 pb-4 text-sm text-slate-700">
              Who should receive the reminder?
              <select [(ngModel)]="escalationEmail" name="escalationEmail" class="mt-1 block w-full rounded border border-slate-300 p-2 md:max-w-md">
                <option value="">Choose a team member</option>
                <option *ngFor="let user of users" [value]="user.email">{{ user.displayName }}</option>
              </select>
            </label>
          </div>

          <!-- <details class="rounded border p-4">
            <summary class="cursor-pointer text-sm font-medium text-slate-700">Optional: start approval when a field changes</summary>
            <p class="mt-2 text-xs text-slate-500">Enter the field's unique name and the value that starts approval. This is only needed when approval should not start on every submission.</p>
            <div class="mt-3 flex justify-end">
              <button type="button" (click)="addTrigger()" class="rounded border px-3 py-2 text-sm text-blue-700 hover:bg-blue-50">Add field rule</button>
            </div>
            <div *ngFor="let trigger of triggers; let i = index" class="mt-3 grid gap-3 rounded bg-slate-50 p-3 md:grid-cols-3">
              <label class="text-sm text-slate-700">Field name
                <input [(ngModel)]="trigger.fieldName" [name]="'triggerField' + i" class="mt-1 w-full rounded border p-2" placeholder="Example: status">
              </label>
              <label class="text-sm text-slate-700">When value becomes
                <input [(ngModel)]="trigger.whenValue" [name]="'triggerValue' + i" class="mt-1 w-full rounded border p-2" placeholder="Example: Ready">
              </label>
              <div class="flex items-end gap-2">
                <select [(ngModel)]="trigger.action" [name]="'triggerAction' + i" class="min-w-0 flex-1 rounded border p-2 text-sm">
                  <option value="start_approval">Start approval</option>
                  <option value="notify">Notify people only</option>
                </select>
                <button type="button" (click)="removeTrigger(i)" class="rounded px-2 py-2 text-sm text-red-700 hover:bg-red-50">Remove</button>
              </div>
              <label *ngIf="trigger.action === 'notify'" class="text-sm text-slate-700 md:col-span-3">
                Notify people
                <span *ngFor="let user of users" class="mr-3 inline-flex items-center gap-1">
                  <input type="checkbox" [checked]="trigger.notifyEmails.includes(user.email)" (change)="toggleTriggerRecipient(trigger, user.email, $event)">
                  {{ user.displayName }}
                </span>
              </label>
            </div>
          </details> -->

          <div class="flex items-center justify-between border-t pt-4">
            <span class="text-sm text-slate-500">{{ isEnabled ? 'Approvals will be active after you save.' : 'Turn on approvals above to use this setup.' }}</span>
            <button type="button" [disabled]="isSaving || (isEnabled && shouldStartApproval() && !hasAssignedApprover())"
                    (click)="saveConfiguration()"
                    class="rounded bg-green-600 px-5 py-2 font-medium text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50">
              {{ isSaving ? 'Saving...' : 'Save setup' }}
            </button>
          </div>
        </div>
      </section>
    </main>
  `
})
export class WorkflowSetupComponent implements OnInit {
  forms: Array<{ formCode: string; name: string }> = [];
  users: WorkflowUser[] = [];
  stages: WorkflowStage[] = [];
  triggers: WorkflowFieldTrigger[] = [];
  selectedFormCode = '';
  isEnabled = false;
  startOnInsert = false;
  startOnUpdate = false;
  startOnDelete = false;
  enableEscalation = false;
  escalationEmail = '';
  isSaving = false;
  isLoadingConfiguration = false;
  errorMessage = '';
  private configurationLoadId = 0;

  constructor(
    private readonly http: HttpClient,
    private readonly route: ActivatedRoute,
    private readonly authService: AuthService,
    private readonly envService: EnvService,
    private readonly formCssService: FormCSSService,
    private readonly pageTitleService: PageTitleService,
    private readonly toastr: ToastrNotificationService,
    private readonly changeDetector: ChangeDetectorRef
  ) {}

  async ngOnInit(): Promise<void> {
    this.pageTitleService.setTitle('Approval setup');
    await Promise.all([this.loadForms(), this.loadUsers()]);
    const requestedFormCode = this.route.snapshot.queryParamMap.get('formCode');
    if (requestedFormCode) {
      const form = this.forms.find(item =>
        item.formCode.toLowerCase() === requestedFormCode.toLowerCase()
      );
      if (form) {
        this.selectedFormCode = form.formCode;
        await this.loadConfiguration();
      }
    }
  }

  async loadForms(): Promise<void> {
    try {
      const forms = await this.formCssService.GetAllFormList();
      this.forms = forms.map((form: any) => ({
        formCode: form.formCode ?? form.FormCode,
        name: form.clientFormName ?? form.ClientFormName ?? form.formCode ?? form.FormCode
      })).filter(form => !!form.formCode);
      this.changeDetector.markForCheck();
    } catch (error) {
      this.showError(error);
    }
  }

  async loadUsers(): Promise<void> {
    try {
      const response = await firstValueFrom(this.http.get<any>(
        `${this.envService.siteUrl}/api/Role/GetAllUsersWithRoles`,
        { headers: this.authService.getJwtToken() }
      ));
      const rows = response.apiData ?? response.ApiData ?? [];
      this.users = rows.map((row: any) => {
        const email = row.email ?? row.Email ?? '';
        const firstName = row.firstName ?? row.FirstName ?? '';
        const lastName = row.lastName ?? row.LastName ?? '';
        return { email, displayName: `${firstName} ${lastName}`.trim() || email };
      }).filter((user: WorkflowUser) => !!user.email);
      this.changeDetector.markForCheck();
    } catch (error) {
      this.showError(error);
    }
  }

  async loadConfiguration(): Promise<void> {
    const loadId = ++this.configurationLoadId;
    const formCode = this.selectedFormCode;
    this.errorMessage = '';
    this.resetConfiguration();
    if (!formCode) {
      this.isLoadingConfiguration = false;
      this.changeDetector.markForCheck();
      return;
    }

    this.isLoadingConfiguration = true;
    this.changeDetector.markForCheck();
    try {
      const response = await firstValueFrom(this.http.get<any>(
        `${this.envService.siteUrl}/api/FormWorkflow/Configuration/${encodeURIComponent(formCode)}`,
        { headers: this.authService.getJwtToken() }
      ));
      if (loadId !== this.configurationLoadId) return;

      const configuration = response.apiData ?? response.ApiData;
      this.isEnabled = configuration?.isEnabled ?? configuration?.IsEnabled ?? false;
      this.startOnInsert = configuration?.startOnInsert ?? configuration?.StartOnInsert ?? false;
      this.startOnUpdate = configuration?.startOnUpdate ?? configuration?.StartOnUpdate ?? false;
      this.startOnDelete = configuration?.startOnDelete ?? configuration?.StartOnDelete ?? false;
      this.escalationEmail = configuration?.escalationEmail ?? configuration?.EscalationEmail ?? '';
      this.enableEscalation = !!this.escalationEmail;
      this.stages = (configuration?.stages ?? configuration?.Stages ?? []).map((stage: any) => ({
        name: stage.name ?? stage.Name ?? '',
        assigneeEmails: stage.assigneeEmails ?? stage.AssigneeEmails ?? [],
        dueAfterHours: stage.dueAfterHours ?? stage.DueAfterHours ?? 0
      }));
      if (this.stages.length === 0) this.addStage();
      this.triggers = (configuration?.fieldTriggers ?? configuration?.FieldTriggers ?? []).map((trigger: any) => ({
        fieldName: trigger.fieldName ?? trigger.FieldName ?? '',
        whenValue: trigger.whenValue ?? trigger.WhenValue ?? '',
        action: trigger.action ?? trigger.Action ?? 'start_approval',
        notifyEmails: trigger.notifyEmails ?? trigger.NotifyEmails ?? []
      }));
    } catch (error) {
      if (loadId !== this.configurationLoadId) return;
      this.showError(error);
      this.resetConfiguration();
    } finally {
      if (loadId === this.configurationLoadId) {
        this.isLoadingConfiguration = false;
        this.changeDetector.markForCheck();
      }
    }
  }

  addStage(): void {
    this.stages.push({ name: `Approval step ${this.stages.length + 1}`, assigneeEmails: [], dueAfterHours: 0 });
  }

  removeStage(index: number): void {
    this.stages.splice(index, 1);
  }

  addTrigger(): void {
    this.triggers.push({ fieldName: '', whenValue: '', action: 'start_approval', notifyEmails: [] });
  }

  removeTrigger(index: number): void {
    this.triggers.splice(index, 1);
  }

  toggleAssignee(stage: WorkflowStage, email: string, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    stage.assigneeEmails = checked
      ? [...new Set([...stage.assigneeEmails, email])]
      : stage.assigneeEmails.filter(assignee => assignee !== email);
  }

  toggleTriggerRecipient(trigger: WorkflowFieldTrigger, email: string, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    trigger.notifyEmails = checked
      ? [...new Set([...trigger.notifyEmails, email])]
      : trigger.notifyEmails.filter(recipient => recipient !== email);
  }

  shouldStartApproval(): boolean {
    return this.startOnInsert || this.startOnUpdate || this.startOnDelete || this.triggers.some(trigger => trigger.action === 'start_approval');
  }

  hasAssignedApprover(): boolean {
    return this.stages.length > 0 && this.stages.every(stage => stage.assigneeEmails.length > 0);
  }

  async saveConfiguration(): Promise<void> {
    this.errorMessage = '';
    if (this.isEnabled && this.shouldStartApproval() && !this.hasAssignedApprover()) {
      this.errorMessage = 'Choose at least one reviewer for every approval step.';
      return;
    }
    if (!this.enableEscalation) this.escalationEmail = '';

    this.isSaving = true;
    this.changeDetector.markForCheck();
    try {
      await firstValueFrom(this.http.post(
        `${this.envService.siteUrl}/api/FormWorkflow/SaveConfiguration`,
        {
          formCode: this.selectedFormCode,
          isEnabled: this.isEnabled,
          startOnInsert: this.startOnInsert,
          startOnUpdate: this.startOnUpdate,
          startOnDelete: this.startOnDelete,
          escalationEmail: this.escalationEmail || null,
          stages: this.stages,
          fieldTriggers: this.triggers
        },
        { headers: this.authService.getJwtToken() }
      ));
      const formName = this.forms.find(form => form.formCode === this.selectedFormCode)?.name
        || this.selectedFormCode;
      this.toastr.showSuccess(`Workflow configuration saved for ${formName}.`);
      this.configurationLoadId++;
      this.selectedFormCode = '';
      this.resetConfiguration();
      this.changeDetector.markForCheck();
    } catch (error) {
      this.showError(error);
    } finally {
      this.isSaving = false;
      this.changeDetector.markForCheck();
    }
  }

  private resetConfiguration(): void {
    this.isEnabled = false;
    this.startOnInsert = false;
    this.startOnUpdate = false;
    this.startOnDelete = false;
    this.enableEscalation = false;
    this.escalationEmail = '';
    this.stages = [];
    this.triggers = [];
  }

  private showError(error: any): void {
    this.errorMessage = error?.error?.message ?? error?.error ?? error?.message ?? 'The request could not be completed.';
    this.changeDetector.markForCheck();
  }
}
