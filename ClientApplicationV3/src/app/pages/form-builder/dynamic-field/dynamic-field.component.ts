
import { Component, Input, OnInit, OnChanges, OnDestroy, SimpleChanges, ChangeDetectorRef, inject, effect } from '@angular/core';
import { FormGroup, ReactiveFormsModule, FormControl } from '@angular/forms';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpEvent, HttpEventType, HttpResponse } from '@angular/common/http';
import { firstValueFrom, Subject } from 'rxjs';
import { filter, take, takeUntil } from 'rxjs/operators';
import { AuthService } from '../../../services/AuthService';
import { ToastrNotificationService } from '../../../services/ToastrNotification.service';
import { EnvService } from '../../../services/EnvService';
import { DatePipe } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { LanguageService } from '../../../services/Language.service';

@Component({
  selector: 'app-dynamic-field',
  standalone: true,
  host: { class: 'theme-light' },
  imports: [CommonModule, ReactiveFormsModule, FormsModule, MatIconModule, DragDropModule],
  templateUrl: './dynamic-field.component.html'
})
export class DynamicFieldComponent implements OnInit, OnChanges, OnDestroy {

  @Input() field!: any;
  @Input() group!: FormGroup;
  @Input() formCode: string = '';
  @Input() userEmail: string = '';
  @Input() operationRecordId: string = 'New';
  @Input() recordGuid: string = 'New';
  @Input() controlNo: number = 0;
  @Input() isRepeaterRow: boolean = false;

  private static nextInstanceId = 0;
  private readonly instanceId = 'df_' + (++DynamicFieldComponent.nextInstanceId);
  private readonly uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  private readonly placeholderGuid = '00000000-0000-0000-0000-000000000001';
  hasPersistedSignature = false;

  /**
   * Keeps DOM IDs unique across repeater rows while preserving the original
   * field.name-based IDs outside repeaters (e.g. canvas#field_sig_canvas).
   */
  get domFieldKey(): string {
    const base = String(this.field?.name ?? '');
    return this.isRepeaterRow && base ? `${this.instanceId}_${base}` : base;
  }

  /**
   * In edit mode, existing persisted signatures remain read-only, while newly
   * added blank repeater rows can still be signed and cleared.
   */
  get isSignatureReadOnly(): boolean {
    return this.operationRecordId !== 'New' && !(this.isRepeaterRow && !this.hasPersistedSignature);
  }

  private isValidRecordUuid(value: any): value is string {
    return typeof value === 'string' && this.uuidPattern.test(value) && value !== this.placeholderGuid;
  }

  /**
   * Returns the UUID belonging strictly to THIS repeater row's field instance.
   * Never falls back to the parent form's operationRecordId.
   */
  private getRowExistingUuid(fieldName?: string): string | null {
    const name = fieldName || this.field?.name;
    const fromControl = name ? this.group?.get(name)?.value : '';
    if (this.isValidRecordUuid(fromControl)) {
      return fromControl;
    }
    if (this.isValidRecordUuid(this.operationRecordIdOnEdit)) {
      return this.operationRecordIdOnEdit;
    }
    return null;
  }

  dragActive: { [key: string]: boolean } = {};
  uploadedFiles: { [key: string]: File[] } = {};
  allFileList: any[] = [];
  filteredFileList: { [key: string]: any[] } = {};
  photoCommentForm: FormGroup = new FormGroup({});
  newUploadRecordId: any = '';

  // Injected services

  // Add your other services here:
  // protected authService = inject(AuthService);
  // protected envService = inject(EnvironmentService);
  // protected toastrNotificationService = inject(ToastrNotificationService);

  // Component state
  hideProgressBar = false;
  operationRecordIdOnEdit = '';
  tempFileList: any[] = [];
  formJsonSchema: any[] = [];
  private destroy$ = new Subject<void>();

  //     OTP                                                    
  otpValues: { [fieldName: string]: string[] } = {};

  //     Currency pricing calculator                            
  private currencyPricingSubscriptions = new Set<string>();

  //     Duration                                               
  durationValues: { [fieldName: string]: { h: string; m: string; s: string } } = {};
  durationSeconds: { [fieldName: string]: number } = {};
  durationRunning: { [fieldName: string]: boolean } = {};
  private durationTimers: { [fieldName: string]: any } = {};

  //     Tags                                                    
  tagInputValues: { [fieldName: string]: string } = {};
  tagLists: { [fieldName: string]: string[] } = {};

  //     Rating                                                  
  ratingHover: { [fieldName: string]: number } = {};

  //     Autocomplete                                            
  autocompleteInput: { [fieldName: string]: string } = {};
  autocompleteFiltered: { [fieldName: string]: any[] } = {};
  autocompleteOpen: { [fieldName: string]: boolean } = {};

  //     CascadeSelect                                           
  cascadeChildOptions: { [fieldName: string]: any[] } = {};
  private cascadeParentOptionsCache = new WeakMap<object, {
    items: any[];
    options: { value: string; text: string }[];
  }>();

  //     Matrix                                                  
  matrixData: { [fieldName: string]: string[][] } = {};
  matrixColHeadersData: { [fieldName: string]: string[] } = {};
  matrixSelectedRows: { [fieldName: string]: Set<number> } = {};
  matrixSelectedCols: { [fieldName: string]: Set<number> } = {};

  //     Voice Input                                              
  voiceListening: { [fieldName: string]: boolean } = {};
  private voiceRecognitions: { [fieldName: string]: any } = {};

  //     Webcam Photo                                             
  webcamStreams: { [fieldName: string]: MediaStream | null } = {};
  webcamCaptured: { [fieldName: string]: string } = {};

  //     Image Annotation                                         
  annotationImages: { [fieldName: string]: string } = {};
  annotationDrawing: { [fieldName: string]: boolean } = {};
  annotationCtx: { [fieldName: string]: CanvasRenderingContext2D | null } = {};
  private annotationLastPos: { [fieldName: string]: { x: number; y: number } | null } = {};
  webcamModalOpen: { [fieldName: string]: boolean } = {};
  annotationModalOpen: { [fieldName: string]: boolean } = {};
  annotationTool: { [fieldName: string]: string } = {};
  annotationColor: { [fieldName: string]: string } = {};
  annotationLineWidth: { [fieldName: string]: number } = {};
  annotationHistory: { [fieldName: string]: ImageData[] } = {};
  private annotationStartPos: { [fieldName: string]: { x: number; y: number } | null } = {};
  private annotationSnapshot: { [fieldName: string]: ImageData | null } = {};
  annotationTextInput: { [fieldName: string]: string } = {};

  //     Signature                                                 
  signatureDrawing: { [fieldName: string]: boolean } = {};
  signatureCtx: { [fieldName: string]: CanvasRenderingContext2D | null } = {};
  signatureEmpty: { [fieldName: string]: boolean } = {};
  private signatureLastPos: { [fieldName: string]: { x: number; y: number } | null } = {};

  //     Status Badge                                              
  readonly defaultStatusOptions = [
    { text: 'Pending', value: 'pending' },
    { text: 'Approved', value: 'approved' },
    { text: 'Rejected', value: 'rejected' }
  ];

  constructor(private http: HttpClient, private authService: AuthService,
    private envService: EnvService,
    private toastrNotificationService: ToastrNotificationService,
    private datePipe: DatePipe,
    private cdr: ChangeDetectorRef,
    private readonly languageService: LanguageService) {
    effect(() => {
      this.languageService.currentLanguage();
      this.languageService.dynamicTranslations();
      this.cdr.markForCheck();
    });
  }

  translatedText(field: any, property: 'label' | 'placeholder' | 'errorMessage'): string {
    const translations = field?.[`${property}Translations`];
    const stored = translations?.[this.languageService.currentLanguage()];
    if (stored) return stored;
    const original = field?.[property] || '';
    if (!original || this.languageService.currentLanguage() === 'en') return original;
    const translated = this.languageService.getDynamicTranslation(original);
    if (!translated) this.languageService.ensureDynamicTranslation(original);
    return translated || original;
  }

  translatedOptionText(option: any): string {
    return option?.textTranslations?.[this.languageService.currentLanguage()] || option?.text || '';
  }

  ngOnInit() {
    // Initialize uploads and sub-controls early if inputs are available
    if (this.field && this.group) {
      this.initializeSubControls();
    }
    this.initializeUploads();

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const fileTypes = ['file', 'photowithcomment', 'documentwithexpiration', 'documentwithexpirationandremarknote', 'webcamphoto', 'imageannotation'];

    // Load files if record is being edited (not 'New').
    // Inside a repeater row, only fetch files when THIS row already owns its own UUID.
    if (this.operationRecordId && this.operationRecordId !== 'New' && this.formCode) {
      const canLoadOnInit = !this.isRepeaterRow || !!this.getRowExistingUuid(this.field?.name);
      if (canLoadOnInit) {
        setTimeout(() => {
          this.refreshFileList();
        }, 100);
      } else {
        this.allFileList = [];
        this.filteredFileList = {};
      }
    }

    // If operationRecordId is not a UUID (e.g. integer primary key), or when a repeater row
    // is patched with its own saved UUID (or reset to empty), keep the file list synced.
    if (this.field && fileTypes.includes(this.field.type) && this.group) {
      const ctrl = this.group.get(this.field.name);
      if (ctrl) {
        ctrl.valueChanges.pipe(
          takeUntil(this.destroy$)
        ).subscribe((v: string) => {
          if (v && uuidRegex.test(v) && v !== this.placeholderGuid) {
            if (this.allFileList.length === 0 || (this.isRepeaterRow && v !== this.operationRecordIdOnEdit)) {
              if (this.isRepeaterRow) {
                this.operationRecordIdOnEdit = v;
              }
              this.refreshFileList();
            }
          } else if (this.isRepeaterRow && !v) {
            this.operationRecordIdOnEdit = '';
            this.allFileList = [];
            this.filteredFileList = {};
            this.cdr.markForCheck();
          }
        });
      }
    }
  }

  ngOnDestroy(): void {
    Object.keys(this.durationTimers).forEach(fieldName => this.stopDuration(fieldName));
    this.destroy$.next();
    this.destroy$.complete();
  }

  ngOnChanges(changes: SimpleChanges): void {
    // If a repeater row is rebound to a different FormGroup, reset per-instance file/signature state
    if (changes['group'] && !changes['group'].firstChange && this.isRepeaterRow) {
      this.operationRecordIdOnEdit = '';
      this.allFileList = [];
      this.filteredFileList = {};
      this.hasPersistedSignature = false;
    }
    // Check if field or group changed
    if ((changes['field'] || changes['group']) && this.field && this.group) {
      this.initializeSubControls();
    }
    // When operationRecordId changes, refresh file list and pre-populate _guid controls
    if (changes['operationRecordId']) {
      setTimeout(async () => {
        if (this.isRepeaterRow) {
          // Never stamp parent operationRecordId into repeater rows; only load this row's own UUID.
          if (this.formCode && this.getRowExistingUuid(this.field?.name)) {
            await this.refreshFileList();
          } else {
            this.allFileList = [];
            this.filteredFileList = {};
            this.cdr.markForCheck();
          }
          return;
        }
        if (this.operationRecordId && this.operationRecordId !== 'New' && this.formCode) {
          // Pre-populate _guid sub-controls so the file list API uses the correct container GUID
          this.populateGuidControls(this.operationRecordId);
          await this.refreshFileList();
        } else {
          // Clear file list for new records
          this.allFileList = [];
          this.filteredFileList = {};
        }
      }, 100);
    }
  }

  /**
   * Sets _guid sub-controls to the given GUID for all file-upload field types.
   * Called when opening a record in edit mode so uploaded files resolve correctly.
   */
  private populateGuidControls(recordId: string): void {
    // Repeater rows must keep their own independent UUIDs generated on first upload.
    if (this.isRepeaterRow) return;
    const fileTypes = ['file', 'photowithcomment', 'documentwithexpiration', 'documentwithexpirationandremarknote'];
    if (!this.field || !fileTypes.includes(this.field.type)) return;

    const fieldName = this.field.name;

    // Set the main control to the record ID (container GUID)
    const mainControl = this.group.get(fieldName);
    if (mainControl && !mainControl.value) {
      mainControl.setValue(recordId);
    }

    // Set the _guid sub-control
    const guidControl = this.group.get(fieldName + '_guid');
    if (guidControl) {
      guidControl.setValue(recordId);
    }
  }

  initializeUploads(): void {
    // Initialize uploadedFiles storage for file fields
    if (!this.field) return;

    const fileTypes = ['file', 'photowithcomment', 'documentwithexpiration', 'documentwithexpirationandremarknote', 'webcamphoto', 'imageannotation'];
    if (fileTypes.includes(this.field.type)) {
      this.uploadedFiles[this.field.name] = [];
    }
  }

