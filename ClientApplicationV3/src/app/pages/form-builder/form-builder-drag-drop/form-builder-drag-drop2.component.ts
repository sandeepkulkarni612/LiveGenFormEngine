import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  DragDropModule,
  CdkDragDrop,
  moveItemInArray,
  transferArrayItem
} from '@angular/cdk/drag-drop';
import { MatIconModule } from '@angular/material/icon';
import { HttpClient } from '@angular/common/http';
import { ChangeDetectorRef } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { PageTitleService } from '../../../services/PageTitle.service';
import { AuthService } from '../../../services/AuthService';
import { EnvService } from '../../../services/EnvService';
import { ToastrNotificationService } from '../../../services/ToastrNotification.service';
import { CommonDataUpdateService } from '../../../services/CommonDataUpdate.service';
import { FormCSSService } from '../../../services/FormCSS.service';
import { FormGridSettingService } from '../../../services/FormGridSetting.service';
import { ConfirmPageExitPopupComponent } from '../../../components/confirm-page-exit-popup.component';

interface FormField {
  id: string
  type: string
  name: string
  label: string

  fields?: FormField[]
  optionItems?: { text: string; value: any; icon?: string }[]
  optionSource?: 'manual' | 'api' | 'form'
  optionApiUrl?: string
  optionTextKey?: string
  optionValueKey?: string
  optionFormCode?: string
  optionFormTableName?: string
  optionFormTextColumn?: string
  optionFormValueColumn?: string

  placeholder?: string
  value?: any

  isRequired: boolean
  isEnable: boolean
  isVisible: boolean
  fieldLock: boolean

  regexPattern: string
  controlCss: string
  errorMessage: string

  min?: number
  max?: number
  multiple?: boolean
  accept?: string
  dataType?: string

  // Input controls
  currencyType?: string
  currencySymbol?: string
  otpLength?: number

  // Selection controls
  parentLabel?: string
  childLabel?: string
  cascadeItems?: { parent: string; text: string; value: string }[]

  // Smart controls
  counterPrefix?: string
  formulaExpression?: string
  formulaFields?: string[]
  sourceField?: string

  // Layout controls
  matrixRows?: number
  matrixCols?: number
  matrixRowHeaders?: string[]
  matrixColHeaders?: string[]
  progressLabel?: string
  currentField?: string
  totalField?: string
  controlNo?: number
  recordGuid?: string
  formFieldUniqueName?: string
}



@Component({
  selector: 'app-form-builder',
  standalone: true,
  imports: [CommonModule, FormsModule, DragDropModule, MatIconModule, ConfirmPageExitPopupComponent],

  templateUrl: './form-builder-drag-drop2.component.html',

  styles: [`
.cdk-drag-preview{z-index:10000!important}
.cdk-drag-placeholder{opacity:0}

/* Drop zone active/hover states */
.cdk-drop-list.cdk-drop-list-dragging .cdk-drag:not(.cdk-drag-placeholder) {
  transition: transform 250ms cubic-bezier(0, 0, 0.2, 1);
}

/* Highlight drop zones when dragging */
#formList.cdk-drop-list-dragging {
  border-color: #3b82f6 !important;
  background-color: #eff6ff !important;
  box-shadow: inset 0 0 8px rgba(59, 130, 246, 0.2);
}

/* Section drop zone highlighting */
[id^="section_"].cdk-drop-list-dragging {
  border-color: #a855f7 !important;
  background-color: #faf5ff !important;
  box-shadow: inset 0 0 8px rgba(168, 85, 247, 0.3);
}

/* Controls list dragging state */
#controlsList.cdk-drop-list-dragging {
  background-color: rgba(59, 130, 246, 0.05);
}
`]

})

export class FormBuilderDragDropComponent2 implements OnInit, OnDestroy {
  private fieldNameSeed = 0;
  private shouldTimestampAiImportedNames = false;

  currencyOptions = [
  { code: 'INR', symbol: '', name: 'Indian Rupee' },
  { code: 'USD', symbol: '$', name: 'US Dollar' },
  { code: 'EUR', symbol: '', name: 'Euro' },
  { code: 'GBP', symbol: '', name: 'British Pound' },
  { code: 'JPY', symbol: '', name: 'Japanese Yen' },
  { code: 'CNY', symbol: '', name: 'Chinese Yuan' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar' },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar' },
  { code: 'CHF', symbol: 'CHF', name: 'Swiss Franc' },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar' },
  { code: 'AED', symbol: '.', name: 'UAE Dirham' },
  { code: 'SAR', symbol: '', name: 'Saudi Riyal' },
  { code: 'NZD', symbol: 'NZ$', name: 'New Zealand Dollar' },
  { code: 'HKD', symbol: 'HK$', name: 'Hong Kong Dollar' },
  { code: 'ZAR', symbol: 'R', name: 'South African Rand' }
];

showActions = false;

@HostListener('document:click')
onDocumentClick(): void {
  this.showActions = false;
}

  onCurrencyTypeChange(currencyCode: string): void {
    const selectedCurrency = this.currencyOptions.find((currency) => currency.code === currencyCode);
    this.editData.currencyType = selectedCurrency?.code || 'INR';
    this.editData.currencySymbol = selectedCurrency?.symbol || '';
  }

  public normalizeControlType(type: string | null | undefined): string {
    const t = String(type || 'text').trim().toLowerCase();
    if (t === 'repeatable-section') return 'repeater';
    return t;
  }

  private normalizeFieldName(name: string | null | undefined, fallbackType = 'field'): string {
    let normalized = String(name || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_+|_+$/g, '');

    if (!normalized) {
      normalized = this.normalizeControlType(fallbackType) || 'field';
    }
    // PostgreSQL identifiers cannot start with a digit.
    if (/^\d/.test(normalized)) {
      normalized = 'f_' + normalized;
    }
    // Keep identifiers safely under PostgreSQL's 63-byte column name limit.
    if (normalized.length > 63) {
      const tsMatch = normalized.match(/(_\d{10,})$/);
      if (tsMatch) {
        const suffix = tsMatch[1];
        const maxSlug = Math.max(1, 63 - suffix.length);
        const slug = normalized.slice(0, normalized.length - suffix.length).slice(0, maxSlug).replace(/_+$/g, '') || 'field';
        normalized = slug + suffix;
      } else {
        normalized = normalized.slice(0, 63).replace(/_+$/g, '') || 'field';
      }
    }
    return normalized;
  }

  private nextFieldNameTimestamp(): string {
    this.fieldNameSeed += 1;
    return `${Date.now()}${this.fieldNameSeed}`;
  }

  private ensureTimestampedFieldName(name: string, fallbackType = 'field'): string {
    const normalized = this.normalizeFieldName(name, fallbackType);
    // Only treat long numeric suffixes (10+ digits) as timestamps; short suffixes like _2 from AI repair still need timestamping.
    if (/_\d{10,}$/.test(normalized)) {
      return normalized;
    }
    const stamp = this.nextFieldNameTimestamp();
    const maxSlug = Math.max(1, 63 - stamp.length - 1);
    const slug = normalized.slice(0, maxSlug).replace(/_+$/g, '') || 'field';
    return `${slug}_${stamp}`;
  }

  private normalizeOptionItems(optionItems: any): { text: string; value: any; icon?: string }[] {
    if (!Array.isArray(optionItems)) return [];

    return optionItems.map((option: any) => {
      if (typeof option === 'string') {
        const val = option.trim().toLowerCase();
        return { text: val, value: val };
      }
      const rawText = option?.text ?? option?.label ?? option?.value ?? '';
      const rawValue = option?.value ?? option?.text ?? option?.label ?? '';
      const normalized = {
        text: String(rawText).toLowerCase(),
        value: typeof rawValue === 'string' ? rawValue.toLowerCase() : rawValue
      };
      return typeof option?.icon === 'string' && option.icon
        ? { ...normalized, icon: option.icon }
        : normalized;
    });
  }

