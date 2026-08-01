import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  DragDropModule,
  CdkDragDrop,
  moveItemInArray
} from '@angular/cdk/drag-drop';
import { HttpClient } from '@angular/common/http';
import { ChangeDetectorRef } from '@angular/core';
import { AuthService } from '../../../services/AuthService';
import { EnvService } from '../../../services/EnvService';
import { ToastrNotificationService } from '../../../services/ToastrNotification.service';
import { CommonDataUpdateService } from '../../../services/CommonDataUpdate.service';
import { FormCSSService } from '../../../services/FormCSS.service';

interface FormField {
  id: string
  type: string
  name: string
  label: string

  fields?: FormField[]
  optionItems?: { text: string; value: any }[]
  optionSource?: 'manual' | 'api'
  optionApiUrl?: string
  optionTextKey?: string
  optionValueKey?: string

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
  dataType?: string
}

@Component({
  selector: 'app-form-builder',
  standalone: true,
  imports: [CommonModule, FormsModule, DragDropModule],

  template: '',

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

export class FormBuilderDragDropComponent2 implements OnInit {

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

  showJsonModal = false
  showPreview = false
  jsonCopied = false

  formsList: any[] = []
  selectedFormCode = ''
  selectedFormRecordId = ''
  isLoadingForms = false

  dataTypes = [
    { label: 'String', value: 'string' },
    { label: 'Number', value: 'number' },
    { label: 'Decimal', value: 'decimal' },
    { label: 'Boolean', value: 'boolean' },
    { label: 'Date', value: 'date' },
    { label: 'DateTime', value: 'datetime' },
    { label: 'Email', value: 'email' },
    { label: 'URL', value: 'url' },
    { label: 'Phone', value: 'phone' },
    { label: 'JSON', value: 'json' }
  ]

  regexOptions = [
    { label: 'None', value: '' },
    { label: 'Email', value: '^[\\w._%+\\-]+@[\\w.\\-]+\\.[a-zA-Z]{2,}$' },
    { label: 'Phone (intl)', value: '^\\+?[1-9]\\d{1,14}$' },
    { label: 'Phone (US)', value: '^\\+?1?[-.\\s]?\\(?[0-9]{3}\\)?[-.\\s]?[0-9]{3}[-.\\s]?[0-9]{4}$' },
    { label: 'Numbers only', value: '^[0-9]+$' },
    { label: 'Decimal', value: '^[0-9]+(\\.[0-9]+)?$' },
    { label: 'Letters only', value: '^[a-zA-Z]+$' },
    { label: 'Alphanumeric', value: '^[a-zA-Z0-9]+$' },
    { label: 'URL', value: '^(https?:\\/\\/)([\\w\\-.]+)\\.([a-z.]{2,6})([\\/\\w .\\-]*)*\\/?$' },
    { label: 'Date (YYYY-MM-DD)', value: '^\\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])$' },
    { label: 'Time (HH:MM)', value: '^([01]?[0-9]|2[0-3]):[0-5][0-9]$' },
    { label: 'ZIP Code (US)', value: '^\\d{5}(-\\d{4})?$' },
    { label: 'IP Address (v4)', value: '^((25[0-5]|2[0-4]\\d|[01]?\\d\\d?)\\.){3}(25[0-5]|2[0-4]\\d|[01]?\\d\\d?)$' },
    { label: 'Password (min 8, upper, number)', value: '^(?=.*[A-Z])(?=.*\\d).{8,}$' },
    { label: 'No special chars', value: '^[a-zA-Z0-9 _\\-]+$' },
    { label: 'Custom�', value: '__custom__' }
  ]

  controls = [

    // Text Fields
    { icon: '📝', type: 'text', label: 'Text Input' },
    { icon: '📧', type: 'email', label: 'Email' },
    { icon: '🔒', type: 'password', label: 'Password' },
    { icon: '🔗', type: 'url', label: 'URL' },
    { icon: '📞', type: 'tel', label: 'Phone Number' },
    { icon: '🔢', type: 'number', label: 'Number' },
    { icon: '📅', type: 'date', label: 'Date' },
    { icon: '⏰', type: 'time', label: 'Time' },
    { icon: '📄', type: 'textarea', label: 'Text Area' },

    // Selection Fields
    { icon: '📋', type: 'select', label: 'Dropdown Select', options: [] },
    { icon: '🔘', type: 'radio', label: 'Radio Buttons', options: [] },
    { icon: '☑️', type: 'checkbox', label: 'Checkbox' },
    { icon: '🗂️', type: 'multiselect', label: 'Multi-Select', options: [] },

    // Other Fields
    { icon: '📦', type: 'section', label: 'Section (Container)' },
    { icon: '🔄', type: 'repeater', label: 'Repeater' },
    { icon: '🔀', type: 'toggle', label: 'Toggle Switch' },
    { icon: '↔️', type: 'range', label: 'Range Slider', min: 0, max: 100 },
    { icon: '📎', type: 'file', label: 'File Upload', multiple: true },
    { icon: '📍', type: 'gps', label: 'GPS Location' },
    { icon: '👁️', type: 'hidden', label: 'Hidden Field' }

  ]

  controlGroups = [
    {
      title: 'Text Fields',
      fields: [
        { icon: '📝', type: 'text', label: 'Text Input' },
        { icon: '📧', type: 'email', label: 'Email' },
        { icon: '🔒', type: 'password', label: 'Password' },
        { icon: '🔗', type: 'url', label: 'URL' },
        { icon: '📞', type: 'tel', label: 'Phone Number' },
        { icon: '🔢', type: 'number', label: 'Number' },
        { icon: '📅', type: 'date', label: 'Date' },
        { icon: '⏰', type: 'time', label: 'Time' },
        { icon: '📄', type: 'textarea', label: 'Text Area' },

      ]
    },
    {
      title: 'Selection Fields',
      fields: [
        { icon: '☑️', type: 'checkbox', label: 'Checkbox' },
        { icon: '📋', type: 'select', label: 'Dropdown Select', options: [] },
        { icon: '🔘', type: 'radio', label: 'Radio Buttons', options: [] },
        { icon: '🗂️', type: 'multiselect', label: 'Multi-Select', options: [] },

      ]
    },
    {
      title: 'Other Fields',
      fields: [
        { icon: '📦', type: 'section', label: 'Section (Container)' },
        // { icon: '🔄', type: 'repeater', label: 'Repeater' },
        { icon: '🔀', type: 'toggle', label: 'Toggle Switch' },
        { icon: '↔️', type: 'range', label: 'Range Slider', min: 0, max: 100 },
        { icon: '📎', type: 'file', label: 'File Upload', multiple: true },
        // { icon: '📍', type: 'gps', label: 'GPS Location' },
        // { icon: '👁️', type: 'hidden', label: 'Hidden Field' }
      ]
    }
  ]

  constructor(private http: HttpClient,
    private authService: AuthService,
    private envService: EnvService,
    private toasterService: ToastrNotificationService,
    private commonDataUpdateService: CommonDataUpdateService,
    private formCssService: FormCSSService,
    private cdr: ChangeDetectorRef) {

  }

  async ngOnInit(): Promise<void> {
    await this.loadAllFormsForDropdown();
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
      this.toasterService.showInfo('Selected form not found.');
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

    try {
      const currentJson = this.buildJSON();
      const result = await this.commonDataUpdateService.updateForm(
        this.selectedFormCode,
        this.formConfig.title || '',
        currentJson
      );

      const responseText = String(result?.apidata || result?.apiData || result || '');
      if (responseText.toLowerCase().startsWith('success')) {
        this.toasterService.showSuccess('Form updated successfully.');
        await this.loadAllFormsForDropdown();
      } else {
        this.toasterService.showError(responseText || 'Form update failed.');
      }
    } catch (error) {
      console.error('Error updating form:', error);
      this.toasterService.showError('Error updating form.');
    }
  }

  async deleteSelectedForm(): Promise<void> {
    debugger;
    if (!this.selectedFormCode || !this.selectedFormRecordId) {
      this.toasterService.showInfo('Please select a form to delete.');
      return;
    }

    const confirmed = window.confirm(`Delete form \"${this.formConfig.title || this.selectedFormCode}\"?`);
    if (!confirmed) return;

    const formDeleted = await this.updateFormCssColumn('IsDelete', true, 'boolean');
     const formActive = await this.updateFormCssColumn('IsActive', false, 'boolean');

    if (formDeleted && formActive) {
      this.toasterService.showSuccess('Form deleted successfully.');
      this.resetDesignerState();
      await this.loadAllFormsForDropdown();
    }
  }

  private async updateFormCssColumn(columnName: string, value: any, fieldDataType: string): Promise<boolean> {
    try {
      const payload = {
        TableName: 'FormCss',
        Action: 'UPDATE',
        RecordId: this.selectedFormRecordId,
        JsonData: JSON.stringify({
          columnName,
          UpdatedData: value,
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
      if ((error as any)?.status === 401) {
        this.toasterService.showError('Unauthorized. Please login again.');
        return false;
      }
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
    this.cdr.detectChanges();
  }

  public resetDesigner(): void {
    this.resetDesignerState();
  }

  private loadFormJsonIntoDesigner(form: any): void {
    const parsed = this.parseFormJsonSafely(form?.formJson);
    if (!parsed) {
      this.toasterService.showInfo('No form JSON found for selected form.');
      return;
    }

    this.formConfig.title = form?.clientFormName || parsed.title || form?.formName || this.formConfig.title;
    this.formConfig.description = parsed.description || '';
    this.formConfig.layout = parsed.layout || 'vertical';
    this.designedFields = this.mapIncomingFields(parsed.fields || []);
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
    const generatedId = 'field_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
    const type = field?.type || 'text';
    const mapped: FormField = {
      id: field?.id || generatedId,
      type,
      name: field?.name || `${type}_${Date.now()}`,
      label: field?.label || type,
      fields: undefined,
      optionItems: Array.isArray(field?.optionItems) ? field.optionItems : [],
      optionSource: field?.optionSource || 'manual',
      optionApiUrl: field?.optionApiUrl || '',
      optionTextKey: field?.optionTextKey || 'name',
      optionValueKey: field?.optionValueKey || 'id',
      placeholder: field?.placeholder || field?.label || '',
      value: field?.value,
      isRequired: !!field?.isRequired,
      isEnable: field?.isEnable !== false,
      isVisible: field?.isVisible !== false,
      fieldLock: !!(field?.fieldLock ?? field?.readonly),
      regexPattern: field?.regexPattern || '',
      controlCss: field?.controlCss || 'form-control',
      errorMessage: field?.errorMessage || `${field?.label || type} is required`,
      min: field?.min,
      max: field?.max,
      multiple: field?.multiple,
      dataType: field?.dataType || this.defaultDataType(type)
    };

    if ((type === 'section' || type === 'repeater') && Array.isArray(field?.fields)) {
      mapped.fields = this.mapIncomingFields(field.fields);
    }

    return mapped;
  }

  createField(c: any): FormField {

    return {

      id: 'field_' + Date.now(),

      type: c.type,
      label: c.label,

      name: c.type + '_' + Date.now(),

      fields: (c.type == 'section' || c.type == 'repeater') ? [] : undefined,

      optionItems: [],
      optionSource: 'manual',
      optionApiUrl: '',
      optionTextKey: 'name',
      optionValueKey: 'id',

      placeholder: c.label,
      value: undefined,

      isRequired: false,
      isEnable: true,
      isVisible: true,
      fieldLock: false,

      regexPattern: '',
      controlCss: 'form-control',
      errorMessage: c.label + ' is required',
      dataType: this.defaultDataType(c.type),

      ...(c.type === 'range' && { min: c.min ?? 0, max: c.max ?? 100 }),
      ...(c.type === 'file' && { multiple: c.multiple ?? false })

    }

  }

  dropRoot(event: CdkDragDrop<any>) {

    if (event.previousContainer === event.container) {

      moveItemInArray(
        this.designedFields,
        event.previousIndex,
        event.currentIndex
      )

      return
    }

    const control = event.item.data

    this.designedFields.push(
      this.createField(control)
    )

    this.cdr.detectChanges()

  }

  dropInside(event: CdkDragDrop<any>, parent: FormField) {

    if (!parent.fields) parent.fields = []

    if (event.previousContainer === event.container) {

      moveItemInArray(
        parent.fields,
        event.previousIndex,
        event.currentIndex
      )

    }
    else {

      const control = event.item.data

      parent.fields.push(
        this.createField(control)
      )

    }

    this.cdr.detectChanges()

  }

  removeField(i: number) {
    this.designedFields.splice(i, 1)
  }

  editField(i: number) {

    this.editIndex = i
    this.editData = { ...this.designedFields[i] }
    this.editing = true

  }

  /** When label changes, keep the _timestamp suffix but update the slug part */
  onLabelChange(newLabel: string) {
    const currentName: string = this.editData.name || ''
    // Extract trailing _<digits> timestamp suffix
    const match = currentName.match(/(_\d+)$/)
    const suffix = match ? match[1] : ('_' + Date.now())
    const slug = newLabel.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'field'
    this.editData.name = slug + suffix
    this.editData.errorMessage = newLabel + ' is required'
    this.editData.placeholder = newLabel
  }

  isInputType(type: string): boolean {
    return ['text', 'email', 'password', 'url', 'tel', 'number', 'textarea', 'date', 'time'].includes(type)
  }

  isRegexType(type: string): boolean {
    return ['text', 'email', 'url', 'tel', 'textarea'].includes(type)
  }

  defaultDataType(type: string): string {
    const map: Record<string, string> = {
      text:       'string',
      email:      'email',
      password:   'string',
      url:        'url',
      tel:        'phone',
      number:     'number',
      date:       'date',
      time:       'datetime',
      textarea:   'string',
      select:     'string',
      multiselect:'json',
      radio:      'string',
      checkbox:   'boolean',
      toggle:     'boolean',
      range:      'number',
      file:       'string',
      gps:        'json',
      hidden:     'string',
      section:    'json',
      repeater:   'json'
    }
    return map[type] ?? 'string'
  }

  isOptionsType(type: string): boolean {
    return ['select', 'multiselect', 'radio'].includes(type)
  }

  addOption() {
    if (!this.editData.optionItems) this.editData.optionItems = []
    this.editData.optionItems.push({ text: '', value: '' })
  }

  removeOption(i: number) {
    this.editData.optionItems.splice(i, 1)
  }

  saveEdit() {

    this.designedFields[this.editIndex] = { ...this.editData }
    this.cancelEdit()

  }

  cancelEdit() {

    this.editing = false
    this.editIndex = -1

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
    const json = this.buildJSON()
    this.generatedJSON = json
    console.log('Generated Form JSON:', json)
    this.createForm(json)
  }

  buildJSON() {

    const convert = (f: any) => {

      const obj: any = {

        type: f.type,
        label: f.label,
        name: f.name,

        isRequired: f.isRequired,
        isEnable: f.isEnable,
        isVisible: f.isVisible,
        fieldLock: !!f.fieldLock,

        regexPattern: f.regexPattern,
        controlCss: f.controlCss

      }

      if (f.placeholder) obj.placeholder = f.placeholder
      if (f.value !== undefined && f.value !== '') obj.value = f.value
      if (f.errorMessage) obj.errorMessage = f.errorMessage
      if (f.dataType) obj.dataType = f.dataType
      if (f.optionItems?.length) obj.optionItems = f.optionItems
      if (f.optionSource === 'api') {
        obj.optionSource = f.optionSource
        obj.optionApiUrl = f.optionApiUrl
        obj.optionTextKey = f.optionTextKey
        obj.optionValueKey = f.optionValueKey
      }

      if (f.fields?.length)
        obj.fields = f.fields.map(convert)

      return obj

    }

    return {

      id: "generatedForm",
      title: this.formConfig.title || 'Untitled Form',
      description: this.formConfig.description || '',
      type: "section",
      layout: this.formConfig.layout,

      fields: this.designedFields.map(convert)

    }

  }


  async createForm(formJson: any) {
    this.commonDataUpdateService.createForm(formJson.title, formJson).then((data: any) => {
      try {        if (data.apidata.toString().includes('Success')) {
          console.log('Form created successfully:', data.apidata);
          this.toasterService.showSuccess('Form created successfully');
        } else {
          console.log('Form creation failed:', data.apidata);
          this.toasterService.showError('Form creation failed');
        }
      } catch (e) {
        console.log('Error processing response:', e);
      }
    }).catch((err) => {
      console.error('Error creating form:', err);
      this.toasterService.showError('Error creating form');
    });
  }
}