  initializeSubControls(): void {
    if (!this.field || !this.group) return;

    const fieldName = this.field.name;
    const fieldType = this.field.type;

    if (fieldType === 'currency') {
      this.initializeCurrencyPricing(fieldName);
    }

    // Initialize sub-controls for datetime field
    if (fieldType === 'datetime') {
      this.ensureControl(fieldName + '_time');
    }

    // Initialize sub-controls for photowithcomment field
    if (fieldType === 'photowithcomment') {
      this.ensureControl(fieldName + '_comment');
      this.ensureControl(fieldName + '_guid');
    }

    // Initialize sub-controls for documentwithexpiration field
    if (fieldType === 'documentwithexpiration') {
      this.ensureControl(fieldName + '_from_date');
      this.ensureControl(fieldName + '_to_date');
      this.ensureControl(fieldName + '_guid');
    }

    // Initialize sub-controls for documentwithexpirationandremarknote field
    if (fieldType === 'documentwithexpirationandremarknote') {
      this.ensureControl(fieldName + '_from_date');
      this.ensureControl(fieldName + '_to_date');
      this.ensureControl(fieldName + '_remark');
      this.ensureControl(fieldName + '_guid');
    }

    // Initialize sub-controls for daterange field
    if (fieldType === 'daterange') {
      this.ensureControl(fieldName + '_from');
      this.ensureControl(fieldName + '_to');

      // When the main control is patched externally (e.g. edit / view mode),
      // split the stored "from|to" value back into the two sub-controls.
      const mainCtrl = this.group.get(fieldName);
      if (mainCtrl) {
        // Populate immediately if the control already carries a value
        const cv = String(mainCtrl.value || '');
        if (cv) {
          const parts = cv.split('|');
          this.group.get(fieldName + '_from')?.setValue(parts[0] || '', { emitEvent: false });
          this.group.get(fieldName + '_to')?.setValue(parts[1] || '', { emitEvent: false });
        }
        // Subscribe for future external patches (patchValue / setValue on the form)
        mainCtrl.valueChanges.pipe(takeUntil(this.destroy$)).subscribe((v: string) => {
          const parts = (v || '').split('|');
          const from = parts[0] || '';
          const to   = parts[1] || '';
          const fromCtrl = this.group.get(fieldName + '_from');
          const toCtrl   = this.group.get(fieldName + '_to');
          if (fromCtrl && fromCtrl.value !== from) fromCtrl.setValue(from, { emitEvent: false });
          if (toCtrl   && toCtrl.value   !== to)   toCtrl.setValue(to,   { emitEvent: false });
        });
      }
    }

    // Initialize sub-controls for cascadeselect field
    if (fieldType === 'cascadeselect') {
      this.ensureControl(fieldName + '_parent');
    }

    // Restore signature canvas when control is patched in edit mode
    if (fieldType === 'signature') {
      const ctrl = this.group.get(fieldName);
      if (ctrl) {
        // If the control already has a value (patched before this runs), draw it
        const existing = ctrl.value;
        if (existing && typeof existing === 'string' && existing.startsWith('data:image')) {
          if (this.operationRecordId !== 'New') {
            this.hasPersistedSignature = true;
          }
          setTimeout(() => this.restoreSignatureCanvas(fieldName, existing), 150);
        }
        // Subscribe so future external patches (patchValue in edit mode) redraw or clear
        ctrl.valueChanges.pipe(takeUntil(this.destroy$)).subscribe((v: string) => {
          if (v && typeof v === 'string' && v.startsWith('data:image')) {
            setTimeout(() => this.restoreSignatureCanvas(fieldName, v), 50);
          } else if (!v) {
            this.signatureEmpty[fieldName] = true;
            const canvas = document.getElementById(this.domFieldKey + '_sig_canvas') as HTMLCanvasElement;
            const ctx = canvas ? (this.signatureCtx[fieldName] || canvas.getContext('2d')) : null;
            if (canvas && ctx) {
              ctx.clearRect(0, 0, canvas.width, canvas.height);
            }
          }
        });
      }
    }

    // If already in edit mode when sub-controls are first created, seed the _guid value
    if (this.operationRecordId && this.operationRecordId !== 'New') {
      this.populateGuidControls(this.operationRecordId);
    }
  }

  private initializeCurrencyPricing(fieldName: string): void {
    const control = this.group.get(fieldName);
    const currentValue = this.toCurrencyNumber(control?.value);
    const initialPriceControl = this.ensureControl(fieldName + '_initial_price');
    const profitPercentControl = this.ensureControl(fieldName + '_profit_percent');
    const sellingPriceControl = this.ensureControl(fieldName + '_selling_price');
    const gstPercentControl = this.ensureControl(fieldName + '_gst_percent');
    const totalControl = this.ensureControl(fieldName + '_total');
    const discountPercentControl = this.ensureControl(fieldName + '_discount_percent');

    if (initialPriceControl.value === '' || initialPriceControl.value === null) {
      initialPriceControl.setValue(currentValue, { emitEvent: false });
      profitPercentControl.setValue(0, { emitEvent: false });
      sellingPriceControl.setValue(currentValue, { emitEvent: false });
      gstPercentControl.setValue(0, { emitEvent: false });
      totalControl.setValue(currentValue, { emitEvent: false });
      discountPercentControl.setValue(0, { emitEvent: false });
    }

    if (control && !this.currencyPricingSubscriptions.has(fieldName)) {
      this.currencyPricingSubscriptions.add(fieldName);
      control.valueChanges.pipe(takeUntil(this.destroy$)).subscribe((value: any) => {
        const amount = this.toCurrencyNumber(value);
        initialPriceControl.setValue(amount, { emitEvent: false });
        profitPercentControl.setValue(0, { emitEvent: false });
        sellingPriceControl.setValue(amount, { emitEvent: false });
        gstPercentControl.setValue(0, { emitEvent: false });
        totalControl.setValue(amount, { emitEvent: false });
        discountPercentControl.setValue(0, { emitEvent: false });
      });
    }
  }

  calculateCurrencyPrices(fieldName: string): void {
    const initialPrice = Math.max(0, this.toCurrencyNumber(this.group.get(fieldName + '_initial_price')?.value));
    const profitPercent = Math.max(0, this.toCurrencyNumber(this.group.get(fieldName + '_profit_percent')?.value));
    const gstPercent = Math.max(0, this.toCurrencyNumber(this.group.get(fieldName + '_gst_percent')?.value));
    const discountPercent = Math.min(100, Math.max(0, this.toCurrencyNumber(this.group.get(fieldName + '_discount_percent')?.value)));

    const sellingPrice = this.roundCurrency(initialPrice + (initialPrice * profitPercent / 100));
    const total = this.roundCurrency(sellingPrice + (sellingPrice * gstPercent / 100));
    const finalPrice = this.roundCurrency(total - (total * discountPercent / 100));

    this.group.get(fieldName + '_selling_price')?.setValue(sellingPrice, { emitEvent: false });
    this.group.get(fieldName + '_total')?.setValue(total, { emitEvent: false });
    this.group.get(fieldName + '_discount_percent')?.setValue(discountPercent, { emitEvent: false });

    const control = this.group.get(fieldName);
    control?.setValue(finalPrice, { emitEvent: false });
    control?.markAsDirty();
    control?.markAsTouched();
  }

  private toCurrencyNumber(value: any): number {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  private roundCurrency(value: number): number {
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  /**
   * Ensures that a form control exists in the FormGroup.
   * If it doesn't exist, creates it with an empty value.
   * This prevents "Cannot find control" errors when template binds to it.
   * @param controlName - The name of the control to ensure exists
   */
  ensureControl(controlName: string): FormControl {
    if (!this.group) {
      console.warn('FormGroup not available. Cannot ensure control:', controlName);
      return new FormControl('');
    }

    let control = this.group.get(controlName) as FormControl;
    if (!control) {
      control = new FormControl('');
      try {
        this.group.addControl(controlName, control);
      } catch (error) {
        console.warn(`Failed to add control '${controlName}':`, error);
      }
    }
    return control;
  }

  getErrorMessage(): string {
    const control = this.group.get(this.field.name);
    if (!control || !control.errors || !control.touched) return '';

    // Use the field's own error message if set
    if (this.translatedText(this.field, 'errorMessage')) return this.translatedText(this.field, 'errorMessage');

    const errors = control.errors;
    if (errors['required']) return this.translatedText(this.field, 'label') + ' is required';
    if (errors['email']) return 'Invalid email format';
    if (errors['minlength']) return 'Minimum length not met';
    if (errors['maxlength']) return 'Maximum length exceeded';
    if (errors['pattern']) return 'Invalid format';

    return 'Invalid field';
  }

  // Handle multi-select checkboxes (uses option.value as key)
  getMultiSelectControl(fieldName: string, optionValue: string): FormControl {
    const controlName = `${fieldName}_${String(optionValue).replace(/\s+/g, '_')}`;
    let control = this.group.get(controlName) as FormControl;
    if (!control) {
      control = new FormControl(false);
      this.group.addControl(controlName, control);
    }
    return control;
  }

  // Handle GPS capture
  captureGps(fieldName: string) {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const val = `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`;
        const control = this.group.get(fieldName);
        if (control) control.setValue(val);
      },
      () => {
        const control = this.group.get(fieldName);
        if (control) control.setValue('Location unavailable');
      }
    );
  }

  // Drag and drop handlers
  onDragOver(event: DragEvent, fieldName: string) {
    event.preventDefault();
    event.stopPropagation();
    this.dragActive[fieldName] = true;
  }

  onDragLeave(event: DragEvent, fieldName: string) {
    event.preventDefault();
    event.stopPropagation();
    this.dragActive[fieldName] = false;
  }