  /** Move any currency fields out of nested containers to root so createFormOnly() succeeds on AI imports. */
  private hoistNestedCurrencyFields(fields: FormField[]): { fields: FormField[]; hoistedCount: number } {
    const hoisted: FormField[] = [];

    const strip = (items: FormField[], insideContainer: boolean): FormField[] => {
      const kept: FormField[] = [];
      for (const item of items) {
        const type = this.normalizeControlType(item?.type);
        if (insideContainer && type === 'currency') {
          hoisted.push(item);
          continue;
        }
        const isContainer = this.isContainerType(type);
        if (Array.isArray(item.fields)) {
          const previousLength = item.fields.length;
          const previousHoistedCount = hoisted.length;
          item.fields = strip(item.fields, insideContainer || isContainer);
          if (isContainer && previousLength > 0 && item.fields.length === 0 && hoisted.length > previousHoistedCount) {
            continue;
          }
        }
        kept.push(item);
      }
      return kept;
    };

    const topLevel = strip(fields, false);
    return { fields: [...topLevel, ...hoisted], hoistedCount: hoisted.length };
  }

  /** Ensure every field in a tree has a globally unique id and PostgreSQL-safe lowercase name. */
  private deduplicateImportedFields(fields: FormField[]): void {
    const usedIds = new Set<string>();
    const usedNames = new Set<string>();

    const walk = (items: FormField[]): void => {
      for (const item of items) {
        let id = String(item.id || '').trim();
        if (!id || usedIds.has(id)) {
          id = 'field_' + this.nextFieldNameTimestamp();
        }
        usedIds.add(id);
        item.id = id;

        let name = this.normalizeFieldName(item.name, item.type);
        if (usedNames.has(name)) {
          const stamp = this.nextFieldNameTimestamp();
          const maxSlug = Math.max(1, 63 - stamp.length - 1);
          const slug = name.replace(/_\d{10,}$/, '').slice(0, maxSlug).replace(/_+$/g, '') || 'field';
          name = `${slug}_${stamp}`;
        }
        usedNames.add(name);
        item.name = name;

        if (Array.isArray(item.fields)) {
          walk(item.fields);
        }
      }
    };

    walk(fields);
  }

  isContainerType(type: string | null | undefined): boolean {
    const t = this.normalizeControlType(type);
    return t === 'section' || t === 'repeater';
  }

  private isDescendantOrSelf(parent: FormField, dragged: FormField): boolean {
    if (!dragged || parent.id === dragged.id) return true;
    if (!Array.isArray(dragged.fields)) return false;
    return dragged.fields.some((child) => this.isDescendantOrSelf(parent, child));
  }

  private hasCurrencyField(field: FormField | null | undefined): boolean {
    if (!field) return false;
    if (this.normalizeControlType(field.type) === 'currency') return true;
    return Array.isArray(field.fields) && field.fields.some((child) => this.hasCurrencyField(child));
  }

  private normalizeField(field: FormField): FormField {
    const type = this.normalizeControlType(field?.type);
    const isContainer = this.isContainerType(type);

    return {
      ...field,
      type,
      name: this.normalizeFieldName(field?.name, type),
      optionItems: this.normalizeOptionItems(field?.optionItems),
      dataType: this.defaultDataType(type),
      fields: Array.isArray(field?.fields)
        ? field.fields.map((child) => this.normalizeField(child))
        : (isContainer ? [] : undefined)
    };
  }

  formConfig = {
    title: 'New Form',
    description: 'This is a dynamically generated form.',
    layout: 'vertical'
  }

  designedFields: FormField[] = []

  generatedJSON: any = null

  editing = false
  editIndex = -1
  editData: any = {}
  editingParent: FormField | null = null

  showJsonModal = false
  showPreview = false
  previewSubmitted = false
  jsonCopied = false
  showDeleteConfirmModal = false
  showFormUpdateOtpModal = false
  isDeleteOtpFlow = false
  formUpdateOtp = ''
  formUpdateOtpTimeRemaining = 300
  private formUpdateOtpTimer: number | null = null
  showFormUpdateHistoryModal = false
  isLoadingFormUpdateHistory = false
  formUpdateHistory: any[] = []
  operationProgressMessage = ''
  showLeaveConfirmationPopup = false
  leaveConfirmationMessage = ''
  private leaveConfirmationResolver: ((confirmed: boolean) => void) | null = null

  formsList: any[] = []
  selectedFormCode = ''
  selectedFormRecordId = ''
  showWorkflowSetupPrompt = false
  newlyCreatedFormCode = ''
  newlyCreatedFormName = ''
  isLoadingForms = false
  optionFormColumns: { label: string; value: string }[] = []
  isLoadingOptionFormColumns = false
  isGeneratingFormOptions = false

  dataTypes: { label: string; value: string }[] = []

  regexOptions: { label: string; value: string }[] = []

  controls: { icon: string; type: string; label: string;[key: string]: any }[] = []

  controlGroups: { title: string; fields: { icon: string; type: string; label: string }[] }[] = []

  constructor(private http: HttpClient,
    private authService: AuthService,
    private envService: EnvService,
    private toasterService: ToastrNotificationService,
    private commonDataUpdateService: CommonDataUpdateService,
    private formCssService: FormCSSService,
    private formGridSettingService: FormGridSettingService,
    private cdr: ChangeDetectorRef,
    private pageTitleService: PageTitleService,
    private router: Router) {

  }

  async ngOnInit(): Promise<void> {
    this.pageTitleService.setTitle('Create Form');
    await Promise.all([
      this.loadAllFormsForDropdown(),
      this.loadDataTypes(),
      this.loadRegexOptions(),
      this.loadControls()
    ]);

    // Load AI-generated schema if navigated from AI Form Builder
    const aiSchema = sessionStorage.getItem('ai_generated_schema');
    if (aiSchema) {
      try {
        const parsed = JSON.parse(aiSchema);
        sessionStorage.removeItem('ai_generated_schema');
        if (parsed.title || parsed.formTitle) this.formConfig.title = parsed.title || parsed.formTitle;
        if (parsed.description) this.formConfig.description = parsed.description;
        const rawFields: any[] = Array.isArray(parsed.fields)
          ? parsed.fields
          : (Array.isArray(parsed.sections) ? parsed.sections : []);
        if (rawFields.length) {
          this.shouldTimestampAiImportedNames = true;
          try {
            const imported = this.mapIncomingFields(rawFields);
            this.deduplicateImportedFields(imported);
            const { fields: sanitized, hoistedCount } = this.hoistNestedCurrencyFields(imported);
            this.designedFields = sanitized;
            if (hoistedCount > 0) {
              this.toasterService.showInfo(
                `Moved ${hoistedCount} nested currency field${hoistedCount === 1 ? '' : 's'} to the top level because currency is not supported inside sections/repeaters.`
              );
            }
          } finally {
            this.shouldTimestampAiImportedNames = false;
          }
        }
        // Restore the form selection so Update Form button works
        if (parsed.formCode) {
          this.selectedFormCode = parsed.formCode;
          const matchedForm = this.formsList.find((f: any) =>
            String(f?.formCode ?? '').toLowerCase() === parsed.formCode.toLowerCase()
          );
          if (matchedForm) {
            this.selectedFormRecordId = String(matchedForm?.recordId || matchedForm?.recordID || '').trim();
          } else if (parsed.formRecordId) {
            this.selectedFormRecordId = parsed.formRecordId;
          }
        }
        this.cdr.detectChanges();
      } catch { /* ignore parse errors */ }
    }
  }

  ngOnDestroy(): void {
    this.stopFormUpdateOtpTimer();
  }

  canLeavePage(): boolean | Promise<boolean> {
    const hasFormSelection = !!this.selectedFormCode || this.designedFields.length > 0;
    if (!hasFormSelection) return true;

    const selectedForm = this.formsList.find((form: any) =>
      String(form?.formCode ?? '').toLowerCase() === this.selectedFormCode.toLowerCase()
    );
    const formName = String(
      this.formConfig.title ||
      selectedForm?.clientFormName ||
      selectedForm?.formName ||
      this.selectedFormCode ||
      'New Form'
    ).trim();
    this.leaveConfirmationMessage = `You are leaving "${formName}". Are you sure you want to leave this form?`;
    this.showLeaveConfirmationPopup = true;
    return new Promise<boolean>((resolve) => {
      this.leaveConfirmationResolver = resolve;
      this.cdr.detectChanges();
    });
  }

  resolveLeaveConfirmation(confirmed: boolean): void {
    this.showLeaveConfirmationPopup = false;
    const resolve = this.leaveConfirmationResolver;
    this.leaveConfirmationResolver = null;
    resolve?.(confirmed);
  }

  async loadDataTypes(): Promise<void> {
    try {
      this.dataTypes = await this.commonDataUpdateService.GetAllDataTypes();
      this.cdr.detectChanges();
    } catch (error) {
      console.error('Error loading data types:', error);
    }
  }

  async loadRegexOptions(): Promise<void> {
    try {
      this.regexOptions = await this.commonDataUpdateService.GetAllValidationPatterns();
      this.cdr.detectChanges();
    } catch (error) {
      console.error('Error loading regex options:', error);
    }
  }

  async loadControls(): Promise<void> {
    try {
      const raw = await this.commonDataUpdateService.GetAllFormControls();
      this.controls = raw.map(c => ({ icon: c.icon, type: c.type, label: c.label }));
      // Build controlGroups: unique groups in order, only entries with a groupName
      const groupOrder: string[] = [];
      const groupMap = new Map<string, { icon: string; type: string; label: string }[]>();
      for (const c of raw) {
        if (!c.groupName) continue;
        if (!groupMap.has(c.groupName)) {
          groupMap.set(c.groupName, []);
          groupOrder.push(c.groupName);
        }       
          groupMap.get(c.groupName)!.push({ icon: c.icon, type: c.type, label: c.label });       
      }
      this.controlGroups = groupOrder.map(title => ({ title, fields: groupMap.get(title)! }));
      this.cdr.detectChanges();
    } catch (error) {
      console.error('Error loading form controls:', error);
    }
  }

  async loadAllFormsForDropdown(): Promise<void> {
    this.isLoadingForms = true;
    try {
      const data = await this.formCssService.GetAllFormList();
      this.formsList = Array.isArray(data) ? data : [];
    } catch (error) {
      console.error('Error loading forms list:', error);
      this.toasterService.showError('Failed to load forms list.');
      this.formsList = [];
    } finally {
      this.isLoadingForms = false;
      this.cdr.detectChanges();
    }
  }

  onSelectedFormChange(): void {
    if (!this.selectedFormCode) return;

    const selected = this.formsList.find((f: any) =>
      String(f?.formCode ?? '').toLowerCase() === this.selectedFormCode.toLowerCase()
    );

    if (!selected) {
      this.toasterService.showError('Selected form not found.');
      return;
    }

    this.selectedFormRecordId = String(selected?.recordId || selected?.recordID || '').trim();
    this.loadFormJsonIntoDesigner(selected);
  }

  async updateSelectedForm(): Promise<void> {
    if (!this.selectedFormCode || !this.selectedFormRecordId) {
      this.toasterService.showInfo('Please select a form to update.');
      return;
    }

    if (this.hasNestedCurrencyField(this.designedFields)) {
      this.toasterService.showError('Currency field is not allowed inside nested section/repeater fields.');
      return;
    }

    this.operationProgressMessage = 'Sending verification code...';
    let otpSent = false;
    try {
      const result = await this.commonDataUpdateService.sendFormUpdateOtp(
        this.selectedFormCode,
        this.isDeleteOtpFlow ? 'delete' : 'update'
      );
      const responseText = String(result?.apiData || result || '');
      if (!responseText.toLowerCase().startsWith('success')) {
        this.toasterService.showError(responseText || 'Unable to send the verification code.');
        return;
      }

      this.formUpdateOtp = '';
      this.startFormUpdateOtpTimer();
      otpSent = true;
    } catch (error) {
      console.error('Error sending form update verification code:', error);
      this.toasterService.showError('Unable to send the verification code.');
    } finally {
      this.operationProgressMessage = '';
    }

    if (otpSent) {
      this.showFormUpdateOtpModal = true;
      this.toasterService.showSuccess('A verification code was sent to your registered email.');
      this.cdr.detectChanges();
    }
  }

  async confirmFormUpdateOtp(): Promise<void> {
    if (!/^\d{6}$/.test(this.formUpdateOtp)) {
      this.toasterService.showError('Enter the six-digit verification code.');
      return;
    }

    this.operationProgressMessage = 'Verifying code and updating form...';
    try {
      const result = await this.commonDataUpdateService.updateForm(
        this.selectedFormCode,
        this.formConfig.title || '',
        this.buildJSON(),
        this.formUpdateOtp
      );
      const responseText = String(result?.apiData || result || '');
      if (responseText.toLowerCase().startsWith('success')) {
        this.showFormUpdateOtpModal = false;
        this.formUpdateOtp = '';
        this.stopFormUpdateOtpTimer();
        this.toasterService.showSuccess('Form updated successfully.');
        this.commonDataUpdateService.notifyFormListChanged();
        await this.loadAllFormsForDropdown();
        this.cdr.detectChanges();
      } else {
        this.toasterService.showError(responseText || 'Form update failed.');
      }
    } catch (error) {
      console.error('Error verifying code or updating form:', error);
      this.toasterService.showError('Unable to verify the code or update the form.');
    } finally {
      this.operationProgressMessage = '';
    }
  }

  cancelFormUpdateOtp(): void {
    this.showFormUpdateOtpModal = false;
    this.formUpdateOtp = '';
    this.isDeleteOtpFlow = false;
    this.stopFormUpdateOtpTimer();
  }

  async resendFormUpdateOtp(): Promise<void> {
    if (!this.selectedFormCode || this.operationProgressMessage) {
      return;
    }

    this.operationProgressMessage = 'Resending verification code...';
    try {
      const result = await this.commonDataUpdateService.sendFormUpdateOtp(this.selectedFormCode);
      const responseText = String(result?.apiData || result || '');
      if (!responseText.toLowerCase().startsWith('success')) {
        this.toasterService.showError(responseText || 'Unable to resend the verification code.');
        return;
      }

      this.formUpdateOtp = '';
      this.startFormUpdateOtpTimer();
      this.toasterService.showSuccess(this.isDeleteOtpFlow
        ? 'A new deletion verification code was sent to your registered email.'
        : 'A new verification code was sent to your registered email.');
    } catch (error) {
      console.error('Error resending form update verification code:', error);
      this.toasterService.showError('Unable to resend the verification code.');
    } finally {
      this.operationProgressMessage = '';
    }
  }

  get formUpdateOtpTimeRemainingText(): string {
    const minutes = Math.floor(this.formUpdateOtpTimeRemaining / 60).toString().padStart(2, '0');
    const seconds = (this.formUpdateOtpTimeRemaining % 60).toString().padStart(2, '0');
    return `${minutes}:${seconds}`;
  }

  private startFormUpdateOtpTimer(): void {
    this.stopFormUpdateOtpTimer();
    this.formUpdateOtpTimeRemaining = 300;
    this.formUpdateOtpTimer = window.setInterval(() => {
      if (this.formUpdateOtpTimeRemaining > 0) {
        this.formUpdateOtpTimeRemaining--;
        this.cdr.detectChanges();
      } else {
        this.stopFormUpdateOtpTimer();
      }
    }, 1000);
  }