  onDrop(event: DragEvent, fieldName: string) {
    event.preventDefault();
    event.stopPropagation();
    this.dragActive[fieldName] = false;

    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      this.processFiles(files, fieldName);
    }
  }

  processFiles(files: FileList, fieldName: string) {
    const control = this.group.get(fieldName);
    if (!control) return;

    const filesArray = Array.from(files);

    if (this.field.multiple) {
      // For multiple files, append to existing
      this.uploadedFiles[fieldName] = [
        ...(this.uploadedFiles[fieldName] || []),
        ...filesArray
      ];
      const fileNames = this.uploadedFiles[fieldName].map(f => f.name);
      control.setValue(fileNames);
    } else {
      // For single file, replace
      this.uploadedFiles[fieldName] = [filesArray[0]];
      control.setValue(filesArray[0].name);
    }

    // Mark control as touched
    control.markAsTouched();

    // Trigger file upload for each file
    filesArray.forEach((file, index) => {
      this.uploadFileToServer(file, fieldName, index);
    });
  }

  /**
   * Upload individual file to server
   * @param file - File to upload
   * @param fieldName - Field name (column name)
   * @param fileIndex - Index of file in the upload list
   */
  private async uploadFileToServer(file: File, fieldName: string, fileIndex: number): Promise<void> {
    // Get required parameters from @Input properties or field object
    const formCode = this.formCode;
    const userEmail = localStorage.getItem('userEmail') || this.userEmail || '';
    const rowUuid = this.isRepeaterRow ? this.getRowExistingUuid(fieldName) : null;
    const operationRecordIdOnEdit = this.isRepeaterRow
      ? (rowUuid || 'New')
      : (this.operationRecordIdOnEdit || this.operationRecordId || 'New');
    const columnName = fieldName;
    const controlNo = this.controlNo || this.field.controlNo || 0;
    // In edit mode use the actual record ID as the container GUID so uploaded
    // files are linked directly to the existing record in form_document_details.
    // For repeater rows, send 'New' until this row receives its own recordIdForTableJoin.
    const recordGuid = this.isRepeaterRow
      ? (rowUuid || 'New')
      : ((this.operationRecordId && this.operationRecordId !== 'New')
          ? this.operationRecordId
          : (this.recordGuid || this.field.recordGuid || 'New'));

    // Create file object for progress tracking
    const fileObject = {
      file,
      name: file.name,
      size: file.size,
      progress: 0,
      status: 'uploading'
    };

    try {
      // Call the upload method
      await this.uploadFile(
        file,
        fileObject,
        formCode,
        userEmail,
        operationRecordIdOnEdit,
        columnName,
        controlNo,
        recordGuid
      );

      // Mark as successful
      fileObject.status = 'completed';
    } catch (error) {
      console.error(`Error uploading file ${file.name}:`, error);
      fileObject.status = 'failed';
      fileObject.progress = 0;
    }
  }



  triggerFileInput(elementId: string) {
    const element = document.getElementById(elementId) as HTMLInputElement;
    if (element) {
      element.click();
    }
  }

  getUploadedFiles(fieldName: string): File[] {
    return this.uploadedFiles[fieldName] || [];
  }

  getFormattedFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  }

  // Handle file selection
  onFileSelected(event: any, fieldName: string) {
    const files: FileList = event.target.files;
    if (files && files.length > 0) {
      this.processFiles(files, fieldName);
    }
  }

  /**
   * Upload file to server with progress tracking
   * @param file - File object to upload
   * @param fileObject - File metadata object for progress tracking
   * @param formCode - Form code identifier
   * @param userEmail - User email address
   * @param operationRecordIdOnEdit - Record ID for editing (or "New" for new records)
   * @param columnName - Database column name
   * @param controlNo - Control number
   * @param recordGuid - Record GUID (or "New" for new records)
   */
  async uploadFile(
    file: File,
    fileObject: any,
    formCode: string,
    userEmail: string,
    operationRecordIdOnEdit: string,
    columnName: string,
    controlNo: number,
    recordGuid: string
  ): Promise<void> {
    const NEW_RECORD_GUID = "00000000-0000-0000-0000-000000000001";

    this.hideProgressBar = true;

    return new Promise<void>((resolve, reject) => {
      try {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('FormCode', formCode || '');
        formData.append('UserEmail', userEmail || '');
        formData.append('RecordId', operationRecordIdOnEdit === "New" ? NEW_RECORD_GUID : operationRecordIdOnEdit);
        formData.append('FileUploadColumnName', columnName || '');
        formData.append('RecordGuid', recordGuid === "New" ? NEW_RECORD_GUID : recordGuid);

        const headers = this.authService.getJwtToken();
        const url = `${this.envService.siteUrl}/api/FileUpload/UploadFile`;

        this.http.post<HttpEvent<any>>(url, formData, {
          headers,
          reportProgress: true,
          observe: 'events'
        }).subscribe({
          next: (event: HttpEvent<any>) => {
            // Handle upload progress events
            if (event.type === HttpEventType.UploadProgress) {
              fileObject.progress = Math.round((100 * (event.loaded || 0)) / (event.total || 100));
            }
            // Handle completion (HttpResponse)
            else if (event instanceof HttpResponse) {
              const response: any = event.body;

              if (response?.uploadStatus === "Success") {
                fileObject.progress = 100;

                // Update record ID for new records
                if (recordGuid === "New" && response.recordIdForTableJoin) {
                  this.operationRecordIdOnEdit = response.recordIdForTableJoin;
                }

                // Populate the GUID field with the unique record ID returned from server
                const guidControl = this.group.get(columnName + '_guid');
                if (guidControl && response.uniqueRecordId) {
                  guidControl.setValue(response.uniqueRecordId);
                }

                // Set the main field control to the container GUID so the backend can
                // link form_document_details to the inserted record after form submission
                const mainControl = this.group.get(columnName);
                if (mainControl && response.recordIdForTableJoin) {
                  mainControl.setValue(response.recordIdForTableJoin);
                }

                // Add to temp file list
                this.tempFileList.push({
                  file,
                  formCode,
                  userEmail,
                  recordId: this.operationRecordIdOnEdit,
                  fileObject,
                  formFieldUniqueName: columnName,
                  controlNo,
                  RecordGuid: response.uniqueRecordId
                });

                this.toastrNotificationService.showSuccess(response.message || 'File uploaded successfully');

                // Refresh file list after successful upload
                setTimeout(async () => {
                  try {
                    console.log('[DynamicField] Refreshing file list after upload');
                    await this.refreshFileList();
                    console.log('[DynamicField] File list refreshed successfully');
                  } catch (err) {
                    console.error('[DynamicField] Error refreshing file list after upload:', err);
                  } finally {
                    this.hideProgressBar = false;
                  }
                }, 100);
              } else {
                // Handle upload failure
                const field = this.formJsonSchema?.find((f: any) =>
                  f.formFieldUniqueName === columnName &&
                  ['file', 'photowithcomment', 'documentwithexpiration', 'documentwithexpirationandremarknote'].includes(f.controlType)
                );

                // if (field) {
                //   this.refreshFileList(field, columnName)?.catch(err => {
                //     console.error('Error refreshing file list on failure:', err);
                //   });
                // }

                this.toastrNotificationService.showError(response?.message || 'File upload failed');
                fileObject.progress = 0;
                this.hideProgressBar = false;
                reject(new Error(response?.message || 'File upload failed'));
              }
            }
          },
          error: (error: any) => {
            console.error('Upload error:', error);
            fileObject.progress = 0;
            this.hideProgressBar = false;
            this.toastrNotificationService.showError('An error occurred during file upload: ' + (error?.message || 'Unknown error'));
            reject(error);
          },
          complete: () => {
            // Complete is called after all events are done
            // If we reach here, it means upload completed successfully
            if (fileObject.progress === 100) {
              // Already handled in the HttpResponse handler
            }
          }
        });
      } catch (error) {
        console.error('Upload setup error:', error);
        fileObject.progress = 0;
        this.hideProgressBar = false;
        this.toastrNotificationService.showError('An error occurred while preparing the upload');
        reject(error);
      }
    });
  }

  /**
   * Public method to refresh file list after form data is loaded
   * Call this from parent component after loading the record data
   */
  refreshFileList(): void {
    // UUID regex - record_id_for_table_join is always a UUID in the backend
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    // Priority 1: operationRecordId if it is a valid UUID (edit mode with UUID key)
    // Priority 2: field control value - patched by patchFormValues() with the stored UUID
    // Priority 3: operationRecordIdOnEdit - set after the first upload on a new record
    const fromControl = this.group?.get(this.field?.name)?.value ?? '';

    // Repeater rows must NEVER fall back to the parent record's operationRecordId
    const effectiveRecordId = this.isRepeaterRow
      ? this.getRowExistingUuid(this.field?.name)
      : ((this.operationRecordId && uuidRegex.test(this.operationRecordId))
          ? this.operationRecordId
          : (fromControl && uuidRegex.test(fromControl))
            ? fromControl
            : (this.operationRecordIdOnEdit && uuidRegex.test(this.operationRecordIdOnEdit))
              ? this.operationRecordIdOnEdit
              : null);

    if (!effectiveRecordId) {
      if (this.isRepeaterRow) {
        this.allFileList = [];
        this.filteredFileList = {};
        this.cdr.markForCheck();
      } else {
        console.warn('[DynamicField] Cannot refresh file list - no valid UUID available');
      }
      return;
    }
    if (!this.formCode) {
      console.warn('[DynamicField] Cannot refresh file list - formCode is missing');
      return;
    }
    console.log('[DynamicField] Calling getFileData with recordId:', effectiveRecordId, 'formCode:', this.formCode);
    this.getFileData(effectiveRecordId);
  }

  /**
   * Fetch all uploaded files for a given record
   * Maps files by fileUploadColumnName for filtering
   * Called by refreshFileList() after form data is loaded
   * @param recordId - Record ID to fetch files for
   */
  private async getFileData(recordId: string): Promise<any> {    if (!recordId || recordId === 'New') {
      console.log('[DynamicField] Skipping getFileData - recordId is not valid');
      this.allFileList = [];
      this.filteredFileList = {};
      return;
    }

    // Use formCodeOfOperation if provided, otherwise fall back to formCode
    const formCode = this.formCode;
    if (!formCode) {
      console.warn('[DynamicField] Form code is not provided. Cannot fetch files.');
      return;
    }

    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/FileUpload/GetListOfAllDocumentsByContainerGuid/${formCode}/${recordId}`;
      console.log('[DynamicField] Calling API:', url);

      this.http.get<any[]>(url, { headers }).subscribe({
        next: async (data: any) => {
          console.log('[DynamicField] API Response:', data);          if (data && data.apiData && data.apiData.length > 0) {            this.photoCommentForm = new FormGroup({});
            const camelCaseData = this.convertToCamelCase(data.apiData);
            this.allFileList = camelCaseData;

            // Initialize photo comment form controls for each file
            this.initializePhotoCommentForm(camelCaseData);

            // Filter files by column name
            await this.filterFilesByColumnName();

            // Mark for check to update the view
            this.cdr.markForCheck();

            console.log('[DynamicField] Files loaded successfully. Total files:', camelCaseData.length);
            resolve(camelCaseData);
          } else {
            console.log('[DynamicField] No files found in API response');
            this.allFileList = [];
            this.filteredFileList = {};
            this.cdr.markForCheck();
            resolve([]);
          }
        },
        error: (err) => {
          console.error("[DynamicField] Error fetching file data", err);
          this.allFileList = [];
          this.filteredFileList = {};
          this.cdr.markForCheck();
          reject(err);
        }
      });
    });
  }

  /**
   * Convert API response data to camelCase
   * @param data - Array of file data from API
   */
  private convertToCamelCase(data: any[]): any[] {
    return data.map((item: any) => {
      const camelCaseObj: any = {};
      Object.keys(item).forEach(key => {
        const camelKey = key.charAt(0).toLowerCase() + key.slice(1);
        camelCaseObj[camelKey] = item[key];
      });
      return camelCaseObj;
    });
  }

  /**
   * Initialize form controls for photo comments and dates
   * @param fileList - List of files from API
   */
  private initializePhotoCommentForm(fileList: any[]): void {
    fileList.forEach((file: any) => {
      // Main comment control
      if (!this.photoCommentForm.get(file.recordId)) {
        this.photoCommentForm.addControl(file.recordId, new FormControl(file.fileComment || ''));
      } else {
        this.photoCommentForm.get(file.recordId)?.setValue(file.fileComment || '');
      }

      // From date control
      const defaultFromDate = this.datePipe.transform(new Date(), 'yyyy-MM-dd')!;
      const fromDateValue = file.fromDate ? this.datePipe.transform(file.fromDate, 'yyyy-MM-dd')! : defaultFromDate;
      if (!this.photoCommentForm.get('from_' + file.recordId)) {
        this.photoCommentForm.addControl('from_' + file.recordId, new FormControl(fromDateValue));
      } else {
        this.photoCommentForm.get('from_' + file.recordId)?.setValue(fromDateValue);
      }
      // Auto-save the default date when no date was previously stored
      if (!file.fromDate) {
        this.autoSaveDefaultDate(file.recordId, 'FromDate', fromDateValue);
      }

      // To date control
      const defaultToDate = this.datePipe.transform(new Date(), 'yyyy-MM-dd')!;
      const toDateValue = file.toDate ? this.datePipe.transform(file.toDate, 'yyyy-MM-dd')! : defaultToDate;
      if (!this.photoCommentForm.get('to_' + file.recordId)) {
        this.photoCommentForm.addControl('to_' + file.recordId, new FormControl(toDateValue));
      } else {
        this.photoCommentForm.get('to_' + file.recordId)?.setValue(toDateValue);
      }
      // Auto-save the default date when no date was previously stored
      if (!file.toDate) {
        this.autoSaveDefaultDate(file.recordId, 'ToDate', toDateValue);
      }

      // Remark/note control (used by documentWithExpirationAndRemarkNote)
      // Key pattern: fieldName_recordId_remark - we store it as remark_{recordId} for simplicity
      const remarkKey = 'remark_' + file.recordId;
      if (!this.photoCommentForm.get(remarkKey)) {
        this.photoCommentForm.addControl(remarkKey, new FormControl(file.remarkNote || file.remark_note || ''));
      } else {
        this.photoCommentForm.get(remarkKey)?.setValue(file.remarkNote || file.remark_note || '');
      }
    });

    // Remove stale controls - strip known prefixes to recover the base recordId
    Object.keys(this.photoCommentForm.controls).forEach(k => {
      const baseId = k.replace(/^from_|^to_|^remark_/, '');
      if (!fileList.some((f: any) => f.recordId === baseId)) {
        this.photoCommentForm.removeControl(k);
      }
    });
  }

  /**
   * Filter files by fileUploadColumnName
   * Creates separate arrays for each column/field type
   */
  private filterFilesByColumnName(): void {
    this.filteredFileList = {};

    const fileTypes = ['file', 'photowithcomment', 'documentwithexpiration', 'documentwithexpirationandremarknote'];

    // Group files by column name
    this.allFileList.forEach((file: any) => {
      const columnName = file.fileUploadColumnName || file.formFieldUniqueName;
      if (!this.filteredFileList[columnName]) {
        this.filteredFileList[columnName] = [];
      }
      this.filteredFileList[columnName].push(file);
    });
  }

  /**
   * Get filtered file list for a specific field
   * @param columnName - Column name or field ID to filter by
   */
  getFilteredFileListByColumnName(columnName: string): any[] {
    return this.filteredFileList[columnName] || [];
  }

  /**
   * Returns an existing FormControl from photoCommentForm, or a throw-away empty
   * control when the key doesn't exist yet (prevents "Cannot find control" errors
   * on first render before initializePhotoCommentForm runs).
   */
  getPhotoCommentControl(key: string): FormControl {
    const ctrl = this.photoCommentForm.get(key);
    if (ctrl) return ctrl as FormControl;
    // Add a transient control so Angular has something to bind to
    const temp = new FormControl('');
    this.photoCommentForm.addControl(key, temp);
    return temp;
  }

  /** Returns true when the To Date for this file record is in the past (expired). */
  isToDateExpired(recordId: string): boolean {
    const toVal = this.photoCommentForm.get('to_' + recordId)?.value ?? '';
    if (!toVal) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return new Date(toVal) < today;
  }

  /**
   * Get file type from filename
   * @param filename - Name of the file
   */
  GetFileType(filename: string): string {
    if (!filename) return '';
    const extension = filename.split('.').pop()?.toUpperCase() || '';
    return extension;
  }

  /**
   * Format file size to readable format
   * @param bytes - File size in bytes
   */
  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  }

  /**
   * Detect file type from filename extension
   * @param filename - Name of the file
   */
  private detectFileType(filename: string): string {
    if (!filename) return 'Unknown';
    const ext = filename.split('.').pop()?.toLowerCase() || '';

    const imageExtensions = ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg'];
    const pdfExtensions = ['pdf'];
    const zipExtensions = ['zip', 'rar', '7z'];

    if (imageExtensions.includes(ext)) return 'Image';
    if (pdfExtensions.includes(ext)) return 'PDF';
    if (zipExtensions.includes(ext)) return 'Zip';
    return 'File';
  }

  /**
   * Make modal draggable - matches edit/add popup drag behavior from dynamic-grid
   * Uses persistent event listeners for reliable multi-drag support
   */
  private setupModalDrag(modal: HTMLElement, titleBar: HTMLElement): void {
    let offsetX = 0;
    let offsetY = 0;

    titleBar.addEventListener('mousedown', (e: MouseEvent) => {
      // Prevent drag when clicking buttons
      if ((e.target as HTMLElement).closest('button')) return;

      const rect = modal.getBoundingClientRect();
      offsetX = e.clientX - rect.left;
      offsetY = e.clientY - rect.top;

      modal.style.position = 'fixed';
      modal.style.zIndex = '9999';

      const moveHandler = (moveEvent: MouseEvent) => {
        const newLeft = moveEvent.clientX - offsetX;
        const newTop = moveEvent.clientY - offsetY;

        modal.style.left = `${newLeft}px`;
        modal.style.top = `${newTop}px`;
      };

      const upHandler = () => {
        document.removeEventListener('mousemove', moveHandler);
        document.removeEventListener('mouseup', upHandler);
      };

      document.addEventListener('mousemove', moveHandler);
      document.addEventListener('mouseup', upHandler, { once: true });
    });
  }

  /**
   * View file in draggable modal window - Supports Images, PDFs, Zip files, and generic files
   * @param file - File object to view
   * @param fieldId - Field ID
   * @param formFieldUniqueName - Form field unique name
   */
  fileViewer(file: any, fieldId: string, formFieldUniqueName: string): void {    try {
      console.log('[DynamicField] Opening file viewer for:', file.originalFileName);
      const fileType = this.detectFileType(file.originalFileName);

      if (fileType === 'Image') {
        this.viewImageFile(file, fieldId, formFieldUniqueName);
      } else if (fileType === 'PDF') {
        this.viewPDFFile(file, fieldId, formFieldUniqueName);
      } else if (fileType === 'Zip') {
        this.viewZipFile(file, fieldId, formFieldUniqueName);
      } else {
        this.downloadFile(file, 0, formFieldUniqueName);
      }
    } catch (error) {
      console.error('Error opening file viewer:', error);
      this.toastrNotificationService.showError('Error opening file');
    }
  }

  /**
   * View image file in draggable modal with editing capabilities
   * @param file - File object
   * @param fieldId - Field ID
   * @param columnName - Column/Field name
   */
  private async viewImageFile(file: any, fieldId: string, columnName: string): Promise<void> {    try {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/FileUpload/DownloadFile/${this.formCode}/${file.recordId}`;

      this.http.get(url, { headers, responseType: 'blob' }).subscribe({
        next: (data: Blob) => {
          const blob = new Blob([data], { type: file.mimeType || 'image/png' });
          const imgUrl = window.URL.createObjectURL(blob);

          // Remove existing popup if already present
          let existingPopup = document.getElementById('imageViewerPopup');
          if (existingPopup) {
            document.body.removeChild(existingPopup);
          }

          // Create modal overlay - matches edit popup
          const overlay = document.createElement('div');
          overlay.id = 'imageViewerPopup';
          overlay.className = 'fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 py-8';

          // Create modal container - matches edit popup layout
          const modal = document.createElement('div');
          modal.className = 'w-full max-w-5xl mx-4 my-auto bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden';

          // Draggable title bar - matches edit popup
          const titleBar = document.createElement('div');
          titleBar.className = 'cursor-move select-none border-b bg-gradient-to-r from-blue-100 via-purple-100 to-pink-100 px-4 py-3 rounded-t-2xl flex justify-between items-center w-full shrink-0';

          // Left: Icon and Title
          const titleLeft = document.createElement('div');
          titleLeft.className = 'flex items-center gap-2 flex-1';
          titleLeft.innerHTML = `<svg class="w-5 h-5 text-blue-400 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          <h3 class="font-semibold text-gray-700 truncate">${file.originalFileName}</h3>`;

          // Right: Drag indicator and Close button
          const titleRight = document.createElement('div');
          titleRight.className = 'flex items-center gap-2 flex-shrink-0';
          titleRight.innerHTML = `<svg class="w-4 h-4 text-gray-500" fill="currentColor" viewBox="0 0 24 24" title="Drag to reposition">
            <path d="M11 18c0 1.1-.9 2-2 2s-2-.9-2-2 .9-2 2-2 2 .9 2 2zm-2-8c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0-6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm6 4c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"></path>
          </svg>`;

          // Close button
          const closeBtn = document.createElement('button');
          closeBtn.className = 'text-red-500 hover:text-red-700 hover:bg-white/20 rounded-full p-1.5 transition-all flex-shrink-0';
          closeBtn.innerHTML = '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>';
          closeBtn.onclick = () => {
            document.body.removeChild(overlay);
            window.URL.revokeObjectURL(imgUrl);
          };
          titleRight.appendChild(closeBtn);
          titleBar.appendChild(titleLeft);
          titleBar.appendChild(titleRight);

          // Set up drag behavior - new handler
          this.setupModalDrag(modal, titleBar);

          // Image container
          const imgContainer = document.createElement('div');
          imgContainer.className = 'flex-1 p-6 flex flex-col items-center justify-center overflow-auto';

          // Image element
          const img = document.createElement('img');
          img.src = imgUrl;
          img.className = 'max-w-full max-h-[60vh] object-contain rounded-lg shadow-lg';
          img.style.maxWidth = '100%';
          img.style.maxHeight = '60vh';

          // Controls
          const controls = document.createElement('div');
          controls.className = 'flex gap-3 mt-6 flex-wrap justify-center';

          // Download button
          const downloadBtn = document.createElement('button');
          downloadBtn.className = 'px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors font-medium';
          downloadBtn.innerHTML = ' Download';
          downloadBtn.onclick = () => {
            const link = document.createElement('a');
            link.href = imgUrl;
            link.download = file.originalFileName;
            link.click();
          };

          controls.appendChild(downloadBtn);
          imgContainer.appendChild(img);
          imgContainer.appendChild(controls);

          // Assemble modal
          modal.appendChild(titleBar);
          modal.appendChild(imgContainer);
          overlay.appendChild(modal);
          document.body.appendChild(overlay);

          // Center modal on screen
          setTimeout(() => {
            const rect = modal.getBoundingClientRect();
            modal.style.left = `${(window.innerWidth - rect.width) / 2}px`;
            modal.style.top = `${Math.max(20, (window.innerHeight - rect.height) / 2)}px`;
          }, 0);
        },
        error: (err) => {
          console.error('[DynamicField] Error fetching image file', err);
          this.toastrNotificationService.showError('Failed to load image');
        }
      });
    } catch (error) {
      console.error('[DynamicField] Error in viewImageFile:', error);
      this.toastrNotificationService.showError('Error opening image viewer');
    }
  }

  /**
   * View PDF file in draggable modal with iframe viewer
   * @param file - File object
   * @param fieldId - Field ID
   * @param columnName - Column/Field name
   */
  private async viewPDFFile(file: any, fieldId: string, columnName: string): Promise<void> {    try {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/FileUpload/DownloadFile/${this.formCode}/${file.recordId}`;

      this.http.get(url, { headers, responseType: 'blob' }).subscribe({
        next: (data: Blob) => {
          console.log('[DynamicField] PDF file fetched successfully');

          const blob = new Blob([data], { type: file.mimeType || 'application/pdf' });
          const fileUrl = window.URL.createObjectURL(blob);

          // Remove existing popup if already present
          let existingPopup = document.getElementById('pdfViewerPopup');
          if (existingPopup) {
            document.body.removeChild(existingPopup);
          }

          // Create modal overlay - matches edit popup
          const overlay = document.createElement('div');
          overlay.id = 'pdfViewerPopup';
          overlay.className = 'fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 py-8';

          // Create modal container - matches edit popup layout with larger dimensions for PDF
          const modal = document.createElement('div');
          modal.className = 'w-3/5 h-[90vh] mx-4 my-auto bg-white rounded-lg shadow-2xl flex flex-col overflow-hidden';

          // Draggable title bar - matches edit popup
          const titleBar = document.createElement('div');
          titleBar.className = 'cursor-move select-none border-b bg-gradient-to-r from-blue-100 via-purple-100 to-pink-100 px-4 py-3 rounded-t-2xl flex justify-between items-center w-full shrink-0';

          // Left: Icon and Title
          const titleLeft = document.createElement('div');
          titleLeft.className = 'flex items-center gap-2 flex-1';
          titleLeft.innerHTML = `<svg class="w-5 h-5 text-red-400 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
          </svg>
          <h3 class="font-semibold text-gray-700 truncate">${file.originalFileName}</h3>`;

          // Right: Drag indicator and Close button
          const titleRight = document.createElement('div');
          titleRight.className = 'flex items-center gap-2 flex-shrink-0';
          titleRight.innerHTML = `<svg class="w-4 h-4 text-gray-500" fill="currentColor" viewBox="0 0 24 24" title="Drag to reposition">
            <path d="M11 18c0 1.1-.9 2-2 2s-2-.9-2-2 .9-2 2-2 2 .9 2 2zm-2-8c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0-6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm6 4c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"></path>
          </svg>`;

          // Close button
          const closeBtn = document.createElement('button');
          closeBtn.className = 'text-red-500 hover:text-red-700 hover:bg-white/20 rounded-full p-1.5 transition-all flex-shrink-0';
          closeBtn.innerHTML = '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>';
          closeBtn.onclick = () => {
            document.body.removeChild(overlay);
            window.URL.revokeObjectURL(fileUrl);
          };
          titleRight.appendChild(closeBtn);
          titleBar.appendChild(titleLeft);
          titleBar.appendChild(titleRight);

          // Set up drag behavior
          this.setupModalDrag(modal, titleBar);

          // PDF Viewer (Iframe)
          const iframe = document.createElement('iframe');
          iframe.src = fileUrl;
          iframe.className = 'flex-1 w-full rounded-b-2xl border-0 m-0';

          // Assemble and append
          modal.appendChild(titleBar);
          modal.appendChild(iframe);
          overlay.appendChild(modal);
          document.body.appendChild(overlay);

          // Center modal on screen
          setTimeout(() => {
            const rect = modal.getBoundingClientRect();
            modal.style.left = `${(window.innerWidth - rect.width) / 2}px`;
            modal.style.top = `${(window.innerHeight - rect.height) / 2}px`;
          }, 0);
        },
        error: (err) => {
          console.error('[DynamicField] Error fetching PDF file', err);
          this.toastrNotificationService.showError('Failed to load PDF');
        }
      });
    } catch (error) {
      console.error('[DynamicField] Error in viewPDFFile:', error);
      this.toastrNotificationService.showError('Error opening PDF viewer');
    }
  }

  /**
   * View ZIP file contents in draggable modal
   * @param file - File object
   * @param fieldId - Field ID
   * @param columnName - Column/Field name
   */
  private async viewZipFile(file: any, fieldId: string, columnName: string): Promise<void> {
    try {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/FileUpload/DownloadFile/${this.formCode}/${file.recordId}`;

      this.http.get(url, { headers, responseType: 'blob' }).subscribe({
        next: async (data: Blob) => {
          console.log('[DynamicField] ZIP file fetched successfully');

          try {
            // Try to get JSZip - either from window or from a CDN
            let JSZip = (window as any).JSZip;

            // If JSZip is not available, try to load it from CDN
            if (!JSZip) {
              console.log('[DynamicField] JSZip not found globally, attempting to load from CDN...');
              try {
                JSZip = await this.loadJSZipLibrary();
              } catch (loadErr) {
                console.warn('[DynamicField] Could not load JSZip library:', loadErr);
                this.toastrNotificationService.showWarning('ZIP viewer requires JSZip library. Downloading file instead.');
                this.downloadFile(file, 0, columnName);
                return;
              }
            }

            const zip = new JSZip();
            const zipContents = await zip.loadAsync(data);

            let fileList: { name: string; url?: string; size?: number }[] = [];

            // Extract file names and generate download URLs
            for (const fileName in zipContents.files) {
              const fileData = zipContents.files[fileName];

              if (!fileData.dir) {
                const fileBlob = await fileData.async('blob');
                const fileUrl = URL.createObjectURL(fileBlob);
                fileList.push({
                  name: fileName,
                  url: fileUrl,
                  size: fileBlob.size
                });
              }
            }

            if (fileList.length === 0) {
              this.toastrNotificationService.showWarning('ZIP file is empty');
              return;
            }

            // Remove existing popup if already present
            let existingPopup = document.getElementById('zipViewerPopup');
            if (existingPopup) {
              document.body.removeChild(existingPopup);
            }

            // Create modal overlay - matches edit popup
            const overlay = document.createElement('div');
            overlay.id = 'zipViewerPopup';
            overlay.className = 'fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 py-8';

            // Create modal container - matches edit popup layout
            const modal = document.createElement('div');
            modal.className = 'w-full max-w-3xl mx-4 my-auto bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden';

            // Draggable title bar - matches edit popup
            const titleBar = document.createElement('div');
            titleBar.className = 'cursor-move select-none border-b bg-gradient-to-r from-blue-100 via-purple-100 to-pink-100 px-4 py-3 rounded-t-2xl flex justify-between items-center w-full shrink-0';

            // Left: Icon and Title with file count
            const titleLeft = document.createElement('div');
            titleLeft.className = 'flex items-center gap-2 flex-1';
            titleLeft.innerHTML = `<svg class="w-5 h-5 text-yellow-500 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <h3 class="font-semibold text-gray-700 truncate">${file.originalFileName} <span class="text-xs text-gray-500 ml-2">(${fileList.length} files)</span></h3>`;

            // Right: Drag indicator and Close button
            const titleRight = document.createElement('div');
            titleRight.className = 'flex items-center gap-2 flex-shrink-0';
            titleRight.innerHTML = '<svg class="w-4 h-4 text-gray-500" fill="currentColor" viewBox="0 0 24 24" title="Drag to reposition"><path d="M11 18c0 1.1-.9 2-2 2s-2-.9-2-2 .9-2 2-2 2 .9 2 2zm-2-8c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0-6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm6 4c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"></path></svg>';

            // Close button
            const closeBtn = document.createElement('button');
            closeBtn.className = 'text-red-500 hover:text-red-700 hover:bg-white/20 rounded-full p-1.5 transition-all flex-shrink-0';
            closeBtn.innerHTML = '<svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>';
            closeBtn.onclick = () => {
              document.body.removeChild(overlay);
              fileList.forEach(f => f.url && window.URL.revokeObjectURL(f.url));
            };

            titleRight.appendChild(closeBtn);
            titleBar.appendChild(titleLeft);
            titleBar.appendChild(titleRight);

            // Set up drag behavior
            this.setupModalDrag(modal, titleBar);

            // File List Container
            const fileListContainer = document.createElement('div');
            fileListContainer.className = 'flex-1 overflow-auto px-4 py-4';

            // Add file items
            fileList.forEach((fileItem) => {
              const fileDiv = document.createElement('div');
              fileDiv.className = 'flex justify-between items-center py-3 px-4 border-b hover:bg-gray-50 transition-colors last:border-none';

              const fileInfoDiv = document.createElement('div');
              fileInfoDiv.className = 'flex-1';

              const fileNameSpan = document.createElement('div');
              fileNameSpan.innerText = fileItem.name;
              fileNameSpan.className = 'text-gray-700 font-medium';
              fileNameSpan.style.wordBreak = 'break-word';

              const fileSizeSpan = document.createElement('div');
              fileSizeSpan.innerText = this.formatFileSize(fileItem.size || 0);
              fileSizeSpan.className = 'text-xs text-gray-500 mt-1';

              fileInfoDiv.appendChild(fileNameSpan);
              fileInfoDiv.appendChild(fileSizeSpan);

              const downloadBtn = document.createElement('a');
              downloadBtn.href = fileItem.url!;
              downloadBtn.download = fileItem.name;
              downloadBtn.innerText = ' Download';
              downloadBtn.className = 'ml-2 px-3 py-1 text-sm text-white bg-blue-500 hover:bg-blue-600 rounded whitespace-nowrap font-medium transition-colors cursor-pointer';
              downloadBtn.style.cursor = 'pointer';

              fileDiv.appendChild(fileInfoDiv);
              fileDiv.appendChild(downloadBtn);
              fileListContainer.appendChild(fileDiv);
            });

            // Append elements
            modal.appendChild(titleBar);
            modal.appendChild(fileListContainer);
            overlay.appendChild(modal);
            document.body.appendChild(overlay);

            // Center modal on screen
            setTimeout(() => {
              const rect = modal.getBoundingClientRect();
              modal.style.left = `${(window.innerWidth - rect.width) / 2}px`;
              modal.style.top = `${(window.innerHeight - rect.height) / 2}px`;
            }, 0);

            console.log('[DynamicField] ZIP file viewer opened successfully with', fileList.length, 'files');
          } catch (zipError) {
            console.error('[DynamicField] Error processing ZIP file:', zipError);
            this.toastrNotificationService.showWarning('Could not read ZIP file contents. Downloading instead.');
            this.downloadFile(file, 0, columnName);
          }
        },
        error: (err) => {
          console.error('[DynamicField] Error fetching ZIP file', err);
          this.toastrNotificationService.showError('Failed to load ZIP file');
        }
      });
    } catch (error) {
      console.error('[DynamicField] Error in viewZipFile:', error);
      this.toastrNotificationService.showError('Error opening ZIP viewer');
    }
  }

  /**
   * Load JSZip library from CDN if not already loaded
   */
  private loadJSZipLibrary(): Promise<any> {
    return new Promise((resolve, reject) => {
      // Check if already loaded
      if ((window as any).JSZip) {
        resolve((window as any).JSZip);
        return;
      }

      // Create script tag
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
      script.type = 'text/javascript';
      script.onload = () => {
        console.log('[DynamicField] JSZip library loaded from CDN');
        if ((window as any).JSZip) {
          resolve((window as any).JSZip);
        } else {
          reject(new Error('JSZip library failed to initialize'));
        }
      };
      script.onerror = () => {
        reject(new Error('Failed to load JSZip from CDN'));
      };

      document.head.appendChild(script);
    });
  }

  /**
   * Copy document link to clipboard
   * @param file - File object containing recordId and metadata
   * @param columnName - Column/Field name for the file
   */
  copyDocumentLink(file: any, id: any, columnName: string): void {    try {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/FileUpload/OpenFiles/${this.formCode}/${file.formName}/${file.recordId}/${columnName}`;

      this.http.get<any>(url, { headers }).subscribe({
        next: (data: any) => {          console.log('[DynamicField] copyDocumentLink response:', data);
          
          if (!data?.apiData?.length) {
            this.toastrNotificationService.showError('File link not found.');
            return;
          }          // Extract and validate fileLink - ensure it's a string
          let fileLink = data.apiData[0]?.DownloadLink;
          if (!fileLink) {
            this.toastrNotificationService.showError('File link not found.');
            return;
          }

          // Ensure it's a string and trim whitespace
          fileLink = String(fileLink).trim();

          if (!fileLink || fileLink === 'undefined' || fileLink === 'null') {
            console.error('[DynamicField] Invalid fileLink:', fileLink);
            this.toastrNotificationService.showError('File link is invalid.');
            return;
          }

          console.log('[DynamicField] Extracted fileLink:', fileLink);

          // Ensure window has focus for clipboard operations
          window.focus();

          // Try native clipboard API first, but fall back on error
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(fileLink).then(
              () => {
                console.log('[DynamicField] Link copied to clipboard successfully');
                this.toastrNotificationService.showSuccess('Link copied to clipboard!');
              },
              (err: any) => {
                console.error('[DynamicField] Clipboard API failed:', err);
                // If Clipboard API fails (NotAllowedError, etc.), use fallback
                this.copyToClipboardFallback(fileLink);
              }
            );
          } else {
            // Fallback for browsers without Clipboard API
            this.copyToClipboardFallback(fileLink);
          }
        },
        error: (err) => {
          console.error('[DynamicField] Error fetching file link:', err);
          this.toastrNotificationService.showError('Failed to fetch file link.');
        }
      });
    } catch (error) {
      console.error('[DynamicField] Error in copyDocumentLink:', error);
      this.toastrNotificationService.showError('Error copying link');
    }
  }

  /**
   * Download file
   */
  downloadFile(file: any, i: number, columnName: string): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/FileUpload/DownloadFile/${this.formCode}/${file.recordId}`;
      this.http.get<any[]>(url, { headers, responseType: 'blob' as 'json' }).subscribe({
        next: (data: any) => {
          const blob = new Blob([data], { type: file.FileType || 'application/octet-stream' }); // Use correct MIME type
          const blobUrl = window.URL.createObjectURL(blob);
          const a = document.createElement('a');

          a.href = blobUrl;
          a.download = file.originalFileName || 'downloaded-file'; // Ensure a fallback filename

          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.URL.revokeObjectURL(blobUrl);
          resolve();
        },
        error: (err) => {
          console.error('Error downloading file', err);
          this.toastrNotificationService.showError('Failed to download file');
          reject(err);
        }
      });
    }).catch(() => undefined);
  }

  /**
   * Remove file
   * - removeFile(fieldName: string, index: number, columnName?: string): remove a pending upload
   * - removeFile(file: any, index: number, columnName: string): delete an uploaded file from the server
   */
  async removeFile(file: any, i: number, columnName?: string) {
    if (typeof file === 'string') {
      const fieldName = columnName || file;
      if (this.uploadedFiles[fieldName]) {
        this.uploadedFiles[fieldName].splice(i, 1);
        const control = this.group.get(fieldName);
        if (control) {
          if (this.uploadedFiles[fieldName].length > 0) {
            const fileNames = this.uploadedFiles[fieldName].map(f => f.name);
            control.setValue(this.field.multiple ? fileNames : fileNames[0]);
          } else {
            control.setValue(null);
          }
        }
      }
      return;
    }

    if (!file?.recordId) {
      this.toastrNotificationService.showError('Invalid file record ID');
      return;
    }

    await this.deleteFileFromServer(file, columnName as string);
  }

  /**
   * Delete file from server and update local UI
   * @param file - File object with recordId
   * @param columnName - Column/Field name for the file
   */
  private async deleteFileFromServer(file: any, columnName: string): Promise<void> {    try {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/FileUpload/DeleteDataByRecordId/${file.recordId}/${this.formCode}`;

      this.http.get<any>(url, { headers }).subscribe({
        next: (response: any) => {
          const data = Array.isArray(response) ? response[0] : response;
          try {
            // Remove from local UI list
            if (this.filteredFileList[columnName]) {
              const index = this.filteredFileList[columnName].indexOf(file);
              if (index > -1) {
                this.filteredFileList[columnName].splice(index, 1);
              }
            }
            // Show success message based on API response
            if (data?.resultStatus?.toString().toLowerCase().includes('success')) {
              this.toastrNotificationService.showSuccess(data.resultMessage || 'File deleted successfully');
            } else {
              this.toastrNotificationService.showSuccess('File deleted successfully');
            }
            this.cdr.detectChanges();
            this.refreshFileList();
          } catch (localError) {
            console.error('[DynamicField] Error processing file deletion response:', localError);
            this.toastrNotificationService.showWarning('File deleted but failed to refresh list');
          }
        },
        error: (err) => {
          console.error('[DynamicField] Error deleting file:', err);
          this.toastrNotificationService.showError('Failed to delete file from server');
        }
      });
    } catch (error) {
      console.error('[DynamicField] Error in deleteFileFromServer:', error);
      this.toastrNotificationService.showError('Error deleting file');
    }
  
  }

  /**
   * Fallback method to copy text to clipboard using traditional execCommand
   * Used when Clipboard API is not available or fails
   * @param text - Text to copy to clipboard
   */
  private copyToClipboardFallback(text: string): void {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.top = '0';
    textArea.style.left = '0';
    textArea.style.opacity = '0';
    textArea.setAttribute('readonly', '');
    
    document.body.appendChild(textArea);

    try {
      // Select the text
      textArea.select();
      textArea.setSelectionRange(0, text.length);

      // Copy to clipboard
      const successful = document.execCommand('copy');
      
      if (successful) {
        console.log('[DynamicField] Link copied using fallback method');
        this.toastrNotificationService.showSuccess('Link copied to clipboard!');
      } else {
        console.error('[DynamicField] execCommand returned false');
        this.toastrNotificationService.showError('Failed to copy link. Please try again.');
      }
    } catch (err) {
      console.error('[DynamicField] Fallback copy error:', err);
      this.toastrNotificationService.showError('Failed to copy link. Please try again.');
    } finally {
      document.body.removeChild(textArea);
    }
  }

  /**
   * Silently persist a default date to the backend without showing any toastr.
   * Called from initializePhotoCommentForm when a file has no saved date yet.
   */
  private autoSaveDefaultDate(recordId: string, type: 'FromDate' | 'ToDate', value: string): void {
    if (!value || !recordId) return;
    try {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/FileUpload/SavePhotoComment/${recordId}/${type}/${encodeURIComponent(value)}`;
      this.http.post(url, {}, { headers, responseType: 'text' }).subscribe({
        next: () => { /* silent */ },
        error: (err) => console.warn('[DynamicField] autoSaveDefaultDate failed:', err)
      });
    } catch (error) {
      console.warn('[DynamicField] autoSaveDefaultDate error:', error);
    }
  }

  async SavePhotoComment(recordId: any, PhotoComment: string, fieldName?: string): Promise<void> {
    if (!this.photoCommentForm) {
      this.toastrNotificationService.showError('Comment form not initialised');
      return;
    }

    let dataHeader: string;
    let textdata: string;

    if (PhotoComment === 'PhotoComment') {
      dataHeader = 'FileComment';
      textdata = this.photoCommentForm.get(recordId)?.value ?? '';
    } else if (PhotoComment === 'FromDate') {
      dataHeader = 'FromDate';
      textdata = this.photoCommentForm.get('from_' + recordId)?.value ?? '';
      // Validate: From Date must not be after To Date
      const toVal = this.photoCommentForm.get('to_' + recordId)?.value ?? '';
      if (toVal && textdata && textdata > toVal) {
        this.toastrNotificationService.showError('From Date cannot be after To Date.');
        return;
      }
    } else if (PhotoComment === 'ToDate') {
      dataHeader = 'ToDate';
      textdata = this.photoCommentForm.get('to_' + recordId)?.value ?? '';
      // Validate: To Date must not be before From Date
      const fromVal = this.photoCommentForm.get('from_' + recordId)?.value ?? '';
      if (fromVal && textdata && textdata < fromVal) {
        this.toastrNotificationService.showError('To Date cannot be before From Date.');
        return;
      }
    } else if (PhotoComment === 'RemarkNote') {
      dataHeader = 'RemarkNote';
      textdata = this.photoCommentForm.get('remark_' + recordId)?.value ?? '';
    } else {
      this.toastrNotificationService.showError('Unknown comment type: ' + PhotoComment);
      return;
    }

    if (!textdata) {
      this.toastrNotificationService.showWarning('No value to save.');
      return;
    }

    this.hideProgressBar = true;
    try {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/FileUpload/SavePhotoComment/${recordId}/${dataHeader}/${encodeURIComponent(textdata)}`;

      const response = await firstValueFrom(this.http.post(url, {}, { headers, responseType: 'text' }));
      const resultStr = String(response ?? '').toLowerCase();

      if (resultStr.includes('success')) {
        this.toastrNotificationService.showSuccess('Saved successfully');
      } else {
        this.toastrNotificationService.showError('Save failed: ' + String(response));
      }
    } catch (error: any) {
      console.error('[DynamicField] Error in SavePhotoComment:', error);
      this.toastrNotificationService.showError('Error saving: ' + (error?.message ?? 'Unknown error'));
    } finally {
      this.hideProgressBar = false;
    }
  }

  //                                                               
  // OTP Control
  //                                                               

  getOtpDigits(fieldName: string, length: number): string[] {
    if (!this.otpValues[fieldName] || this.otpValues[fieldName].length !== length) {
      const existing = this.group.get(fieldName)?.value || '';
      this.otpValues[fieldName] = Array.from({ length }, (_, i) => existing[i] || '');
    }
    return this.otpValues[fieldName];
  }

  /** Used by *ngFor trackBy to prevent duplicate-string identity collisions. */
  trackByIndex(index: number): number { return index; }

  onOtpInput(event: Event, fieldName: string, index: number, length: number): void {
    const input = event.target as HTMLInputElement;
    const val = input.value.replace(/\D/g, '').slice(-1);
    input.value = val; // enforce single digit in DOM
    const digits = this.getOtpDigits(fieldName, length);
    digits[index] = val;
    // Spread into a new array so *ngFor detects the change and updates [value] bindings
    this.otpValues[fieldName] = [...digits];
    this.group.get(fieldName)?.setValue(this.otpValues[fieldName].join(''));
    if (val && index < length - 1) {
      const nextEl = document.getElementById(`${this.domFieldKey}_otp_${index + 1}`) as HTMLInputElement;
      if (nextEl) { nextEl.focus(); nextEl.select(); }
    }
  }

  onOtpKeydown(event: KeyboardEvent, fieldName: string, index: number): void {
    if (event.key === 'Backspace') {
      const cur = event.target as HTMLInputElement;
      if (!cur.value && index > 0) {
        const prevEl = document.getElementById(`${this.domFieldKey}_otp_${index - 1}`) as HTMLInputElement;
        if (prevEl) { prevEl.focus(); prevEl.select(); }
      } else {
        // Clear current box on backspace even when it has a value
        cur.value = '';
        const digits = this.getOtpDigits(fieldName, this.otpValues[fieldName]?.length || 6);
        digits[index] = '';
        this.otpValues[fieldName] = [...digits];
        this.group.get(fieldName)?.setValue(this.otpValues[fieldName].join(''));
        event.preventDefault();
      }
    }
  }

  //                                                               
  // Duration Control
  //                                                               

  getDurationParts(fieldName: string): { h: string; m: string; s: string } {
    if (!this.durationValues[fieldName]) {
      const val = this.group.get(fieldName)?.value || '00:00:00';
      const parts = String(val).split(':');
      const h = this.clampDurationPart(parts[0], 'h');
      const m = this.clampDurationPart(parts[1], 'm');
      const s = this.clampDurationPart(parts[2], 's');
      this.durationValues[fieldName] = { h, m, s };
      this.durationSeconds[fieldName] = Number(h) * 3600 + Number(m) * 60 + Number(s);
    }
    return this.durationValues[fieldName];
  }

  onDurationPartChange(event: Event, fieldName: string, part: 'h' | 'm' | 's'): void {
    const val = (event.target as HTMLInputElement).value;
    const parts = this.getDurationParts(fieldName);
    parts[part] = this.clampDurationPart(val, part);
    const pad = (v: string) => String(v || '0').padStart(2, '0');
    parts.h = pad(parts.h);
    parts.m = pad(parts.m);
    parts.s = pad(parts.s);
    this.durationSeconds[fieldName] = Number(parts.h) * 3600 + Number(parts.m) * 60 + Number(parts.s);
    this.group.get(fieldName)?.setValue(`${parts.h}:${parts.m}:${parts.s}`);

  }

  startDuration(fieldName: string): void {
    if (this.durationRunning[fieldName]) return;
    this.getDurationParts(fieldName);
    this.durationRunning[fieldName] = true;
    this.durationTimers[fieldName] = setInterval(() => {
      this.durationSeconds[fieldName] = (this.durationSeconds[fieldName] || 0) + 1;
      this.syncDurationFromSeconds(fieldName);
    }, 1000);

  }

  stopDuration(fieldName: string): void {
    if (this.durationTimers[fieldName]) {
      clearInterval(this.durationTimers[fieldName]);
      delete this.durationTimers[fieldName];
    }
    this.durationRunning[fieldName] = false;
  }

  isDurationRunning(fieldName: string): boolean {
    return !!this.durationRunning[fieldName];
  }

  resetDuration(fieldName: string): void {
    this.stopDuration(fieldName);
    this.durationSeconds[fieldName] = 0;
    this.durationValues[fieldName] = { h: '00', m: '00', s: '00' };
    this.group.get(fieldName)?.setValue('00:00:00', { emitEvent: false });
    this.group.get(fieldName)?.markAsDirty();
    this.group.get(fieldName)?.markAsTouched();
  }

  getDurationDisplay(fieldName: string): string {
    const p = this.getDurationParts(fieldName);
    return `${p.h}:${p.m}:${p.s}`;
  }

  private syncDurationFromSeconds(fieldName: string): void {
    let total = Math.max(0, this.durationSeconds[fieldName] || 0);
    const max = (99 * 3600) + (59 * 60) + 59;
    if (total > max) {
      total = max;
      this.durationSeconds[fieldName] = max;
      this.stopDuration(fieldName);
    }

    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const pad = (n: number) => String(n).padStart(2, '0');

    this.durationValues[fieldName] = { h: pad(h), m: pad(m), s: pad(s) };
    this.group.get(fieldName)?.setValue(`${pad(h)}:${pad(m)}:${pad(s)}`, { emitEvent: false });
    this.group.get(fieldName)?.markAsDirty();
    this.group.get(fieldName)?.markAsTouched();
    this.cdr.detectChanges(); // Ensure UI updates immediately
  }

  private clampDurationPart(value: any, part: 'h' | 'm' | 's'): string {
    const num = Number(String(value ?? '').replace(/\D/g, ''));
    const max = part === 'h' ? 99 : 59;
    const safe = Number.isFinite(num) ? Math.min(max, Math.max(0, num)) : 0;
    return String(safe).padStart(2, '0');
  }

  //                                                               
  // Date Range Control
  //                                                               

  onDateRangeChange(fieldName: string): void {
    const from = this.group.get(fieldName + '_from')?.value || '';
    const to   = this.group.get(fieldName + '_to')?.value   || '';
    const combined = from && to ? `${from}|${to}` : (from || to);
    // Use emitEvent:false so the valueChanges subscription above does NOT re-sync
    // sub-controls and create an infinite feedback loop.
    this.group.get(fieldName)?.setValue(combined, { emitEvent: false });
    this.group.get(fieldName)?.markAsDirty();
    this.group.get(fieldName)?.markAsTouched();
  }

  //                                                               
  // Tags Control
  //                                                               

  getTagList(fieldName: string): string[] {
    if (!this.tagLists[fieldName]) {
      const val = this.group.get(fieldName)?.value || '';
      this.tagLists[fieldName] = val ? String(val).split(',').map((t: string) => t.trim()).filter(Boolean) : [];
    }
    return this.tagLists[fieldName];
  }

  addTag(fieldName: string): void {
    const tag = (this.tagInputValues[fieldName] || '').trim();
    if (!tag) return;
    const list = this.getTagList(fieldName);
    if (!list.includes(tag)) {
      list.push(tag);
      this.group.get(fieldName)?.setValue(list.join(','));
    }
    this.tagInputValues[fieldName] = '';
  }

  removeTag(fieldName: string, index: number): void {
    const list = this.getTagList(fieldName);
    list.splice(index, 1);
    this.group.get(fieldName)?.setValue(list.join(','));
  }

  onTagKeydown(event: KeyboardEvent, fieldName: string): void {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      this.addTag(fieldName);
    }
  }

  //                                                               
  // Rating Control
  //                                                               

  getRatingValue(fieldName: string): number {
    return Number(this.group.get(fieldName)?.value) || 0;
  }

  setRating(fieldName: string, value: number): void {
    this.group.get(fieldName)?.setValue(value);
    this.group.get(fieldName)?.markAsTouched();
  }

  //                                                               
  // Autocomplete Control
  //                                                               

  onAutocompleteInput(fieldName: string, options: any[]): void {
    const query = (this.autocompleteInput[fieldName] || '').toLowerCase();
    this.autocompleteFiltered[fieldName] = (options || []).filter(o =>
      String(o.text || '').toLowerCase().includes(query)
    );
    this.autocompleteOpen[fieldName] = true;
  }

  selectAutocomplete(fieldName: string, option: any): void {
    this.group.get(fieldName)?.setValue(option.value);
    this.autocompleteInput[fieldName] = option.text;
    this.autocompleteOpen[fieldName] = false;
  }

  //                                                               
  // Cascade Select Control
  //                                                               

  private readonly noCascadeItems: any[] = [];

  getCascadeParentOptions(field: any): { value: string; text: string }[] {
    if (!field || typeof field !== 'object') return this.noCascadeItems;
    const items = Array.isArray(field.cascadeItems) ? field.cascadeItems : this.noCascadeItems;
    const cached = this.cascadeParentOptionsCache.get(field);
    if (cached && cached.items === items) return cached.options;

    const parents = new Map<string, string>();
    items.forEach((item: any) => parents.set(String(item.parent), String(item.parent)));
    const options = Array.from(parents.entries()).map(([v]) => ({ value: v, text: v }));
    this.cascadeParentOptionsCache.set(field, { items, options });
    return options;
  }

  onCascadeParentChange(field: any): void {
    const parentVal = this.group.get(field.name + '_parent')?.value;
    this.group.get(field.name)?.setValue('');
    this.cascadeChildOptions[field.name] = (field.cascadeItems || [])
      .filter((item: any) => item.parent === parentVal)
      .map((item: any) => ({ text: item.text, value: item.value }));
  }

  //                                                               
  // Formula Control
  //                                                               

  getFormulaValue(field: any): string {
    if (!field.formulaExpression) return '-';
    try {
      let expr = String(field.formulaExpression);
      (field.formulaFields || []).forEach((f: string) => {
        const val = Number(this.group.get(f)?.value) || 0;
        const escapedName = String(f).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        expr = expr.replace(new RegExp(`(?<![\\w$])${escapedName}(?![\\w$])`, 'g'), `(${val})`);
      });
      const numericResult = this.evaluateArithmetic(expr);
      if (numericResult === null) return '-';
      const result = String(numericResult);
      const control = this.group.get(field.name);
      if (control && control.value !== result) {
        control.setValue(result, { emitEvent: false });
      }
      return result;
    } catch {
      return '-';
    }
  }

  // Evaluates +, -, *, /, %, parentheses and unary signs without executing arbitrary code.
  private evaluateArithmetic(expression: string): number | null {
    const tokens = expression.match(/\d+(?:\.\d+)?|\.\d+|[()+\-*/%]|\S/g) || [];
    let position = 0;

    const parseExpression = (): number => {
      let value = parseTerm();
      while (tokens[position] === '+' || tokens[position] === '-') {
        const operator = tokens[position++];
        const right = parseTerm();
        value = operator === '+' ? value + right : value - right;
      }
      return value;
    };

    const parseTerm = (): number => {
      let value = parseFactor();
      while (tokens[position] === '*' || tokens[position] === '/' || tokens[position] === '%') {
        const operator = tokens[position++];
        const right = parseFactor();
        value = operator === '*' ? value * right : operator === '/' ? value / right : value % right;
      }
      return value;
    };

    const parseFactor = (): number => {
      const token = tokens[position++];
      if (token === '+') return parseFactor();
      if (token === '-') return -parseFactor();
      if (token === '(') {
        const value = parseExpression();
        if (tokens[position++] !== ')') throw new Error('Missing closing parenthesis');
        return value;
      }
      const number = Number(token);
      if (token === undefined || !Number.isFinite(number)) throw new Error('Invalid formula token');
      return number;
    };

    const result = parseExpression();
    if (position !== tokens.length || !Number.isFinite(result)) return null;
    return Math.round((result + Number.EPSILON) * 1e10) / 1e10;
  }

  //                                                               
  // QR Code Display
  //                                                               

  getQrCodeUrl(value: string): string {
    if (!value) return '';
    return 'https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=' + encodeURIComponent(String(value));
  }

  //                                                               
  // Status Badge
  //                                                               

  getStatusBadgeClass(value: string, isSelected: boolean): string {
    const base = 'inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-sm font-medium border transition-all ';
    const key = (value || '').toLowerCase();
    const map: Record<string, [string, string]> = {
      'pending':  ['bg-yellow-100 text-yellow-800 border-yellow-400', 'bg-white text-yellow-700 border-yellow-300 hover:bg-yellow-50'],
      'approved': ['bg-green-100 text-green-800 border-green-400',  'bg-white text-green-700 border-green-300 hover:bg-green-50'],
      'rejected': ['bg-red-100 text-red-800 border-red-400',        'bg-white text-red-700 border-red-300 hover:bg-red-50'],
      'active':   ['bg-blue-100 text-blue-800 border-blue-400',     'bg-white text-blue-700 border-blue-300 hover:bg-blue-50'],
      'inactive': ['bg-gray-200 text-gray-800 border-gray-400',     'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'],
    };
    const pair = map[key] ?? ['bg-blue-100 text-blue-800 border-blue-400', 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'];
    return base + (isSelected ? pair[0] : pair[1]);
  }

  getStatusBadgeIcon(value: string): string {
    const map: Record<string, string> = {
      'pending': 'schedule', 'approved': 'check_circle', 'rejected': 'cancel',
      'active': 'toggle_on', 'inactive': 'toggle_off',
    };
    return map[(value || '').toLowerCase()] ?? 'circle';
  }

  //                                                               
  // Matrix Control
  //                                                               

  getMatrixData(field: any): string[][] {
    const rows = field.matrixRows || 3;
    const cols = field.matrixCols || 3;
    if (!this.matrixData[field.name]) {
      try {
        const stored = JSON.parse(this.group.get(field.name)?.value || 'null');
        if (stored && !Array.isArray(stored) && Array.isArray(stored.data)) {
          this.matrixData[field.name] = stored.data;
          this.matrixColHeadersData[field.name] = Array.isArray(stored.colHeaders) ? stored.colHeaders : [];
        } else if (Array.isArray(stored)) {
          this.matrixData[field.name] = stored;
        } else {
          this.matrixData[field.name] = Array.from({ length: rows }, () => Array(cols).fill(''));
        }
      } catch {
        this.matrixData[field.name] = Array.from({ length: rows }, () => Array(cols).fill(''));
      }
    }
    if (!this.matrixSelectedRows[field.name]) this.matrixSelectedRows[field.name] = new Set<number>();
    if (!this.matrixSelectedCols[field.name]) this.matrixSelectedCols[field.name] = new Set<number>();
    return this.matrixData[field.name];
  }

  getMatrixColHeaders(field: any): string[] {
    const cols = field.matrixCols || (this.matrixData[field.name]?.[0]?.length) || 3;
    const saved = this.matrixColHeadersData[field.name];
    return Array.from({ length: cols }, (_, i) => saved?.[i] || field.matrixColHeaders?.[i] || `Col ${i + 1}`);
  }

  saveMatrixData(field: any): void {
    const colHeaders = this.matrixColHeadersData[field.name] || [];
    this.group.get(field.name)?.setValue(
      JSON.stringify({ colHeaders, data: this.matrixData[field.name] }),
      { emitEvent: false }
    );
  }

  onMatrixHeaderBlur(event: FocusEvent, field: any, colIndex: number): void {
    const value = (event.target as HTMLInputElement).value;
    if (!this.matrixColHeadersData[field.name]) {
      this.matrixColHeadersData[field.name] = this.getMatrixColHeaders(field).slice();
    }
    this.matrixColHeadersData[field.name][colIndex] = value;
    this.saveMatrixData(field);
  }

  onMatrixCellChange(event: Event, fieldName: string, row: number, col: number): void {
    this.matrixData[fieldName][row][col] = (event.target as HTMLInputElement).value;
    const colHeaders = this.matrixColHeadersData[fieldName] || [];
    this.group.get(fieldName)?.setValue(JSON.stringify({ colHeaders, data: this.matrixData[fieldName] }), { emitEvent: false });
  }

  addMatrixRow(field: any): void {
    const data = this.matrixData[field.name];
    if (!data) return;
    const cols = data[0]?.length || (field.matrixCols || 3);
    data.push(Array(cols).fill(''));
    this.clearMatrixSelection(field.name);
    const colHeaders = this.matrixColHeadersData[field.name] || [];
    this.group.get(field.name)?.setValue(JSON.stringify({ colHeaders, data }));
  }

  addMatrixColumn(field: any): void {
    const data = this.matrixData[field.name];
    if (!data) return;
    data.forEach(row => row.push(''));
    const headers = this.matrixColHeadersData[field.name] || [];
    headers.push(`Col ${data[0].length}`);
    this.matrixColHeadersData[field.name] = headers;
    this.clearMatrixSelection(field.name);
    this.group.get(field.name)?.setValue(JSON.stringify({ colHeaders: headers, data }));
  }

  removeMatrixRow(field: any): void {
    const data = this.matrixData[field.name];
    if (!data || data.length <= 1) {
      this.toastrNotificationService.showInfo('At least one row is required.');
      return;
    }
    data.pop();
    this.clearMatrixSelection(field.name);
    const colHeaders = this.matrixColHeadersData[field.name] || [];
    this.group.get(field.name)?.setValue(JSON.stringify({ colHeaders, data }));
  }

  removeMatrixColumn(field: any): void {
    const data = this.matrixData[field.name];
    const cols = data?.[0]?.length || 0;
    if (!data || cols <= 1) {
      this.toastrNotificationService.showInfo('At least one column is required.');
      return;
    }
    data.forEach(row => row.pop());
    const headers = this.matrixColHeadersData[field.name] || [];
    headers.pop();
    this.matrixColHeadersData[field.name] = headers;
    this.clearMatrixSelection(field.name);
    this.group.get(field.name)?.setValue(JSON.stringify({ colHeaders: headers, data }));
  }

  hasMatrixSelection(fieldName: string): boolean {
    return (this.matrixSelectedRows[fieldName]?.size || 0) > 0 || (this.matrixSelectedCols[fieldName]?.size || 0) > 0;
  }

  isMatrixRowSelected(fieldName: string, index: number): boolean {
    return this.matrixSelectedRows[fieldName]?.has(index) || false;
  }

  isMatrixColSelected(fieldName: string, index: number): boolean {
    return this.matrixSelectedCols[fieldName]?.has(index) || false;
  }

  toggleMatrixRowSelection(fieldName: string, index: number, checked: boolean): void {
    if (!this.matrixSelectedRows[fieldName]) this.matrixSelectedRows[fieldName] = new Set<number>();
    if (checked) this.matrixSelectedRows[fieldName].add(index);
    else this.matrixSelectedRows[fieldName].delete(index);
  }

  toggleMatrixColSelection(fieldName: string, index: number, checked: boolean): void {
    if (!this.matrixSelectedCols[fieldName]) this.matrixSelectedCols[fieldName] = new Set<number>();
    if (checked) this.matrixSelectedCols[fieldName].add(index);
    else this.matrixSelectedCols[fieldName].delete(index);
  }

  deleteSelectedMatrixItems(field: any): void {
    const fieldName = field.name;
    const data = this.matrixData[fieldName];
    const headers = this.matrixColHeadersData[fieldName] || [];
    if (!data?.length) return;

    const selectedRows = Array.from(this.matrixSelectedRows[fieldName] || []).sort((a, b) => b - a);
    const selectedCols = Array.from(this.matrixSelectedCols[fieldName] || []).sort((a, b) => b - a);

    if (!selectedRows.length && !selectedCols.length) {
      this.toastrNotificationService.showInfo('Select row(s) or column(s) to delete.');
      return;
    }

    if (selectedRows.length >= data.length) {
      this.toastrNotificationService.showInfo('At least one row is required.');
      return;
    }

    const totalCols = data[0]?.length || 0;
    if (selectedCols.length >= totalCols) {
      this.toastrNotificationService.showInfo('At least one column is required.');
      return;
    }

    selectedRows.forEach(r => data.splice(r, 1));
    selectedCols.forEach(c => {
      data.forEach(row => row.splice(c, 1));
      if (c < headers.length) headers.splice(c, 1);
    });

    this.matrixColHeadersData[fieldName] = headers;
    this.clearMatrixSelection(fieldName);
    this.group.get(fieldName)?.setValue(JSON.stringify({ colHeaders: headers, data }));
  }

  private clearMatrixSelection(fieldName: string): void {
    this.matrixSelectedRows[fieldName]?.clear();
    this.matrixSelectedCols[fieldName]?.clear();
  }

  //                                                               
  // Progress Bar
  //                                                               

  getProgressValue(field: any): number {
    const sourceVal = this.group.get(field.sourceField || field.name)?.value;
    if (sourceVal !== null && sourceVal !== undefined && sourceVal !== '') {
      const raw = parseFloat(String(sourceVal));
      if (!isNaN(raw)) return Math.min(100, Math.max(0, raw));
    }
    const max = field.max || 100;
    const current = parseFloat(String(this.group.get(field.currentField || field.name)?.value || 0));
    const total = parseFloat(String(this.group.get(field.totalField || field.name)?.value || max));
    return total > 0 ? Math.min(100, Math.max(0, (current / total) * 100)) : 0;
  }

  //                                                               
  // Voice Input
  //                                                               

  toggleVoiceInput(fieldName: string): void {
    if (this.voiceListening[fieldName]) {
      this.voiceRecognitions[fieldName]?.stop();
      this.voiceListening[fieldName] = false;
      this.cdr.markForCheck();
      return;
    }
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      this.toastrNotificationService.showError('Speech recognition is not supported in this browser.');
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';
    recognition.onresult = (event: any) => {
      const transcript: string = event.results[0][0].transcript;
      const ctrl = this.group.get(fieldName);
      if (ctrl) ctrl.setValue((ctrl.value ? ctrl.value + ' ' : '') + transcript);
      this.voiceListening[fieldName] = false;
      this.cdr.markForCheck();
    };
    recognition.onerror = () => { this.voiceListening[fieldName] = false; this.cdr.markForCheck(); };
    recognition.onend = () => { this.voiceListening[fieldName] = false; this.cdr.markForCheck(); };
    this.voiceRecognitions[fieldName] = recognition;
    recognition.start();
    this.voiceListening[fieldName] = true;
    this.cdr.markForCheck();
  }

  //                                                               
  // Barcode Scanner
  //                                                               

  async onBarcodeFileSelected(event: any, fieldName: string): Promise<void> {
    const file: File = event.target?.files?.[0];
    if (!file) return;
    const objectUrl = URL.createObjectURL(file);
    try {
      let detectedValue: string | null = null;

      // Try native BarcodeDetector API first (Chromium-only)
      const BarcodeDetectorApi = (window as any).BarcodeDetector;
      if (BarcodeDetectorApi) {
        try {
          const img = new Image();
          await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error('img load')); img.src = objectUrl; });
          const detector = new BarcodeDetectorApi({ formats: ['qr_code', 'code_128', 'ean_13', 'upc_a'] });
          const codes = await detector.detect(img);
          if (codes.length > 0) detectedValue = codes[0].rawValue;
        } catch { /* fall through to ZXing */ }
      }

      // Fallback: ZXing multi-format reader
      if (detectedValue === null) {
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        const reader = new BrowserMultiFormatReader();
        const result = await reader.decodeFromImageUrl(objectUrl);
        detectedValue = result.getText();
      }

      if (detectedValue) {
        this.group.get(fieldName)?.setValue(detectedValue);
        this.toastrNotificationService.showSuccess('Barcode detected: ' + detectedValue);
      } else {
        this.toastrNotificationService.showInfo('No barcode detected in the image.');
      }
    } catch {
      this.toastrNotificationService.showInfo('No barcode detected in the image. Please enter the value manually.');
    } finally {
      URL.revokeObjectURL(objectUrl);
      this.cdr.markForCheck();
    }
  }

  //                                                               
  // Webcam Photo
  //                                                               

  async startWebcam(fieldName: string): Promise<void> {
    const videoEl = document.getElementById(`${this.domFieldKey}_webcam`) as HTMLVideoElement;
    if (!videoEl) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      this.webcamStreams[fieldName] = stream;
      videoEl.srcObject = stream;
      await videoEl.play();
      this.cdr.markForCheck();
    } catch {
      this.toastrNotificationService.showError('Camera access denied or not available.');
    }
  }

  captureWebcam(fieldName: string): void {
    const videoEl = document.getElementById(`${this.domFieldKey}_webcam`) as HTMLVideoElement;
    if (!videoEl) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoEl.videoWidth || 320;
    canvas.height = videoEl.videoHeight || 240;
    canvas.getContext('2d')!.drawImage(videoEl, 0, 0);
    this.webcamCaptured[fieldName] = canvas.toDataURL('image/jpeg', 0.85);
    this.stopWebcam(fieldName);
    this.cdr.markForCheck();
  }

  stopWebcam(fieldName: string): void {
    this.webcamStreams[fieldName]?.getTracks().forEach(t => t.stop());
    this.webcamStreams[fieldName] = null;
  }

  openWebcamModal(fieldName: string): void {
    this.webcamModalOpen[fieldName] = true;
    this.webcamCaptured[fieldName] = '';
    this.cdr.markForCheck();
    setTimeout(() => this.startWebcam(fieldName), 100);
  }

  closeWebcamModal(fieldName: string): void {
    this.stopWebcam(fieldName);
    this.webcamModalOpen[fieldName] = false;
    this.webcamCaptured[fieldName] = '';
    this.cdr.markForCheck();
  }

  useCapture(fieldName: string): void {
    const dataUrl = this.webcamCaptured[fieldName];
    if (!dataUrl) return;
    fetch(dataUrl)
      .then(r => r.blob())
      .then(blob => {
        const file = new File([blob], `webcam_${fieldName}_${Date.now()}.jpg`, { type: 'image/jpeg' });
        this.webcamModalOpen[fieldName] = false;
        this.webcamCaptured[fieldName] = '';
        this.cdr.markForCheck();
        const dt = new DataTransfer();
        dt.items.add(file);
        this.processFiles(dt.files, fieldName);
      });
  }

  retakeWebcam2(fieldName: string): void {
    this.webcamCaptured[fieldName] = '';
    this.cdr.markForCheck();
    setTimeout(() => this.startWebcam(fieldName), 50);
  }

  //                                                               
  // Image Annotation
  //                                                               

  onAnnotationFileSelect(event: any, fieldName: string): void {
    const file: File = event.target?.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    this.openAnnotationModal(file, fieldName);
    (event.target as HTMLInputElement).value = '';
  }

  onAnnotationDrop(event: DragEvent, fieldName: string): void {
    event.preventDefault();
    this.dragActive[fieldName] = false;
    const file = event.dataTransfer?.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    this.openAnnotationModal(file, fieldName);
  }

  openAnnotationModal(file: File, fieldName: string): void {
    const reader = new FileReader();
    reader.onload = (e) => {
      const src = e.target?.result as string;
      this.annotationImages[fieldName] = src;
      this.annotationModalOpen[fieldName] = true;
      this.annotationTool[fieldName] = 'pen';
      this.annotationColor[fieldName] = '#ef4444';
      this.annotationLineWidth[fieldName] = 3;
      this.annotationHistory[fieldName] = [];
      this.annotationTextInput[fieldName] = '';
      this.cdr.markForCheck();
      setTimeout(() => this.initAnnotationCanvas(fieldName, src), 80);
    };
    reader.readAsDataURL(file);
  }

  initAnnotationCanvas(fieldName: string, src: string): void {
    const canvasEl = document.getElementById(`${this.domFieldKey}_canvas`) as HTMLCanvasElement;
    if (!canvasEl) return;
    const img = new Image();
    img.onload = () => {
      canvasEl.width = img.naturalWidth;
      canvasEl.height = img.naturalHeight;
      const ctx = canvasEl.getContext('2d')!;
      ctx.drawImage(img, 0, 0);
      this.annotationCtx[fieldName] = ctx;
      this.annotationHistory[fieldName] = [ctx.getImageData(0, 0, canvasEl.width, canvasEl.height)];
      this.cdr.markForCheck();
    };
    img.src = src;
  }

  annotationMouseDown(event: MouseEvent, fieldName: string): void {
    event.preventDefault();
    const canvas = event.currentTarget as HTMLCanvasElement;
    const { x, y } = this.getCanvasPos(event, canvas);
    const tool = this.annotationTool[fieldName] || 'pen';
    const ctx = this.annotationCtx[fieldName];
    if (!ctx) return;

    if (tool === 'text') {
      const text = this.annotationTextInput[fieldName] || '';
      if (text) {
        const lw = this.annotationLineWidth[fieldName] || 3;
        ctx.font = `${lw * 6}px Arial`;
        ctx.fillStyle = this.annotationColor[fieldName] || '#ef4444';
        ctx.fillText(text, x, y);
        this.annotationHistory[fieldName].push(ctx.getImageData(0, 0, canvas.width, canvas.height));
      }
      return;
    }

    this.annotationDrawing[fieldName] = true;
    this.annotationStartPos[fieldName] = { x, y };
    this.annotationLastPos[fieldName] = { x, y };
    if (['rect', 'circle', 'arrow'].includes(tool)) {
      this.annotationSnapshot[fieldName] = ctx.getImageData(0, 0, canvas.width, canvas.height);
    } else {
      ctx.beginPath();
      ctx.moveTo(x, y);
    }
  }

  annotationMouseMove(event: MouseEvent, fieldName: string): void {
    if (!this.annotationDrawing[fieldName]) return;
    const canvas = event.currentTarget as HTMLCanvasElement;
    const { x, y } = this.getCanvasPos(event, canvas);
    const ctx = this.annotationCtx[fieldName];
    if (!ctx) return;

    const tool = this.annotationTool[fieldName] || 'pen';
    const color = this.annotationColor[fieldName] || '#ef4444';
    const lw = this.annotationLineWidth[fieldName] || 3;
    const start = this.annotationStartPos[fieldName];

    if (tool === 'pen') {
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y);
    } else if (tool === 'eraser') {
      const prevOp = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = lw * 6;
      ctx.lineCap = 'round';
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.globalCompositeOperation = prevOp;
    } else if (start && this.annotationSnapshot[fieldName]) {
      ctx.putImageData(this.annotationSnapshot[fieldName]!, 0, 0);
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = lw;
      if (tool === 'rect') {
        ctx.strokeRect(start.x, start.y, x - start.x, y - start.y);
      } else if (tool === 'circle') {
        const rx = Math.abs(x - start.x) / 2;
        const ry = Math.abs(y - start.y) / 2;
        ctx.beginPath();
        ctx.ellipse(start.x + (x - start.x) / 2, start.y + (y - start.y) / 2, rx || 1, ry || 1, 0, 0, 2 * Math.PI);
        ctx.stroke();
      } else if (tool === 'arrow') {
        this.drawArrowAnnotation(ctx, start.x, start.y, x, y, lw, color);
      }
    }
  }

  annotationMouseUp(event: MouseEvent, fieldName: string): void {
    if (!this.annotationDrawing[fieldName]) return;
    this.annotationDrawing[fieldName] = false;
    this.annotationStartPos[fieldName] = null;
    this.annotationSnapshot[fieldName] = null;
    const canvas = event.currentTarget as HTMLCanvasElement;
    const ctx = this.annotationCtx[fieldName];
    if (ctx) {
      this.annotationHistory[fieldName].push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    }
  }

  private getCanvasPos(event: MouseEvent, canvas: HTMLCanvasElement): { x: number; y: number } {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height)
    };
  }

  private drawArrowAnnotation(ctx: CanvasRenderingContext2D, fromX: number, fromY: number, toX: number, toY: number, lw: number, color: string): void {
    const headLen = lw * 8;
    const angle = Math.atan2(toY - fromY, toX - fromX);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(fromX, fromY);
    ctx.lineTo(toX, toY);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(toX, toY);
    ctx.lineTo(toX - headLen * Math.cos(angle - Math.PI / 6), toY - headLen * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(toX - headLen * Math.cos(angle + Math.PI / 6), toY - headLen * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
  }

  annotationUndo(fieldName: string): void {
    const history = this.annotationHistory[fieldName];
    if (!history || history.length <= 1) return;
    history.pop();
    const prev = history[history.length - 1];
    const ctx = this.annotationCtx[fieldName];
    if (ctx && prev) {
      ctx.putImageData(prev, 0, 0);
      this.cdr.markForCheck();
    }
  }

  saveAnnotation(fieldName: string): void {
    const canvasEl = document.getElementById(`${this.domFieldKey}_canvas`) as HTMLCanvasElement;
    if (!canvasEl) return;
    canvasEl.toBlob(blob => {
      if (!blob) return;
      const file = new File([blob], `annotated_${fieldName}_${Date.now()}.jpg`, { type: 'image/jpeg' });
      this.annotationModalOpen[fieldName] = false;
      this.annotationImages[fieldName] = '';
      this.cdr.markForCheck();
      const dt = new DataTransfer();
      dt.items.add(file);
      this.processFiles(dt.files, fieldName);
    }, 'image/jpeg', 0.9);
  }

  closeAnnotationModal(fieldName: string): void {
    this.annotationModalOpen[fieldName] = false;
    this.annotationImages[fieldName] = '';
    this.annotationCtx[fieldName] = null;
    this.cdr.markForCheck();
  }

  //     Signature                                                             

  private restoreSignatureCanvas(fieldName: string, dataUrl: string): void {
    const canvas = document.getElementById(this.domFieldKey + '_sig_canvas') as HTMLCanvasElement;
    if (!canvas) return;
    const ctx = this.signatureCtx[fieldName] || this.initSignatureCanvas(fieldName);
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      this.signatureEmpty[fieldName] = false;
    };
    img.src = dataUrl;
  }

  private initSignatureCanvas(fieldName: string): CanvasRenderingContext2D | null {
    const canvas = document.getElementById(this.domFieldKey + '_sig_canvas') as HTMLCanvasElement;
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    this.signatureCtx[fieldName] = ctx;
    return ctx;
  }

  private getSigCanvasPos(event: MouseEvent | Touch, canvas: HTMLCanvasElement): { x: number; y: number } {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height)
    };
  }

  private saveSignatureValue(fieldName: string): void {
    const canvas = document.getElementById(this.domFieldKey + '_sig_canvas') as HTMLCanvasElement;
    if (canvas) {
      this.group.get(fieldName)?.setValue(canvas.toDataURL('image/png'));
      this.group.get(fieldName)?.markAsTouched();
    }
  }

  signatureMouseDown(event: MouseEvent, fieldName: string): void {
    event.preventDefault();
    const canvas = event.currentTarget as HTMLCanvasElement;
    const ctx = this.signatureCtx[fieldName] || this.initSignatureCanvas(fieldName);
    if (!ctx) return;
    const { x, y } = this.getSigCanvasPos(event, canvas);
    this.signatureDrawing[fieldName] = true;
    this.signatureEmpty[fieldName] = false;
    ctx.beginPath();
    ctx.moveTo(x, y);
  }

  signatureMouseMove(event: MouseEvent, fieldName: string): void {
    if (!this.signatureDrawing[fieldName]) return;
    const canvas = event.currentTarget as HTMLCanvasElement;
    const ctx = this.signatureCtx[fieldName];
    if (!ctx) return;
    const { x, y } = this.getSigCanvasPos(event, canvas);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  signatureMouseUp(event: MouseEvent, fieldName: string): void {
    if (!this.signatureDrawing[fieldName]) return;
    this.signatureDrawing[fieldName] = false;
    this.saveSignatureValue(fieldName);
  }

  signatureTouchStart(event: TouchEvent, fieldName: string): void {
    event.preventDefault();
    const touch = event.touches[0];
    const canvas = event.currentTarget as HTMLCanvasElement;
    const ctx = this.signatureCtx[fieldName] || this.initSignatureCanvas(fieldName);
    if (!ctx) return;
    const { x, y } = this.getSigCanvasPos(touch, canvas);
    this.signatureDrawing[fieldName] = true;
    this.signatureEmpty[fieldName] = false;
    ctx.beginPath();
    ctx.moveTo(x, y);
  }

  signatureTouchMove(event: TouchEvent, fieldName: string): void {
    event.preventDefault();
    if (!this.signatureDrawing[fieldName]) return;
    const touch = event.touches[0];
    const canvas = event.currentTarget as HTMLCanvasElement;
    const ctx = this.signatureCtx[fieldName];
    if (!ctx) return;
    const { x, y } = this.getSigCanvasPos(touch, canvas);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  signatureTouchEnd(event: TouchEvent, fieldName: string): void {
    if (!this.signatureDrawing[fieldName]) return;
    this.signatureDrawing[fieldName] = false;
    this.saveSignatureValue(fieldName);
  }

  clearSignature(fieldName: string): void {
    const canvas = document.getElementById(this.domFieldKey + '_sig_canvas') as HTMLCanvasElement;
    if (!canvas) return;
    const ctx = this.signatureCtx[fieldName] || this.initSignatureCanvas(fieldName);
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    this.signatureEmpty[fieldName] = true;
    this.group.get(fieldName)?.setValue('');
    this.group.get(fieldName)?.markAsTouched();
  }
}