  private stopFormUpdateOtpTimer(): void {
    if (this.formUpdateOtpTimer !== null) {
      window.clearInterval(this.formUpdateOtpTimer);
      this.formUpdateOtpTimer = null;
    }
  }

  async openFormUpdateHistory(): Promise<void> {
    if (!this.selectedFormCode) {
      this.toasterService.showInfo('Select a form to view its update history.');
      return;
    }

    this.showFormUpdateHistoryModal = true;
    this.isLoadingFormUpdateHistory = true;
    try {
      const history = await this.commonDataUpdateService.getFormUpdateHistory(this.selectedFormCode);
      this.formUpdateHistory = history.map((entry: any) => ({
        ...entry,
        formVersion: Number(entry.formVersion),
        previousSnapshot: this.parseHistorySnapshot(entry.previousFormJson),
        updatedSnapshot: this.parseHistorySnapshot(entry.updatedFormJson)
      }));
    } catch (error) {
      console.error('Error loading form update history:', error);
      this.formUpdateHistory = [];
      this.toasterService.showError('Unable to load form update history.');
    } finally {
      this.isLoadingFormUpdateHistory = false;
      this.cdr.detectChanges();
    }
  }

  isHistoryContainer(field: FormField): boolean {
    const type = this.normalizeControlType(field?.type);
    return type === 'section' || type === 'repeater';
  }

  private parseHistorySnapshot(snapshot: unknown): { title: string; description: string; fields: FormField[] } {
    try {
      const parsed = typeof snapshot === 'string' ? JSON.parse(snapshot) : snapshot;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { title: '', description: '', fields: [] };
      }

      const form = parsed as Record<string, any>;
      const directFields = Array.isArray(form['fields']) ? form['fields'] : [];
      const fields = directFields.length > 0
        ? directFields
        : Array.isArray(form['sections'])
          ? form['sections']
          : Array.isArray(form['children'])
            ? form['children']
            : [];

      return {
        title: String(form['title'] ?? ''),
        description: String(form['description'] ?? ''),
        fields: this.mapIncomingFields(fields)
      };
    } catch (error) {
      console.warn('Unable to parse a form update history snapshot:', error);
      return { title: '', description: '', fields: [] };
    }
  }

  async deleteSelectedForm(): Promise<void> {
    if (!this.selectedFormCode || !this.selectedFormRecordId) {
      this.toasterService.showInfo('Please select a form to delete.');
      return;
    }
    this.isDeleteOtpFlow = false;
    this.showDeleteConfirmModal = true;
  }

  async confirmDeleteForm(): Promise<void> {
    this.showDeleteConfirmModal = false;
    this.operationProgressMessage = 'Sending deletion verification code...';
    this.cdr.detectChanges();
    try {
      const result = await this.commonDataUpdateService.sendFormUpdateOtp(this.selectedFormCode, 'delete');
      const responseText = String(result?.apiData || result || '');
      if (!responseText.trim().toLowerCase().startsWith('success')) {
        this.toasterService.showError(responseText || 'Unable to send the deletion verification code.');
        return;
      }

      this.formUpdateOtp = '';
      this.startFormUpdateOtpTimer();
      this.isDeleteOtpFlow = true;
      this.showFormUpdateOtpModal = true;
      this.toasterService.showSuccess('A deletion verification code was sent to your registered email.');
    } catch (error) {
      console.error('Error sending form deletion verification code:', error);
      this.toasterService.showError('Unable to send the deletion verification code.');
    } finally {
      this.operationProgressMessage = '';
      this.cdr.detectChanges();
    }
  }

  async confirmDeleteFormOtp(): Promise<void> {
    if (!/^\d{6}$/.test(this.formUpdateOtp)) {
      this.toasterService.showError('Enter the six-digit verification code.');
      return;
    }

    this.operationProgressMessage = 'Verifying code and deleting form...';
    this.cdr.detectChanges();
    try {
      const result = await this.commonDataUpdateService.deleteForm(this.selectedFormCode, this.formUpdateOtp);
      const responseText = String(result?.apiData || result || '');
      if (responseText.trim().toLowerCase().startsWith('deleted successfully')) {
        this.showFormUpdateOtpModal = false;
        this.formUpdateOtp = '';
        this.isDeleteOtpFlow = false;
        this.stopFormUpdateOtpTimer();
        this.toasterService.showSuccess('Form deleted successfully.');
        this.commonDataUpdateService.notifyFormListChanged();
        this.resetDesignerState();
        await this.loadAllFormsForDropdown();
      } else {
        this.toasterService.showError(responseText || 'Form deletion failed.');
      }
    } catch (error) {
      console.error('Error verifying code or deleting form:', error);
      this.toasterService.showError('Unable to verify the code or delete the form.');
    } finally {
      this.operationProgressMessage = '';
      this.cdr.detectChanges();
    }
  }

  cancelDeleteForm(): void {
    this.showDeleteConfirmModal = false;
  }

  private async updateFormCssColumn(columnName: string, value: any, fieldDataType: string): Promise<boolean> {
    try {
      const serializedValue = typeof value === 'string'
        ? value
        : value == null
          ? ''
          : typeof value === 'object'
            ? JSON.stringify(value)
            : String(value);

      const payload = {
        TableName: 'FormCSS',
        Action: 'UPDATE',
        RecordId: this.selectedFormRecordId,
        JsonData: JSON.stringify({
          columnName,
          UpdatedData: serializedValue,
          fieldDataType: fieldDataType
        })
      };

      const result = await this.commonDataUpdateService.updateApplicationFormFieldSetting(payload);
      const responseText = String(result?.apiData || result || '');
      if (!responseText.toLowerCase().startsWith('success')) {
        this.toasterService.showError(responseText || `Failed to update ${columnName}.`);
        return false;
      }

      return true;
    } catch (error) {
      console.error(`Error updating ${columnName}:`, error);
      this.toasterService.showError(`Error updating ${columnName}.`);
      return false;
    }
  }

  private resetDesignerState(): void {
    this.selectedFormCode = '';
    this.selectedFormRecordId = '';
    this.formConfig = {
      title: 'New Form',
      description: 'This is a dynamically generated form.',
      layout: 'vertical'
    };
    this.designedFields = [];
    this.generatedJSON = null;
    this.editing = false;
    this.editIndex = -1;
    this.editData = {};
  }

  public resetDesigner(): void {
    this.resetDesignerState();
  }

  openInAIEditor(): void {
    // Preserve the full canonical root shape (including nested sections, repeaters, and field properties)
    const schema = {
      title: this.formConfig.title || 'Untitled Form',
      description: this.formConfig.description || '',
      type: 'section',
      layout: this.formConfig.layout || 'vertical',
      fields: this.designedFields.map(f => this.toAISchemaField(f))
    };

    const description = `Edit existing form: ${this.formConfig.title || 'Untitled Form'}`;
    sessionStorage.setItem('ai_builder_state', JSON.stringify({
      schema,
      description,
      formCode: this.selectedFormCode || undefined,
      formRecordId: this.selectedFormRecordId || undefined,
    }));
    this.router.navigate(['/dashboard/ai-form-builder']);
  }

  private toAISchemaField(f: FormField): any {
    const type = this.normalizeControlType(f.type);
    const out: any = {
      id: f.id,
      type,
      name: f.name,
      label: f.label,
      placeholder: f.placeholder,
      isRequired: f.isRequired,
      isEnable: f.isEnable,
      isVisible: f.isVisible,
      fieldLock: !!f.fieldLock,
      regexPattern: f.regexPattern || '',
      controlCss: f.controlCss,
      errorMessage: f.errorMessage,
      dataType: f.dataType,
    };
    if (f.optionItems?.length) out.optionItems = f.optionItems;
    if (type === 'currency') {
      out.currencyType = f.currencyType;
      out.currencySymbol = f.currencySymbol;
    }
    if (type === 'range') {
      out.min = f.min;
      out.max = f.max;
    }
    if (this.isContainerType(type)) {
      out.fields = (f.fields ?? []).map(child => this.toAISchemaField(child));
    }
    return out;
  }

  isExistingFormLoaded(): boolean {
    return !!this.selectedFormCode && !!this.selectedFormRecordId;
  }

  /** Returns all drop-list IDs in post-order so deepest nested drop zones match before parents */
  get allConnectedDropLists(): string[] {
    const ids: string[] = [];
    const collect = (fields: FormField[]) => {
      for (const f of fields) {
        if (this.isContainerType(f.type)) {
          if (Array.isArray(f.fields)) collect(f.fields);
          ids.push('section_' + f.id);
        }
      }
    };
    collect(this.designedFields);
    ids.push('formList');
    return ids;
  }

  /** Prevents dropping items back into the right-hand controls palette */
  readonly blockPaletteDrop = (): boolean => false;

  private loadFormJsonIntoDesigner(form: any): void {
    const parsed = this.parseFormJsonSafely(form?.formJson);
    if (!parsed) {
      this.toasterService.showInfo('No form JSON found for selected form.');
      return;
    }

    this.formConfig.title = form?.clientFormName || parsed.title || parsed.formTitle || form?.formName || this.formConfig.title;
    this.formConfig.description = parsed.description || '';
    this.formConfig.layout = parsed.layout || 'vertical';
    // Merge top-level fields and children sections so children are visible in the designer
    const directFields = Array.isArray(parsed.fields) ? parsed.fields : [];
    const childSections = Array.isArray(parsed.children) ? parsed.children : [];
    this.designedFields = this.mapIncomingFields([...directFields, ...childSections]);
    this.editing = false;
    this.editIndex = -1;
    this.editData = {};
    this.cdr.detectChanges();
  }

  private parseFormJsonSafely(formJson: any): any {
    if (!formJson) return null;
    try {
      return typeof formJson === 'string' ? JSON.parse(formJson) : formJson;
    } catch (error) {
      console.warn('Invalid formJson payload:', error);
      return null;
    }
  }

  private mapIncomingFields(fields: any[]): FormField[] {
    if (!Array.isArray(fields)) return [];
    return fields.map((field: any) => this.mapIncomingField(field));
  }

  private mapIncomingField(field: any): FormField {
    const generatedId = 'field_' + this.nextFieldNameTimestamp();
    const type = this.normalizeControlType(field?.type || 'text');
    // Sections use 'title' instead of 'label'
    const label = field?.label || field?.title || type;
    const rawName = field?.name || field?.id || `${type}_${Date.now()}`;
    const normalizedName = this.normalizeFieldName(rawName, type);
    const resolvedName = this.shouldTimestampAiImportedNames
      ? this.ensureTimestampedFieldName(normalizedName, type)
      : normalizedName;
    const mapped: FormField = {
      id: field?.id || generatedId,
      type,
      name: resolvedName,
      label,
      fields: undefined,
      optionItems: this.normalizeOptionItems(field?.optionItems),
      optionSource: field?.optionSource || 'manual',
      optionApiUrl: field?.optionApiUrl || '',
      optionTextKey: field?.optionTextKey || 'name',
      optionValueKey: field?.optionValueKey || 'id',
      optionFormCode: field?.optionFormCode || '',
      optionFormTableName: field?.optionFormTableName || '',
      optionFormTextColumn: field?.optionFormTextColumn || '',
      optionFormValueColumn: field?.optionFormValueColumn || 'id',
      currencyType: field?.currencyType || 'INR',
      currencySymbol: field?.currencySymbol || '',
      placeholder: field?.placeholder || label || '',
      value: field?.value,
      isRequired: !!field?.isRequired,
      isEnable: field?.isEnable !== false,
      isVisible: field?.isVisible !== false,
      fieldLock: !!(field?.fieldLock ?? field?.readonly),
      regexPattern: field?.regexPattern || '',
      controlCss: field?.controlCss || 'form-control',
      errorMessage: field?.errorMessage || `${label || type} is required`,
      min: field?.min,
      max: field?.max,
      multiple: field?.multiple,
      accept: field?.accept,
      dataType: field?.dataType || this.defaultDataType(type)
    };
    mapped.otpLength = field?.otpLength;
    mapped.parentLabel = field?.parentLabel;
    mapped.childLabel = field?.childLabel;
    mapped.cascadeItems = Array.isArray(field?.cascadeItems) ? field.cascadeItems : undefined;
    mapped.counterPrefix = field?.counterPrefix;
    mapped.formulaExpression = field?.formulaExpression;
    mapped.formulaFields = Array.isArray(field?.formulaFields) ? field.formulaFields : undefined;
    mapped.sourceField = field?.sourceField;
    mapped.matrixRows = field?.matrixRows;
    mapped.matrixCols = field?.matrixCols;
    mapped.matrixRowHeaders = Array.isArray(field?.matrixRowHeaders) ? field.matrixRowHeaders : undefined;
    mapped.matrixColHeaders = Array.isArray(field?.matrixColHeaders) ? field.matrixColHeaders : undefined;
    mapped.progressLabel = field?.progressLabel;
    mapped.currentField = field?.currentField;
    mapped.totalField = field?.totalField;
    mapped.controlNo = field?.controlNo;
    mapped.recordGuid = field?.recordGuid;
    mapped.formFieldUniqueName = field?.formFieldUniqueName;

    if (type === 'section' || type === 'repeater') {
      // Merge direct fields and children sections so designer shows the full structure
      const directFields = Array.isArray(field?.fields) ? this.mapIncomingFields(field.fields) : [];
      const childSections = Array.isArray(field?.children)
        ? field.children.map((c: any) => this.mapIncomingField(c))
        : [];
      mapped.fields = [...directFields, ...childSections];
    }

    return this.normalizeField(mapped);
  }

  createField(c: any): FormField {

    const type = this.normalizeControlType(c.type);

    const stamp = this.nextFieldNameTimestamp();

    return this.normalizeField({

      id: 'field_' + stamp,

      type,
      label: c.label,

      name: this.normalizeFieldName(c.label || type, type) + '_' + stamp,

      fields: this.isContainerType(type) ? [] : undefined,

      optionItems: [],
      optionSource: 'manual',
      optionApiUrl: '',
      optionTextKey: 'name',
      optionValueKey: 'id',
      optionFormCode: '',
      optionFormTableName: '',
      optionFormTextColumn: '',
      optionFormValueColumn: 'id',

      ...(type === 'currency' && { currencyType: 'INR', currencySymbol: '' }),

      placeholder: c.label,
      value: undefined,

      isRequired: false,
      isEnable: true,
      isVisible: true,
      fieldLock: false,

      regexPattern: '',
      controlCss: 'form-control',
      errorMessage: c.label + ' is required',
      dataType: this.defaultDataType(type),

      ...(type === 'range' && { min: c.min ?? 0, max: c.max ?? 100 }),
      ...(type === 'file' && { multiple: c.multiple ?? false })

    })

  }

  dropRoot(event: CdkDragDrop<FormField[]>): void {
    if (event.previousContainer === event.container) {
      moveItemInArray(
        this.designedFields,
        event.previousIndex,
        event.currentIndex
      );
      this.cdr.detectChanges();
      return;
    }

    if (event.previousContainer.id === 'controlsList') {
      const control = event.item.data;
      this.designedFields.splice(event.currentIndex, 0, this.createField(control));
    } else {
      transferArrayItem(
        event.previousContainer.data,
        this.designedFields,
        event.previousIndex,
        event.currentIndex
      );
    }

    this.cdr.detectChanges();
  }

  dropInside(event: CdkDragDrop<FormField[]>, parent: FormField): void {
    if (!Array.isArray(parent.fields)) {
      parent.fields = [];
    }

    if (event.previousContainer === event.container) {
      moveItemInArray(
        parent.fields,
        event.previousIndex,
        event.currentIndex
      );
      this.cdr.detectChanges();
      return;
    }

    const dragged = event.item.data;

    if (event.previousContainer.id === 'controlsList') {
      if (this.normalizeControlType(dragged?.type) === 'currency') {
        this.toasterService.showError('Currency field is not allowed inside nested section/repeater fields.');
        return;
      }

      parent.fields.splice(event.currentIndex, 0, this.createField(dragged));
    } else {
      if (this.isDescendantOrSelf(parent, dragged as FormField)) {
        this.toasterService.showError('Cannot move a container inside itself or its descendant.');
        return;
      }

      if (this.hasCurrencyField(dragged as FormField)) {
        this.toasterService.showError('Currency field is not allowed inside nested section/repeater fields.');
        return;
      }

      transferArrayItem(
        event.previousContainer.data,
        parent.fields,
        event.previousIndex,
        event.currentIndex
      );
    }

    this.cdr.detectChanges();
  }

  removeField(i: number) {
    this.designedFields.splice(i, 1)
  }

  editField(i: number) {

    this.editingParent = null
    this.editIndex = i
    this.editData = { ...this.designedFields[i] }
    if (!Array.isArray(this.editData.optionItems)) this.editData.optionItems = []
    if (!this.editData.optionSource) this.editData.optionSource = 'manual'
    if (this.isFormOptionType(this.editData.type)) {
      this.prepareFormOptionSource();
    }
    this.editing = true

  }

  editNestedField(fieldRef: FormField, parent: FormField): void {
    const idx = parent.fields?.indexOf(fieldRef) ?? -1;
    if (idx > -1) {
      this.editingParent = parent;
      this.editIndex = idx;
      this.editData = { ...fieldRef };
      if (!Array.isArray(this.editData.optionItems)) this.editData.optionItems = []
      if (!this.editData.optionSource) this.editData.optionSource = 'manual'
      if (this.isFormOptionType(this.editData.type)) {
        this.prepareFormOptionSource();
      }
      this.editing = true;
      this.cdr.detectChanges();
    }
  }

  removeNestedField(fieldRef: FormField, parent: FormField): void {
    if (parent.fields) {
      const idx = parent.fields.indexOf(fieldRef);
      if (idx > -1) parent.fields.splice(idx, 1);
      this.cdr.detectChanges();
    }
  }

  /** When label changes, keep the _timestamp suffix but update the slug part */
  onLabelChange(newLabel: string) {
    const currentName: string = this.editData.name || ''
    // Preserve only real 10+ digit timestamp suffixes; short suffixes like _2 get a fresh timestamp.
    const match = currentName.match(/(_\d{10,})$/)
    const suffix = match ? match[1] : ('_' + this.nextFieldNameTimestamp())
    let slug = newLabel.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'field'
    if (/^\d/.test(slug)) slug = 'f_' + slug
    const maxSlug = Math.max(1, 63 - suffix.length)
    slug = slug.slice(0, maxSlug).replace(/_+$/g, '') || 'field'
    this.editData.name = slug + suffix
    this.editData.errorMessage = newLabel + ' is required'
    this.editData.placeholder = newLabel
  }

  onFieldNameChange(newName: string) {
    this.editData.name = this.normalizeFieldName(newName, this.editData?.type)
  }

  isInputType(type: string): boolean {
    return ['text', 'email', 'password', 'url', 'tel', 'number', 'textarea', 'date', 'time', 'datetime'].includes(this.normalizeControlType(type))
  }

  isRegexType(type: string): boolean {
    return ['text', 'email', 'url', 'tel', 'textarea'].includes(this.normalizeControlType(type))
  }

  defaultDataType(type: string): string {
    const map: Record<string, string> = {
      text: 'varchar',
      email: 'varchar',
      password: 'varchar',
      url: 'varchar',
      tel: 'varchar',
      number: 'integer',
      date: 'date',
      time: 'timestamp',
      datetime: 'timestamp',
      textarea: 'text',
      select: 'varchar',
      multiselect: 'jsonb',
      radio: 'varchar',
      checkbox: 'boolean',
      toggle: 'boolean',
      range: 'numeric',
      currency: 'bigint',
      file: 'varchar',
      photowithcomment: 'jsonb',
      documentwithexpiration: 'jsonb',
      documentwithexpirationandremarknote: 'jsonb',
      gps: 'jsonb',
      hidden: 'varchar',
      section: 'jsonb',
      repeater: 'jsonb'
    }
    return map[this.normalizeControlType(type)] ?? 'varchar'
  }

  isOptionsType(type: string): boolean {
    return ['select', 'multiselect', 'radio', 'buttongroup'].includes(this.normalizeControlType(type))
  }

  isCardOptionsType(type: string): boolean {
    return ['cardselect', 'card'].includes(this.normalizeControlType(type))
  }

  isFormOptionType(type: string): boolean {
    return this.isOptionsType(type) || this.isCardOptionsType(type)
  }

  onOptionSourceChange(source: 'manual' | 'api' | 'form') {
    this.editData.optionSource = source;
    if (source === 'form') {
      this.prepareFormOptionSource();
    }
  }

  async onOptionFormChange(formCode: string): Promise<void> {
    this.editData.optionFormCode = formCode || '';
    this.editData.optionFormTextColumn = '';
    this.editData.optionFormValueColumn = 'id';
    this.optionFormColumns = [];

    const selected = this.findFormByCode(this.editData.optionFormCode);
    this.editData.optionFormTableName = selected?.clientFormName || selected?.formName || '';

    if (!this.editData.optionFormCode) {
      this.cdr.detectChanges();
      return;
    }

    await this.loadOptionFormColumns(this.editData.optionFormCode);

    if (this.optionFormColumns.length > 0) {
      this.editData.optionFormTextColumn = this.optionFormColumns[0].value;
    }
    this.cdr.detectChanges();
  }

  async generateOptionsFromSelectedForm(): Promise<void> {
    if (!this.editData?.optionFormCode) {
      this.toasterService.showInfo('Please select a source form.');
      return;
    }

    const selected = this.findFormByCode(this.editData.optionFormCode);
    const tableName = this.editData.optionFormTableName || selected?.clientFormName || selected?.formName || '';
    const textColumn = this.editData.optionFormTextColumn;
    const valueColumn = 'id';

    if (!tableName || !textColumn || !valueColumn) {
      this.toasterService.showInfo('Please choose a source column for Text.');
      return;
    }

    this.isGeneratingFormOptions = true;
    try {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/FormGeneration/LoadDropDownValues`;

      const [textRows, valueRows] = await Promise.all([
        firstValueFrom(this.http.post<any>(url, {
          FormCode: this.editData.optionFormCode || '',
          OptionFieldName: textColumn,
          TableName: tableName,
          FieldName: textColumn,
          RefrenceColumnName: null,
          DataValue: null,
          DataText: null,
          UserEmail: localStorage.getItem('userEmail') || ''
        }, { headers })),
        firstValueFrom(this.http.post<any>(url, {
          FormCode: this.editData.optionFormCode || '',
          OptionFieldName: valueColumn,
          TableName: tableName,
          FieldName: valueColumn,
          RefrenceColumnName: null,
          DataValue: null,
          DataText: null,
          UserEmail: localStorage.getItem('userEmail') || ''
        }, { headers }))
      ]);

      const textList = this.unwrapApiList(textRows);
      const valueList = this.unwrapApiList(valueRows);
      const maxLen = Math.max(textList.length, valueList.length);

      const generatedItems = Array.from({ length: maxLen }).map((_, idx) => {
        const textItem = textList[idx] ?? {};
        const valueItem = valueList[idx] ?? {};
        const text = String(textItem?.dataText ?? textItem?.DataText ?? textItem?.text ?? '').trim();
        const value = String(valueItem?.dataText ?? valueItem?.DataText ?? valueItem?.text ?? '').trim() || text;
        return { text, value };
      }).filter((x) => !!x.text || !!x.value);

      if (generatedItems.length === 0) {
        this.toasterService.showInfo('No option data found in the selected form source.');
        return;
      }

      this.editData.optionItems = generatedItems;
      this.editData.optionSource = 'form';
      this.editData.optionFormTableName = tableName;
      this.editData.optionFormValueColumn = 'id';
      this.toasterService.showSuccess(`Loaded ${generatedItems.length} options from source form.`);
    } catch (error) {
      console.error('Error loading form-based options:', error);
      this.toasterService.showError('Failed to load options from source form columns.');
    } finally {
      this.isGeneratingFormOptions = false;
      this.cdr.detectChanges();
    }
  }

  private unwrapApiList(response: any): any[] {
    const list = response?.apiData ?? response;
    return Array.isArray(list) ? list : [];
  }

  private findFormByCode(formCode: string): any {
    if (!formCode) return null;
    return this.formsList.find((f: any) =>
      String(f?.formCode ?? '').toLowerCase() === String(formCode).toLowerCase()
    );
  }

  private async prepareFormOptionSource(): Promise<void> {
    if (!this.editData) return;

    if (!this.editData.optionFormCode && this.selectedFormCode) {
      this.editData.optionFormCode = this.selectedFormCode;
    }

    const selected = this.findFormByCode(this.editData.optionFormCode);
    if (selected && !this.editData.optionFormTableName) {
      this.editData.optionFormTableName = selected?.clientFormName || selected?.formName || '';
    }

    if (this.editData.optionFormCode) {
      await this.loadOptionFormColumns(this.editData.optionFormCode);
      if (!this.editData.optionFormTextColumn && this.optionFormColumns.length > 0) {
        this.editData.optionFormTextColumn = this.optionFormColumns[0].value;
      }
      this.editData.optionFormValueColumn = 'id';
    } else {
      this.optionFormColumns = [];
      this.editData.optionFormValueColumn = 'id';
    }
    this.cdr.detectChanges();
  }

  private async loadOptionFormColumns(formCode: string): Promise<void> {
    if (!formCode) {
      this.optionFormColumns = [];
      return;
    }

    this.isLoadingOptionFormColumns = true;
    try {
      const columns = await this.formGridSettingService.GetFormGridDataSettingsList(formCode);
      const mapped = (Array.isArray(columns) ? columns : []).map((col: any) => {
        const value = String(col?.fieldName ?? col?.field_name ?? '').trim();
        const label = String(col?.gridLabel ?? col?.grid_label ?? value).trim();
        return { value, label };
      }).filter((x) => !!x.value);

      // Deduplicate by field name while preserving the first label.
      const seen = new Set<string>();
      this.optionFormColumns = mapped.filter((x) => {
        const key = x.value.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    } catch (error) {
      console.error('Error loading option form columns:', error);
      this.optionFormColumns = [];
      this.toasterService.showError('Failed to load columns from selected form.');
    } finally {
      this.isLoadingOptionFormColumns = false;
    }
  }

  addOption() {
    if (!this.editData.optionItems) this.editData.optionItems = []
    this.editData.optionItems.push({ text: '', value: '' })
  }

  removeOption(i: number) {
    this.editData.optionItems.splice(i, 1)
  }

  addCardOption() {
    if (!this.editData.optionItems) this.editData.optionItems = []
    this.editData.optionItems.push({ text: '', value: '', icon: '' })
  }

  addCascadeItem() {
    if (!this.editData.cascadeItems) this.editData.cascadeItems = []
    this.editData.cascadeItems.push({ parent: '', text: '', value: '' })
  }

  removeCascadeItem(i: number) {
    this.editData.cascadeItems!.splice(i, 1)
  }

  saveEdit() {

    if (this.editingParent && this.normalizeControlType(this.editData?.type) === 'currency') {
      this.toasterService.showError('Currency field is not allowed inside nested section/repeater fields.');
      return;
    }

    if (this.editingParent && this.editingParent.fields) {
      this.editingParent.fields[this.editIndex] = this.normalizeField({ ...this.editData });
    } else {
      this.designedFields[this.editIndex] = this.normalizeField({ ...this.editData });
    }
    this.cancelEdit()

  }

  cancelEdit() {

    this.editing = false
    this.editIndex = -1
    this.editingParent = null

  }

  generateJSON() {
    this.generatedJSON = this.buildJSON()
    this.showJsonModal = true
    this.jsonCopied = false
  }

  copyJSON() {
    navigator.clipboard.writeText(JSON.stringify(this.generatedJSON, null, 2))
    this.jsonCopied = true
    setTimeout(() => this.jsonCopied = false, 2000)
  }

  createFormOnly() {
    if (this.hasNestedCurrencyField(this.designedFields)) {
      this.toasterService.showError('Currency field is not allowed inside nested section/repeater fields.');
      return;
    }

    const json = this.buildJSON()
    this.generatedJSON = json
    console.log('Generated Form JSON:', json)

    const anyFieldLocked = (fields: any[]): boolean =>
      fields.some((f: any) => !!f.fieldLock || anyFieldLocked(f.fields ?? []))

    // Do not remove this check, as it is a requirement that at least one field must have Field Lock enabled before creating the form.
    // const hasFieldLock = anyFieldLocked(this.designedFields)
    // if (!hasFieldLock) {
    //   this.toasterService.showError('At least one field must have Field Lock enabled before creating the form.')
    //   return
    // }

    this.createForm(json)
  }

  buildJSON() {
    const usedNames = new Set<string>();

    const makeUniqueName = (rawName: any, fallbackType: any): string => {
      let candidate = this.normalizeFieldName(rawName, fallbackType);
      if (usedNames.has(candidate)) {
        const stamp = this.nextFieldNameTimestamp();
        const maxSlug = Math.max(1, 63 - stamp.length - 1);
        const slug = candidate.replace(/_\d{10,}$/, '').slice(0, maxSlug).replace(/_+$/g, '') || 'field';
        candidate = `${slug}_${stamp}`;
      }
      usedNames.add(candidate);
      return candidate;
    };

    const convert = (f: any) => {
      const type = this.normalizeControlType(f.type);

      const obj: any = {

        type,
        label: f.label || type,
        name: makeUniqueName(f.name, f.type),

        isRequired: !!f.isRequired,
        isEnable: f.isEnable !== false,
        isVisible: f.isVisible !== false,
        fieldLock: !!f.fieldLock,

        regexPattern: f.regexPattern || '',
        controlCss: f.controlCss || 'form-control'

      }

      if (f.placeholder) obj.placeholder = f.placeholder
      if (f.value !== undefined && f.value !== '') obj.value = f.value
      if (f.errorMessage) obj.errorMessage = f.errorMessage
      if (f.dataType) obj.dataType = f.dataType
      if (type === 'currency') {
        obj.currencyType = f.currencyType || 'INR'
        obj.currencySymbol = f.currencySymbol || ''
      }
      if (type === 'range') {
        if (f.min !== undefined) obj.min = f.min
        if (f.max !== undefined) obj.max = f.max
      }
      if (type === 'file') {
        if (f.multiple !== undefined) obj.multiple = f.multiple
        if (f.accept) obj.accept = f.accept
        if (f.controlNo !== undefined) obj.controlNo = f.controlNo
        if (f.recordGuid) obj.recordGuid = f.recordGuid
        if (f.formFieldUniqueName) obj.formFieldUniqueName = f.formFieldUniqueName
      }
      if (type === 'photowithcomment' ||
          type === 'documentwithexpiration' ||
          type === 'documentwithexpirationandremarknote' ||
          type === 'webcamphoto' ||
          type === 'imageannotation') {
        if (f.controlNo !== undefined) obj.controlNo = f.controlNo
        if (f.recordGuid) obj.recordGuid = f.recordGuid
        if (f.formFieldUniqueName) obj.formFieldUniqueName = f.formFieldUniqueName
      }
      if (type === 'otp' && f.otpLength !== undefined) obj.otpLength = f.otpLength
      if (type === 'cascadeselect') {
        if (f.parentLabel) obj.parentLabel = f.parentLabel
        if (f.childLabel) obj.childLabel = f.childLabel
        if (f.cascadeItems?.length) obj.cascadeItems = f.cascadeItems
      }
      if (type === 'counter' && f.counterPrefix) obj.counterPrefix = f.counterPrefix
      if (type === 'formula') {
        if (f.formulaExpression) obj.formulaExpression = f.formulaExpression
        if (f.formulaFields?.length) obj.formulaFields = f.formulaFields
      }
      if (type === 'qrcodedisplay' && f.sourceField) obj.sourceField = f.sourceField
      if (type === 'matrix') {
        if (f.matrixRows !== undefined) obj.matrixRows = f.matrixRows
        if (f.matrixCols !== undefined) obj.matrixCols = f.matrixCols
        if (f.matrixRowHeaders?.length) obj.matrixRowHeaders = f.matrixRowHeaders
        if (f.matrixColHeaders?.length) obj.matrixColHeaders = f.matrixColHeaders
      }
      if (type === 'progressbar') {
        if (f.progressLabel) obj.progressLabel = f.progressLabel
        if (f.currentField) obj.currentField = f.currentField
        if (f.totalField) obj.totalField = f.totalField
        if (f.max !== undefined) obj.max = f.max
      }
      if (f.optionItems?.length) obj.optionItems = this.normalizeOptionItems(f.optionItems)
      if (f.optionSource === 'api') {
        obj.optionSource = f.optionSource
        obj.optionApiUrl = f.optionApiUrl
        obj.optionTextKey = f.optionTextKey
        obj.optionValueKey = f.optionValueKey
      }

      if (f.optionSource === 'form') {
        obj.optionSource = f.optionSource
        obj.optionFormCode = f.optionFormCode
        obj.optionFormTableName = f.optionFormTableName
        obj.optionFormTextColumn = f.optionFormTextColumn
        obj.optionFormValueColumn = 'id'
      }

      if (Array.isArray(f.fields) && f.fields.length)
        obj.fields = f.fields.map(convert)
      else if (this.isContainerType(type))
        obj.fields = []

      return obj

    }

    return {

      id: "generatedForm",
      title: String(this.formConfig.title || '').trim() || 'Untitled Form',
      description: this.formConfig.description || '',
      type: "section",
      layout: this.formConfig.layout || 'vertical',

      fields: this.designedFields.map(convert)

    }

  }


  async createForm(formJson: any) {
    this.operationProgressMessage = 'Creating form, please wait...';
    const existingFormCodes = new Set(this.formsList.map((form: any) =>
      String(form?.formCode ?? '').trim().toLowerCase()
    ).filter(Boolean));
    try {
      const data: any = await this.commonDataUpdateService.createForm(formJson.title, formJson);
      const apiDataText = String(data?.apiData ?? '').trim();
      if (apiDataText.includes('Success')) {
        this.toasterService.showSuccess('Form created successfully');
        this.commonDataUpdateService.notifyFormListChanged();
        await this.loadAllFormsForDropdown();
        const newForms = this.formsList.filter((form: any) => {
          const code = String(form?.formCode ?? '').trim().toLowerCase();
          return code && !existingFormCodes.has(code);
        });
        const matchingNewForms = newForms.filter((form: any) =>
          String(form?.clientFormName ?? '').trim().toLowerCase() ===
          String(formJson.title ?? '').trim().toLowerCase()
        );
        const createdForm = matchingNewForms.length === 1
          ? matchingNewForms[0]
          : newForms.length === 1 ? newForms[0] : null;
        this.newlyCreatedFormCode = String(createdForm?.formCode ?? '');
        this.newlyCreatedFormName = String(
          createdForm?.clientFormName ?? formJson.title ?? 'your new form'
        );
        this.showWorkflowSetupPrompt = true;
      } else {
        const detail = apiDataText || data?.error || data?.message || 'Form creation failed';
        console.error('Form creation failed:', data);
        this.toasterService.showError(detail);
      }
    } catch (err: any) {
      const detail = err?.error?.apiData || err?.error?.error || err?.error?.message || err?.message || 'Error creating form';
      console.error('Error creating form:', err);
      this.toasterService.showError(String(detail));
    } finally {
      this.operationProgressMessage = '';
      this.cdr.detectChanges();
    }
  }

  configureApprovalWorkflow(): void {
    this.showWorkflowSetupPrompt = false;
    void this.router.navigate(['/dashboard/approval-workflow/setup'], {
      queryParams: this.newlyCreatedFormCode
        ? { formCode: this.newlyCreatedFormCode }
        : {}
    });
  }

  dismissWorkflowSetupPrompt(): void {
    this.showWorkflowSetupPrompt = false;
    this.resetDesigner();
    this.newlyCreatedFormCode = '';
    this.newlyCreatedFormName = '';
    this.cdr.detectChanges();
  }

  private hasNestedCurrencyField(fields: FormField[] | undefined, insideContainer = false): boolean {
    if (!Array.isArray(fields) || !fields.length) return false;

    for (const field of fields) {
      const type = this.normalizeControlType(field?.type || '');
      if (insideContainer && type === 'currency') {
        return true;
      }

      const isContainer = type === 'section' || type === 'repeater';
      if (this.hasNestedCurrencyField(field?.fields, insideContainer || isContainer)) {
        return true;
      }
    }

    return false;
  }

  openPreview(): void {
    this.previewSubmitted = false;
    this.showPreview = true;
  }

  get previewRenderFields(): FormField[] {
    return this.flattenPreviewLeafFields(this.designedFields);
  }

  isPreviewContainer(field: FormField): boolean {
    const type = this.normalizeControlType(field?.type || '');
    return type === 'section' || type === 'repeater';
  }

  get previewContainerFields(): FormField[] {
    const result: FormField[] = [];

    const walk = (fields: FormField[] | undefined): void => {
      if (!Array.isArray(fields)) return;

      fields.forEach((field: FormField) => {
        const type = this.normalizeControlType(field?.type || '');
        if (type === 'section' || type === 'repeater') {
          result.push(field);
          walk(field?.fields);
        }
      });
    };

    walk(this.designedFields);
    return result;
  }

  getPreviewContainerChildCount(field: FormField): number {
    return this.flattenPreviewLeafFields(field?.fields).length;
  }

  private flattenPreviewLeafFields(fields: FormField[] | undefined): FormField[] {
    const result: FormField[] = [];

    const walk = (fields: FormField[] | undefined): void => {
      if (!Array.isArray(fields)) return;

      fields.forEach((field: FormField) => {
        const type = this.normalizeControlType(field?.type || '');
        if (type === 'section' || type === 'repeater') {
          walk(field?.fields);
          return;
        }

        result.push(field);
      });
    };

    walk(fields);
    return result;
  }

  closePreview(): void {
    this.showPreview = false;
    this.previewSubmitted = false;
  }

  submitPreviewForm(): void {
    this.previewSubmitted = true;
  }

  startNewPreviewSubmission(): void {
    this.previewSubmitted = false;
  }
}
