import { Component, OnInit, OnDestroy, ChangeDetectorRef, HostListener } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormGroup, FormBuilder, Validators, FormArray } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Subject, firstValueFrom } from 'rxjs';
import { takeUntil, filter } from 'rxjs/operators';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { MatIconModule } from '@angular/material/icon';

import { FormCSSService } from '../../../services/FormCSS.service';
import { AuthService } from '../../../services/AuthService';
import { EnvService } from '../../../services/EnvService';
import { ToastrNotificationService } from '../../../services/ToastrNotification.service';
import { DynamicSectionComponent } from '../dynamic-section/dynamic-section.component';
import { PageTitleService } from '../../../services/PageTitle.service';
import { MobileUsersService } from '../../../services/MobileUsers.service';
import { FormGridSettingService } from '../../../services/FormGridSetting.service';
import { AIService } from '../../../services/AI.service';
import { AiGridAssistantComponent, GridAction } from '../../../components/ai-grid-assistant/ai-grid-assistant.component';
import { RecordViewComponent } from '../../../components/record-view/record-view.component';
import { RoleService } from '../../../services/Role.service';
import { CommonDataUpdateService } from '../../../services/CommonDataUpdate.service';

@Component({
  selector: 'app-dynamic-grid',
  standalone: true,
  host: { class: 'theme-light' },
  imports: [CommonModule, FormsModule, ReactiveFormsModule, DynamicSectionComponent, DragDropModule, MatIconModule, AiGridAssistantComponent, RecordViewComponent],
  providers: [DatePipe],
  templateUrl: './dynamic-grid.component.html',
})
export class DynamicGridComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  private pendingAutoOpenRecordId: string | null = null;
  private pendingWorkflowReviewId: string | null = null;

  // Form metadata
  formCode = '';
  formVersion: number | null = null;
  isFormVersionLoading = false;
  canInsertPermission = false;
  canUpdatePermission = false;
  canDeletePermission = false;
  canShowActionMenuPermission = false;
  canViewMenuPermission = false;
  canEditMenuPermission = false;
  canShareMenuPermission = false;
  canGenerateQrMenuPermission = false;
  canEmailMenuPermission = false;
  canCopyMenuPermission = false;
  canGeneratePdfMenuPermission = false;
  canExportExcelMenuPermission = false;
  canExportWordMenuPermission = false;
  canExportImageMenuPermission = false;
  canExportRtfMenuPermission = false;
  canSendToMobileMenuPermission = false;
  canOpenFormSetting = false;
  canOpenGridSetting = false;
  formTitle = '';
  schema: any = null;
  dataSaveTableName = '';

  // Reactive form (for add/edit modal)
  form!: FormGroup;
  isFormLoading = false;

  // Grid data
  tableData: any[] = [];
  filteredData: any[] = [];
  displayedColumns: string[] = [];
  gridLabelMap: { [fieldName: string]: string } = {};  // Maps field names to grid labels
  gridPipeMap: { [fieldName: string]: string } = {};   // Maps field names to configured display pipe format
  gridControlTypeMap: { [fieldName: string]: string } = {}; // Maps field names to control type
  private _isLoading = false;
  private _isExportingPdf = false;
  private _isExportingImage = false;
  private _isProcessing = false;
  private _exportProgressMessage = '';
  private _uiRefreshScheduled = false;

  get isLoading(): boolean { return this._isLoading; }
  set isLoading(value: boolean) {
    this._isLoading = value;
    this.requestUiRefresh();
  }

  get isExportingPdf(): boolean { return this._isExportingPdf; }
  set isExportingPdf(value: boolean) {
    this._isExportingPdf = value;
    this.requestUiRefresh();
  }

  get isExportingImage(): boolean { return this._isExportingImage; }
  set isExportingImage(value: boolean) {
    this._isExportingImage = value;
    this.requestUiRefresh();
  }

  get isProcessing(): boolean { return this._isProcessing; }
  set isProcessing(value: boolean) {
    this._isProcessing = value;
    this.requestUiRefresh();
  }

  get exportProgressMessage(): string { return this._exportProgressMessage; }
  set exportProgressMessage(value: string) {
    this._exportProgressMessage = value;
    this.requestUiRefresh();
  }

  // Filters
  searchQuery = '';
  fromDate = '';
  toDate = '';
  exportType = 'All Records';
  workflowStatusFilter: 'all' | 'pending' | 'approved' | 'rejected' | 'none' = 'all';
  isWorkflowStatusFilterLoading = false;

  // Settings popup (API-driven, no reactive form)
  showSettingsPopup = false;
  settingsActiveTab: 'form' | 'grid' = 'form';
  isSettingsLoading = false;
  settingsRows: any[] = [];
  settingsColumns: string[] = [];
  settingsEditRecordId = '';
  settingsEditValues: { [key: string]: any } = {};
  settingsEditKeys: string[] = [];
  settingsEditorControlType = '';
  isSettingsSaving = false;
  private readonly settingsBooleanFields = new Set([
    'isrequired', 'isenable', 'isvisible', 'ingridview', 'fieldlock', 'formactive', 'formactiveformobile'
  ]);
  private readonly settingsReadOnlyFields = new Set([
    'id', 'recordid', 'formcode', 'formname', 'formjson'
  ]);
  private readonly formSettingsAllowedFields = new Set([
    'clientformname',
    'formreportnote',
    'forminformation',
    'formreportdescription',
    'formactiveformobile',
    'formactive',
    'addbuttoncaption',
    'savebuttoncaption',
    'updatebuttoncaption',
    'cancelbuttoncaption',
    'editbuttoncaption',
    'sharebuttoncaption',
    'emailbuttoncaption',
    'copybuttoncaption',
    'deletebuttoncaption',
    'pdfbuttoncaption',
    'excelbuttoncaption',
    'wordbuttoncaption',
    'imagebuttontextcaption',
    'rtfbuttontextcaption',
    'qrbuttoncaption',
    'sendtomobilebuttoncaption'
  ]);
  private readonly settingsPipeFieldNames = new Set(['pipename', 'pipe', 'pipeformat', 'format']);
  private readonly datePipePatterns = ['MM/dd/yyyy', 'dd/MM/yyyy', 'yyyy-MM-dd', 'dd MMM yyyy', 'dd MMMM yyyy'];
  private readonly timePipePatterns = ['HH:mm', 'HH:mm:ss', 'hh:mm a', 'hh:mm:ss a'];
  private readonly dateTimePipePatterns = ['yyyy-MM-dd HH:mm:ss', 'dd/MM/yyyy hh:mm a', 'MM/dd/yyyy hh:mm a'];
  private readonly emailMaskPatterns = ['1-@-1', '2-@-1', '2-@-2', '3-@-2'];
  private readonly phoneMaskPatterns = ['2-*-2', '3-*-2', '3-*-3'];
  private readonly textMaskPatterns = ['*', '#'];
  private readonly booleanPipePatterns = ['Yes / No'];

  // Pagination
  currentPage = 1;
  pageSize = 10;
  pageSizeOptions = [5, 10, 25, 50, 100];

  // Select all toggle
  selectAll = false;

  // Active row action menu id
  activeMenuRowId: any = null;

  showWorkflowHistoryModal = false;
  isWorkflowHistoryLoading = false;
  workflowHistoryRecordId = '';
  workflowHistory: any[] = [];

  // Menu positioning flag
  isMenuNearBottom = false;

  // Modal state
  showModal = false;
  showApprovalNumberPopup = false;
  temporaryApprovalNumber: number | null = null;
  approvalNumberPopupTitle = 'Submitted for approval';
  approvalNumberPopupDescription = 'This number is temporary and is used while the record is awaiting approval.';
  modalMode: 'add' | 'edit' | 'copy' = 'add';
  editRecordId: any = null;
  approvalWorkflowRecordId: string | null = null;
  approvalRequestType = '';
  approvalWorkflowComments = '';
  isSavingWorkflowDecision = false;

  // Record view modal
  showViewModal = false;
  viewRecordData: any = null;
  viewRecordId: any = null;
  /** Maps lowercase column name  fetched file items for the current view record */
  viewFileLinksData: { [colLower: string]: { name: string; link: string; fromDate: string; toDate: string; fileComment: string; remarkNote: string }[] } = {};

  // Stable cached references for record-view bindings (getters returning new objects every cycle cause infinite re-renders)
  private _fileUploadColumnList: string[] = [];
  private _fileUploadTypeMapCache: { [col: string]: string } = {};
  private _matrixColumnNameList: string[] = [];
  private _matrixFieldConfigMap: { [col: string]: any } = {};
  private _signatureColumnNameList: string[] = [];

  get fileUploadColumnList(): string[] { return this._fileUploadColumnList; }
  get fileUploadTypeMap(): { [col: string]: string } { return this._fileUploadTypeMapCache; }
  get matrixColumnNameList(): string[] { return this._matrixColumnNameList; }
  get matrixFieldConfigMap(): { [col: string]: any } { return this._matrixFieldConfigMap; }
  get signatureColumnNameList(): string[] { return this._signatureColumnNameList; }

  resolveActionIcon(rawIcon: any, fallbackIcon: string): string {
    const value = String(rawIcon ?? '').trim();
    if (!value) return fallbackIcon;
    if (/^[a-z0-9_]+$/i.test(value)) return value;

    const lowered = value.toLowerCase();
    const map: { [key: string]: string } = {
      'fa-eye': 'visibility',
      'fa-edit': 'edit',
      'fa-pencil': 'edit',
      'fa-share-alt': 'share',
      'fa-share-nodes': 'share',
      'fa-qrcode': 'qr_code',
      'fa-envelope': 'mail',
      'fa-copy': 'content_copy',
      'fa-trash': 'delete',
      'fa-file-pdf': 'picture_as_pdf',
      'fa-file-excel': 'table_chart',
      'fa-file-word': 'description',
      'fa-file-image': 'image',
      'fa-mobile': 'phone_android',
      'fa-link': 'link',
      'fa-download': 'download',
      'fa-times': 'close',
      'fa-check': 'check'
    };

    for (const key of Object.keys(map)) {
      if (lowered.includes(key)) return map[key];
    }

    return fallbackIcon;
  }

  resolveActionIconClasses(rawIcon: any, fallbackClasses: string): string {
    const value = String(rawIcon ?? '').trim();
    if (!value) return fallbackClasses;

    const cleaned = value
      .split(/\s+/)
      .filter((token) => token && !token.startsWith('fa'))
      .join(' ')
      .trim();

    return cleaned || fallbackClasses;
  }

  private refreshFileUploadCaches(): void {
    this._fileUploadColumnList = [...this.fileUploadColumns];
    const tm: { [col: string]: string } = {};
    this.fileUploadFieldMap.forEach((v, k) => { tm[k] = v.type || 'file'; });
    this._fileUploadTypeMapCache = tm;
  }

  private refreshMatrixCaches(): void {
    this._matrixColumnNameList = [...this.matrixFieldMap.keys()];
    const cm: { [col: string]: any } = {};
    this.matrixFieldMap.forEach((v, k) => { cm[k] = v; });
    this._matrixFieldConfigMap = cm;
  }

  private refreshSignatureCaches(): void {
    this._signatureColumnNameList = [...this.signatureColumns];
  }

  // QR modal (legacy  kept for qrImageUrl getter)
  showQrModal = false;
  qrRecordData: any = null;

  // Delete confirm
  showDeleteConfirm = false;
  deleteRecordId: any = null;
  showFormInformationPopup = false;
  showGridTour = false;
  gridTourStepIndex = 0;
  readonly gridTourSteps = [
    {
      title: 'Form and grid settings',
      description: 'Use the settings buttons to review form configuration and customize which fields appear in the records grid.'
    },
    {
      title: 'Filter records',
      description: 'Choose a date range to narrow the records, or use Search to find matching values in the grid.'
    },
    {
      title: 'Export records',
      description: 'Choose whether to export selected records or all records, then use Export to download the data.'
    },
    {
      title: 'Select and manage records',
      description: 'Select rows with the checkboxes. Available row actions let you view or edit records, while permitted users can delete selected records.'
    },
    {
      title: 'Add a record',
      description: 'Use the plus button to create a record when your account has permission to add records.'
    },
    {
      title: 'Add a record using QR',
      description: 'Select the QR scanner button in the toolbar to create a QR code. Scan it with a mobile device to open this form and add a record.'
    }
  ];

  // Delete multiple confirm
  showDeleteSelectedConfirm = false;
  deleteProgressCount = 0;
  deleteTotalCount = 0;
  formDesignCSS: any = null;

  //    Unified Operation Popup                                    
  isReportFormVisible = false;
  operationModeTitle = '';

  // popup mode flags
  shareButton = false;
  qrCodeButton = false;
  emailButton = false;
  pdfButton = false;
  wordButton = false;
  excelButton = false;
  sendToMobileButton = false;
  cloneToSelectedDateButton = false;
  addRecordUsingQrButton = false;
  deleteMultiple = false;
  deleteButton = false;

  // Share
  shareLinkUrl = '';
  shareRow: any = null;
  sharePopupActiveTab: 'details' | 'qr' = 'details';
  shareQrVisible = false;
  shareQrImageUrl = '';

  // QR
  myAngularxQrCode = '';
  qrReport: { gridLabel: string; value: any }[] = [];

  // Email
  emailForm!: FormGroup;
  emailReportSubject = '';
  emailReport = '';
  activeEmailRow: any = null;

  // Excel
  excelReport: { gridLabel: string; value: any }[] = [];

  // Send to Mobile
  sendMobileJobUsingEmail = '';
  mobileJobProjectName = '';
  jobInformation = '';
  jobNote = '';
  mobileJobStartDate = '';
  mobileJobEndDate = '';
  qrCodeUrl = '';
  mobileJobUserList: any[] = [];
  private _activeMobileRow: any = null;
  cloneSelectedDate = '';
  private _activeCloneRow: any = null;

  formList: any[] = [];

  // File upload grid handling
  private readonly fileUploadControlTypes = new Set([
    'file',
    'photowithcomment',
    'documentwithexpiration',
    'documentwithexpirationandremarknote',
    'webcamphoto',
    'imageannotation'
  ]);
  private readonly multiselectControlTypes = new Set([
    'multiselect',
    'checkboxlist'
  ]);
  private fileUploadColumns = new Set<string>();
  private fileUploadFieldMap = new Map<string, any>(); // colName -> { type, label }
  private multiselectFieldMap = new Map<string, any>();
  private multiselectSelectionCache = new Map<string, { [fieldName: string]: string[] }>();
  private multiselectSelectionLoadInProgress = new Set<string>();
  private repeaterCellValueCache = new Map<string, Map<string, string>>();
  private repeaterCellCountCache = new Map<string, Map<string, number>>();
  private rowNestedJsonCache = new Map<string, any>();
  private rowNestedJsonLoadInProgress = new Map<string, Promise<any | null>>();
  private rowNestedJsonLoadAttempted = new Set<string>();
  showDocumentsPopup = false;
  isDocumentsLoading = false;
  isDocumentsUploading = false;
  isDragOverDocuments = false;
  selectedDocumentColumn = '';
  selectedDocumentColumnLabel = '';
  selectedDocumentRecordId: any = null;
  selectedDocumentRecordGuid = '';
  uploadedDocumentList: any[] = [];
  private selectedDocumentRow: any = null;
  private documentListRequestId = 0;
  private documentRepeaterLevels = new WeakMap<object, Set<string>>();

  // Document preview popup state
  showDocumentPreviewPopup = false;
  previewDocumentName = '';
  previewDocumentType: 'image' | 'pdf' | 'other' = 'other';
  previewDocumentUrl = '';
  previewDocumentSafeUrl: SafeResourceUrl | null = null;

  // Document delete confirm popup
  showDeleteDocConfirm = false;
  pendingDeleteDoc: any = null;
  pendingDeleteDocName = '';
  isDeletingDocument = false;

  // In-grid multiselect popup state
  showMultiselectPopup = false;
  isMultiselectPopupLoading = false;
  isMultiselectPopupSaving = false;
  multiselectPopupRecordId: any = null;
  multiselectPopupColumn = '';
  multiselectPopupColumnLabel = '';
  multiselectPopupOptions: Array<{ value: string; label: string; selected: boolean }> = [];
  private multiselectPopupRowRef: any = null;

  // Special column maps (tags / color / status / matrix / signature)
  private tagsFieldMap = new Map<string, any>();
  private colorColumns = new Set<string>();
  private statusFieldMap = new Map<string, any>();
  private matrixFieldMap = new Map<string, any>();
  private optionLabelFieldMap = new Map<string, any>();
  private selectFieldMap = new Map<string, any>();
  private currencyFieldMap = new Map<string, any>();
  private signatureColumns = new Set<string>();
  private gpsColumns = new Set<string>();
  private timeColumns = new Set<string>();
  private nestedTextOverflowColumns = new Set<string>();
  private nestedRepeaterTypedColumns = new Set<string>();
  private nestedRepeaterColumns = new Set<string>();

  // Signature preview popup state
  showSignaturePopup = false;
  signaturePopupData = '';
  signaturePopupColumnLabel = '';
  signaturePopupRecordId: any = null;
  signatureRepeaterEntries: Array<{ label: string; value: string }> = [];
  signatureRepeaterSelectedIndex = 0;
  private signaturePopupRequestId = 0;

  // GPS map popup state
  showGpsPopup = false;
  gpsPopupColumnLabel = '';
  gpsPopupRecordId: any = null;
  gpsPopupCoords = '';
  gpsPopupSafeUrl: SafeResourceUrl | null = null;

  // In-grid tags popup state
  showTagsPopup = false;
  isTagsPopupSaving = false;
  tagsPopupRecordId: any = null;
  tagsPopupColumn = '';
  tagsPopupColumnLabel = '';
  tagsPopupTags: string[] = [];
  tagsPopupNewInput = '';
  tagsPopupEditingIndex: number | null = null;
  tagsPopupEditingValue = '';
  private tagsPopupRowRef: any = null;

  // In-grid matrix popup state
  showMatrixPopup = false;
  isMatrixPopupSaving = false;
  matrixPopupRecordId: any = null;
  matrixPopupColumn = '';
  matrixPopupColumnLabel = '';
  matrixPopupData: string[][] = [];
  matrixPopupColHeaders: string[] = [];
  matrixPopupRowHeaders: string[] = [];
  matrixPopupSelectedRows = new Set<number>();
  matrixPopupSelectedCols = new Set<number>();
  matrixPopupField: any = null;
  private matrixPopupRowRef: any = null;
  matrixRepeaterEntries: Array<{ label: string; path: (string | number)[]; value: string }> = [];
  matrixRepeaterSelectedIndex = 0;
  private matrixRepeaterOriginalJson = '';
  private matrixPopupRequestId = 0;

  // Option-select popup (buttongroup / cardselect)
  showOptionSelectPopup = false;
  isOptionSelectPopupSaving = false;
  optionSelectPopupRecordId: any = null;
  optionSelectPopupColumn = '';
  optionSelectPopupColumnLabel = '';
  optionSelectPopupOptions: { text: string; value: string; icon?: string }[] = [];
  optionSelectPopupValue = '';
  private optionSelectPopupRowRef: any = null;

  // Repeater data preview popup (focused by clicked grid column)
  showRepeaterPreviewPopup = false;
  repeaterPreviewColumn = '';
  repeaterPreviewColumnLabel = '';
  repeaterPreviewRecordId: any = null;
  repeaterPreviewValues: string[] = [];




  // AI Suggest state
  isAISuggesting = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private formcss: FormCSSService,
    private fb: FormBuilder,
    private http: HttpClient,
    private authService: AuthService,
    private envService: EnvService,
    private datePipe: DatePipe,
    private toastr: ToastrNotificationService,
    private cdr: ChangeDetectorRef,
    private pageTitle: PageTitleService,
    private mobileUsersService: MobileUsersService,
    private formGridSettingService: FormGridSettingService,
    private sanitizer: DomSanitizer,
    private aiService: AIService,
    private roleService: RoleService,
    private commonDataUpdateService: CommonDataUpdateService
  ) {
    this.emailForm = this.fb.group({
      toEmail: ['', [Validators.required, Validators.email]],
      ccEmail: [''],
      bccEmail: [''],
      subject: [''],
      emailBody: ['']
    });
  }

  private requestUiRefresh(): void {
    if (this._uiRefreshScheduled) return;
    this._uiRefreshScheduled = true;

    queueMicrotask(() => {
      this._uiRefreshScheduled = false;
      try {
        this.cdr.markForCheck();
        this.cdr.detectChanges();
      } catch {
        // Ignore refresh errors during lifecycle transitions.
      }
    });
  }

  getPopupFooterThemeClasses(): string {
    const footerStyles = String(this.formDesignCSS?.backgroundPanel ?? '');
    const themeClasses = footerStyles
      .split(/\s+/)
      .filter(token => token && !/^-m(?:-|[trblxyse]-)/.test(token) && !/^p(?:-|[trblxyse]-)/.test(token))
      .join(' ');

    return themeClasses ;
  }

  async ngOnInit() {
    const now = new Date();
    const oneYearAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
    this.toDate = this.datePipe.transform(now, 'yyyy-MM-dd') || '';
    this.fromDate = this.datePipe.transform(oneYearAgo, 'yyyy-MM-dd') || '';

    // Subscribe to queryParams so openEdit is handled both:
    // (a) on initial navigation (when component is created fresh)
    // (b) when already on the same route and user clicks a notification (component is reused)
    this.route.queryParams.pipe(
      takeUntil(this.destroy$),
      filter(qp => !!qp['openEdit'])
    ).subscribe(qp => {
      const recordId = qp['openEdit'] as string;

      // Immediately remove from URL so a page refresh does not re-trigger the modal
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { openEdit: null },
        queryParamsHandling: 'merge',
        replaceUrl: true
      });

      if (this.formCode) {
        // Component already fully loaded - open modal directly
        this.openEditForRecord(recordId);
      } else {
        // Still initialising - store for the params subscription to pick up after data loads
        this.pendingAutoOpenRecordId = recordId;
      }
    });

    this.route.queryParams.pipe(
      takeUntil(this.destroy$),
      filter(qp => !!qp['approvalWorkflowRecordId'])
    ).subscribe(qp => {
      const workflowRecordId = String(qp['approvalWorkflowRecordId']);
      if (this.formCode && this.schema) {
        void this.openWorkflowReview(workflowRecordId);
      } else {
        this.pendingWorkflowReviewId = workflowRecordId;
      }
    });

    this.route.params.pipe(takeUntil(this.destroy$)).subscribe(async params => {      this.formList = await this.formcss.GetAllFormList();
      this.formCode = this.formList.filter((x: any) =>
        x.recordId === params['id'] ||
        x.formId   === params['id'] ||
        x.formCode === params['id']
      )?.[0]?.formCode || params['id'] || '';
      if (this.formCode) {
        await this.loadFormVersion();
        await this.loadFormPermissions();
        await this.loadSettingsPermissions();
        await this.loadFormSchema();
        await this.loadGridLabels();
        if (!this.pendingWorkflowReviewId) {
          await this.loadGridData();
        }

        if (this.pendingWorkflowReviewId) {
          const workflowRecordId = this.pendingWorkflowReviewId;
          this.pendingWorkflowReviewId = null;
          void this.openWorkflowReview(workflowRecordId);
        }

        this.mobileJobUserList = [];
        const mobileUsersResponse: any = await this.mobileUsersService.getAllMobileUsersList();
        this.mobileJobUserList = mobileUsersResponse?.apiData || [];

        // Open modal if a notification navigation arrived before data was ready
        if (this.pendingAutoOpenRecordId) {
          const recordId = this.pendingAutoOpenRecordId;
          this.pendingAutoOpenRecordId = null;
          this.openEditForRecord(recordId);
        }
      }
    });
  }

  private async loadFormVersion(): Promise<void> {
    this.formVersion = null;
    this.isFormVersionLoading = true;
    try {
      const history = await this.commonDataUpdateService.getFormUpdateHistory(this.formCode);
      const latestVersion = Number(history[0]?.formVersion);
      this.formVersion = Number.isInteger(latestVersion) && latestVersion >= 1 ? latestVersion : 1;
    } catch (error) {
      console.error('Unable to load form version:', error);
      this.toastr.showError('Unable to load the current form version.');
    } finally {
      this.isFormVersionLoading = false;
      this.cdr.detectChanges();
    }
  }

  private async loadFormPermissions(): Promise<void> {
    this.canInsertPermission = false;
    this.canUpdatePermission = false;
    this.canDeletePermission = false;
    this.canShowActionMenuPermission = false;
    this.canViewMenuPermission = false;
    this.canEditMenuPermission = false;
    this.canShareMenuPermission = false;
    this.canGenerateQrMenuPermission = false;
    this.canEmailMenuPermission = false;
    this.canCopyMenuPermission = false;
    this.canGeneratePdfMenuPermission = false;
    this.canExportExcelMenuPermission = false;
    this.canExportWordMenuPermission = false;
    this.canExportImageMenuPermission = false;
    this.canExportRtfMenuPermission = false;
    this.canSendToMobileMenuPermission = false;

    try {
      const permissions = await this.roleService.getMyFormPermissions(this.formCode);
      this.canInsertPermission = permissions.canInsert;
      this.canUpdatePermission = permissions.canUpdate;
      this.canDeletePermission = permissions.canDelete;
      this.canShowActionMenuPermission = permissions.canShowActionMenu;
      this.canViewMenuPermission = permissions.canViewMenu;
      this.canEditMenuPermission = permissions.canEditMenu;
      this.canShareMenuPermission = permissions.canShareMenu;
      this.canGenerateQrMenuPermission = permissions.canGenerateQrMenu;
      this.canEmailMenuPermission = permissions.canEmailMenu;
      this.canCopyMenuPermission = permissions.canCopyMenu;
      this.canGeneratePdfMenuPermission = permissions.canGeneratePdfMenu;
      this.canExportExcelMenuPermission = permissions.canExportExcelMenu;
      this.canExportWordMenuPermission = permissions.canExportWordMenu;
      this.canExportImageMenuPermission = permissions.canExportImageMenu;
      this.canExportRtfMenuPermission = permissions.canExportRtfMenu;
      this.canSendToMobileMenuPermission = permissions.canSendToMobileMenu;

      if (!this.canShowActionMenuPermission) {
        this.activeMenuRowId = null;
      }
    } catch (error) {
      console.error('Unable to load form permissions:', error);
    }
  }

  private async loadSettingsPermissions(): Promise<void> {
    this.canOpenFormSetting = false;
    this.canOpenGridSetting = false;

    try {
      const [formSettingPermissions, gridSettingPermissions] = await Promise.all([
        this.roleService.getMyFormPermissions('FORM-SETTING-001'),
        this.roleService.getMyFormPermissions('GRID-SETTING-001')
      ]);

      this.canOpenFormSetting = this.hasAnyPermission(formSettingPermissions);
      this.canOpenGridSetting = this.hasAnyPermission(gridSettingPermissions);
    } catch (error) {
      console.error('Unable to load form/grid setting permissions:', error);
    }
  }

  private hasAnyPermission(permissions: { canInsert: boolean; canUpdate: boolean; canDelete: boolean } | null | undefined): boolean {
    if (!permissions) return false;
    return permissions.canInsert || permissions.canUpdate || permissions.canDelete;
  }

  private denyOperation(message: string): void {
    this.toastr.showWarning(message);
  }

  private async openEditForRecord(recordId: string): Promise<void> {
    if (!this.canUpdatePermission) {
      this.denyOperation('You do not have permission to update records.');
      return;
    }
    const targetRow = this.tableData.find(r =>
      String(r[this.recordIdKey] ?? '').toLowerCase() === recordId.toLowerCase()
    );
    if (targetRow) {
      this.editRecord(targetRow);
    } else {
      this.modalMode     = 'edit';
      this.editRecordId  = recordId;
      this.initForm();
      this.showModal     = true;
      this.isFormLoading = true;
      this.fetchRecord(recordId).then(async record => {
        if (record) {
          const checkboxSelections = await this.loadCheckBoxListSelections(recordId);
          Object.assign(record, checkboxSelections);
          this.patchFormValues(record);
        }
        this.isFormLoading = false;
        setTimeout(() => this.cdr.detectChanges());
      }).catch(err => {
        console.error('Auto-open record for edit failed:', err);
        this.isFormLoading = false;
        setTimeout(() => this.cdr.detectChanges());
      });
    }
  }

  private async openWorkflowReview(workflowRecordId: string): Promise<void> {
    this.approvalWorkflowRecordId = workflowRecordId;
    this.approvalRequestType = '';
    this.approvalWorkflowComments = '';
    this.modalMode = 'edit';
    this.isFormLoading = true;
    this.showModal = true;
    this.initForm();

    try {
      const response: any = await firstValueFrom(this.http.get<any>(
        `${this.envService.siteUrl}/api/FormWorkflow/Record/${encodeURIComponent(workflowRecordId)}`,
        { headers: this.authService.getJwtToken() }
      ));
      const payload = response?.apiData ?? response?.ApiData;
      const responseFormCode = String(payload?.formCode ?? payload?.FormCode ?? '');
      this.approvalRequestType = String(payload?.requestType ?? payload?.RequestType ?? '');
      if (responseFormCode.toLowerCase() !== this.formCode.toLowerCase()) {
        throw new Error('This review request does not belong to the selected form.');
      }

      const recordId = payload?.formRecordId ?? payload?.FormRecordId;
      if (!recordId) {
        throw new Error('The review request did not include a form record ID.');
      }
      this.editRecordId = recordId;

      const record = this.unwrapWorkflowReviewRecord(payload?.fields ?? payload?.Fields);
      if (!record) {
        throw new Error('The submission data could not be read.');
      }
      const isDeferred = Boolean(payload?.isDeferred ?? payload?.IsDeferred);
      const checkboxSelections = isDeferred && this.approvalRequestType === 'update'
        ? {}
        : await this.loadCheckBoxListSelections(recordId);
      Object.assign(record, checkboxSelections);
      this.patchFormValues(record);
      this.form.disable({ emitEvent: false });
    } catch (error: any) {
      console.error('Unable to open submission for approval review:', error);
      this.toastr.showError(error?.error?.message ?? error?.message ?? 'Unable to load the submission for review.');
      this.showModal = false;
      this.approvalWorkflowRecordId = null;
      this.approvalRequestType = '';
      this.editRecordId = null;
      void this.router.navigate(['/dashboard/approval-workflow/review-requests']);
    } finally {
      this.isFormLoading = false;
      this.cdr.detectChanges();
    }
  }

  private unwrapWorkflowReviewRecord(fields: any): Record<string, any> | null {
    let record = fields;
    if (Array.isArray(record)) record = record[0];
    if (record && typeof record === 'object' && 'apiData' in record) {
      record = record.apiData;
      if (Array.isArray(record)) record = record[0];
    }
    if (!record || typeof record !== 'object') return null;

    const nestedJson = record.JsonData ?? record.json_data ?? record.FullJsonData ?? record.full_json_data;
    if (nestedJson) {
      try {
        const parsed = typeof nestedJson === 'string' ? JSON.parse(nestedJson) : nestedJson;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return { ...record, ...parsed };
        }
        if (Array.isArray(parsed) && parsed[0] && typeof parsed[0] === 'object') {
          return { ...record, ...parsed[0] };
        }
      } catch (error) {
        console.error('Unable to parse workflow submission JSON:', error);
        throw new Error('The submission contains data that could not be displayed.');
      }
    }

    return record as Record<string, any>;
  }

  async decideWorkflowReview(decision: 'approve' | 'reject'): Promise<void> {
    if (!this.approvalWorkflowRecordId || this.isSavingWorkflowDecision) return;
    this.isSavingWorkflowDecision = true;
    try {
      await firstValueFrom(this.http.post(
        `${this.envService.siteUrl}/api/FormWorkflow/Decide`,
        {
          workflowRecordId: this.approvalWorkflowRecordId,
          decision,
          comments: this.approvalWorkflowComments || null
        },
        { headers: this.authService.getJwtToken() }
      ));
      const requestName = this.approvalRequestType || 'submission';
      this.toastr.showSuccess(decision === 'approve'
        ? `${requestName.charAt(0).toUpperCase()}${requestName.slice(1)} approved and applied.`
        : `${requestName.charAt(0).toUpperCase()}${requestName.slice(1)} rejected. The original record was unchanged.`);
      this.showModal = false;
      this.approvalWorkflowRecordId = null;
      this.approvalRequestType = '';
      this.editRecordId = null;
      void this.router.navigate(['/dashboard/approval-workflow/review-requests']);
    } catch (error: any) {
      console.error('Unable to save workflow decision:', error);
      this.toastr.showError(error?.error?.message ?? error?.message ?? 'Unable to save the approval decision.');
    } finally {
      this.isSavingWorkflowDecision = false;
      this.cdr.detectChanges();
    }
  }

  private cancelWorkflowReview(): void {
    this.showModal = false;
    this.approvalWorkflowRecordId = null;
    this.approvalRequestType = '';
    this.approvalWorkflowComments = '';
    this.editRecordId = null;
    if (this.schema) this.initForm();
    void this.router.navigate(['/dashboard/approval-workflow/review-requests']);
  }

  //                                                               
  // Schema loading
  //                                                               
  async loadFormSchema() {
    try {
        const foundForm = this.formList.find((x: any) => x.formCode === this.formCode);
        this.formDesignCSS = foundForm || null;
        if (foundForm) {

          this.formTitle = foundForm.clientFormName || this.formCode;
          this.dataSaveTableName = foundForm.clientFormName || this.formCode;
          this.pageTitle.setTitle(this.formTitle);
          const parsedJson = JSON.parse(foundForm.formJson || '{}');
          this.schema = parsedJson;
          this.setFileUploadColumnsFromSchema(this.schema);
          this.setMultiselectFieldsFromSchema(this.schema);
          this.setSpecialColumnsFromSchema(this.schema);
          this.setNestedTextOverflowColumnsFromSchema(this.schema);
          this.initForm();
        }
    } catch (err) {
      console.error('Error loading form schema:', err);
    }
  }

  openFormInformationPopup(): void {
    if (this.formDesignCSS?.formInformation) this.showFormInformationPopup = true;
  }

  closeFormInformationPopup(): void {
    this.showFormInformationPopup = false;
  }

  openGridTour(): void {
    this.gridTourStepIndex = 0;
    this.showGridTour = true;
  }

  previousGridTourStep(): void {
    if (this.gridTourStepIndex > 0) this.gridTourStepIndex--;
  }

  nextGridTourStep(): void {
    if (this.gridTourStepIndex >= this.gridTourSteps.length - 1) {
      this.closeGridTour();
      return;
    }
    this.gridTourStepIndex++;
  }

  closeGridTour(): void {
    this.showGridTour = false;
    this.gridTourStepIndex = 0;
  }

  @HostListener('document:keydown.escape')
  closeGridTourOnEscape(): void {
    if (this.showGridTour) this.closeGridTour();
  }

  initForm() {
    if (this.schema) {
      this.form = this.buildGroup(this.schema);
    }
  }

  buildValidators(field: any): any[] {
    const v: any[] = [];
    const val = field.validations || {};
    if (field.isRequired || val.required) v.push(Validators.required);
    if (field.type === 'email' || val.email) v.push(Validators.email);
    if (val.minLength) v.push(Validators.minLength(val.minLength));
    if (val.maxLength) v.push(Validators.maxLength(val.maxLength));
    if (val.min) v.push(Validators.min(val.min));
    if (val.max) v.push(Validators.max(val.max));
    if (field.regexPattern || val.pattern) v.push(Validators.pattern(field.regexPattern || val.pattern));
    return v;
  }

  buildGroup(section: any): FormGroup {
    const group: any = {};
    section.fields?.forEach((field: any) => {
      const fieldType = this.normalizeControlType(field?.type);
      if (fieldType === 'section') {
        if (field.fields?.length) {
          group[field.name || field.id] = this.buildGroup({ fields: field.fields });
        }
        return;
      }
      if (fieldType === 'repeater' || fieldType === 'repeatable-section') {
        const key = field.name || field.id;
        if (key && field.fields?.length) {
          group[key] = this.fb.array([this.buildGroup({ fields: field.fields })]);
        }
        return;
      }
      // Pre-create individual boolean controls for multiselect so patchValue works
      // even before the template renders (avoids isFormLoading race condition).
      if (field.type === 'multiselect' && field.optionItems?.length) {
        field.optionItems.forEach((opt: any) => {
          const key = `${field.name}_${String(opt.value).replace(/\s+/g, '_')}`;
          group[key] = [false];
        });
        return;
      }
      // Pre-create _from/_to sub-controls for daterange so formControlName bindings resolve.
      if (field.type === 'daterange' && field.name) {
        group[field.name] = [field.value ?? '', this.buildValidators(field)];
        group[field.name + '_from'] = [''];
        group[field.name + '_to'] = [''];
        return;
      }
      // Pre-create currency pricing controls so edit values can be patched
      // before dynamic-field components initialize.
      if (field.type === 'currency' && field.name) {
        group[field.name] = [field.value ?? '', this.buildValidators(field)];
        [
          '_initial_price',
          '_profit_percent',
          '_selling_price',
          '_gst_percent',
          '_total',
          '_discount_percent'
        ].forEach(suffix => group[field.name + suffix] = ['']);
        return;
      }
      // Pre-create _parent sub-control for cascadeselect.
      if (field.type === 'cascadeselect' && field.name) {
        group[field.name] = [field.value ?? '', this.buildValidators(field)];
        group[field.name + '_parent'] = [''];
        return;
      }
      if (field.name) {
        group[field.name] = [field.value ?? '', this.buildValidators(field)];
      }
    });
    section.children?.forEach((child: any) => {
      group[child.id] = this.buildGroup(child);
    });
    return this.fb.group(group);
  }

  //                                                               
  // Grid data loading
  //                                                               
  // Load grid labels for display mapping
  async loadGridLabels() {
    try {
      if (!this.formCode) return;
      const gridConfig = await this.formGridSettingService.GetFormGridDataSettingsList(this.formCode);      // Create mapping: fieldName -> gridLabel
      this.gridLabelMap = {};
      this.gridPipeMap = {};
      this.gridControlTypeMap = {};
      if (Array.isArray(gridConfig)) {
        gridConfig.forEach((col: any) => {
          const fieldName = col.fieldName || col.field_name;
          const gridLabel = col.gridLabel || col.grid_label;
          const pipeFormat = String(col.pipeName ?? col.pipe_name ?? col.pipe ?? col.pipeFormat ?? col.format ?? '').trim();
          const controlType = String(col.controlType ?? col.control_type ?? '').trim().toLowerCase().replace(/\s+/g, '');
          if (fieldName && gridLabel) {
            this.gridLabelMap[fieldName.toLowerCase()] = gridLabel;
          }
          if (fieldName && pipeFormat) {
            this.gridPipeMap[String(fieldName).toLowerCase()] = pipeFormat;
          }
          if (fieldName && controlType) {
            this.gridControlTypeMap[String(fieldName).toLowerCase()] = controlType;
          }
        });
      }
      console.log('Grid labels loaded:', this.gridLabelMap);
      console.log('Grid pipe formats loaded:', this.gridPipeMap);
    } catch (err) {
      console.error('Error loading grid labels:', err);
    }
  }

  // Get display label for a column
  getColumnLabel(fieldName: string): string {

    return this.gridLabelMap[fieldName.toLowerCase()] || fieldName;
  }

  async openSettingsPopup(tab: 'form' | 'grid'): Promise<void> {
    if (tab === 'form' && !this.canOpenFormSetting) {
      this.denyOperation('You do not have permission to open Form Setting.');
      return;
    }

    if (tab === 'grid' && !this.canOpenGridSetting) {
      this.denyOperation('You do not have permission to open Grid Setting.');
      return;
    }

    this.showSettingsPopup = true;
    this.settingsActiveTab = tab;
    this.settingsEditRecordId = '';
    this.settingsEditValues = {};
    this.settingsEditKeys = [];
    this.settingsEditorControlType = '';
    this.requestUiRefresh();
    await this.loadSettingsRows();
  }

  closeSettingsPopup(): void {
    this.showSettingsPopup = false;
    this.settingsEditRecordId = '';
    this.settingsEditValues = {};
    this.settingsEditKeys = [];
    this.settingsEditorControlType = '';
    this.requestUiRefresh();
  }

  async switchSettingsTab(tab: 'form' | 'grid'): Promise<void> {
    if (this.settingsActiveTab === tab) return;
    this.settingsActiveTab = tab;
    this.settingsEditRecordId = '';
    this.settingsEditValues = {};
    this.settingsEditKeys = [];
    this.settingsEditorControlType = '';
    this.requestUiRefresh();
    await this.loadSettingsRows();
  }

  async refreshSettingsPopupData(): Promise<void> {
    await this.loadSettingsRows();
  }

  private async loadSettingsRows(): Promise<void> {
    if (!this.formCode) return;

    this.isSettingsLoading = true;
    this.requestUiRefresh();
    try {
      this.settingsRows = this.settingsActiveTab === 'form'
        ? await this.formcss.GetFormCssGridSettingViewService(this.formCode)
        : await this.formGridSettingService.GetFormGridInformationForGridSettingView(this.formCode);

      this.settingsColumns = this.settingsRows.length
        ? Object.keys(this.settingsRows[0]).filter((k) => String(k).toLowerCase() !== 'recordid')
        : [];

      if (this.settingsActiveTab === 'form') {
        if (this.settingsRows.length > 0) {
          await this.openSettingsRowEditor(this.settingsRows[0]);
        } else {
          this.settingsEditRecordId = '';
          this.settingsEditValues = {};
          this.settingsEditKeys = [];
        }
      }
    } catch (error) {
      console.error('Failed to load settings rows:', error);
      this.settingsRows = [];
      this.settingsColumns = [];
      this.settingsEditRecordId = '';
      this.settingsEditValues = {};
      this.settingsEditKeys = [];
      this.toastr.showError('Failed to load settings data.');
    } finally {
      this.isSettingsLoading = false;
      this.requestUiRefresh();
    }
  }

  async openSettingsRowEditor(row: any): Promise<void> {
    const recordId = String(row?.recordId ?? row?.record_id ?? '').trim();
    if (!recordId) {
      this.toastr.showInfo('Record ID not found for selected row.');
      return;
    }

    this.isSettingsLoading = true;
    this.requestUiRefresh();
    try {
      const headers = this.authService.getJwtToken();
      const url = this.settingsActiveTab === 'form'
        ? `${this.envService.siteUrl}/api/FormCSS/GetFormCssByRecordIdService/${recordId}`
        : `${this.envService.siteUrl}/api/FormGridSettings/GetFormGridInformationByRecordId/${recordId}`;
      const response: any = await firstValueFrom(this.http.get<any>(url, { headers }));
      const rowData = Array.isArray(response) ? (response[0] || {}) : {};
      
      this.settingsEditRecordId = recordId;
      this.settingsEditValues = { ...rowData };
      this.settingsEditKeys = Object.keys(this.settingsEditValues);

      const controlTypeFromApi = String(rowData?.controlType ?? rowData?.control_type ?? '').trim().toLowerCase().replace(/\s+/g, '');
      const dataTypeFromApi = String(rowData?.dataType ?? rowData?.data_type ?? rowData?.DataType ?? '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, '');
      const fieldName = String(rowData?.fieldName ?? rowData?.field_name ?? row?.fieldName ?? row?.field_name ?? '').trim().toLowerCase();
      const controlTypeFromMap = fieldName ? (this.gridControlTypeMap[fieldName] || '') : '';
      this.settingsEditorControlType = controlTypeFromApi || controlTypeFromMap || dataTypeFromApi;
    } catch (error) {
      console.error('Failed to load setting detail:', error);
      this.toastr.showError('Failed to load setting details.');
    } finally {
      this.isSettingsLoading = false;
      this.requestUiRefresh();
    }
  }

  cancelSettingsRowEditor(): void {
    this.settingsEditRecordId = '';
    this.settingsEditValues = {};
    this.settingsEditKeys = [];
    this.settingsEditorControlType = '';
  }

  getSettingsGridPosition(row: any): any {
    return row?.gridPosition ?? row?.grid_position ?? '';
  }

  getSettingsGridLabel(row: any): string {
    return String(row?.gridLabel ?? row?.grid_label ?? '');
  }

  private normalizeSettingsKeyForCompare(key: string): string {
    return String(key || '')
      .trim()
      .toLowerCase()
      .replace(/[\s_]+/g, '');
  }

  isSettingsBooleanField(key: string): boolean {
    return this.settingsBooleanFields.has(this.normalizeSettingsKeyForCompare(key));
  }

  isSettingsReadOnlyField(key: string): boolean {
    return this.settingsReadOnlyFields.has(this.normalizeSettingsKeyForCompare(key));
  }

  isSettingsPipeField(key: string): boolean {
    return this.settingsPipeFieldNames.has(this.normalizeSettingsKeyForCompare(key));
  }

  isSettingsHiddenEditorField(key: string): boolean {
    const normalized = this.normalizeSettingsKeyForCompare(key);
    if (normalized === 'controltype' || normalized === 'datatype') {
      return true;
    }

    if (this.settingsActiveTab === 'form') {
      return !this.formSettingsAllowedFields.has(normalized);
    }

    return false;
  }

  getSettingsFieldDisplayLabel(key: string): string {
    const raw = String(key || '').trim();
    if (!raw) return '';

    const spaced = raw
      .replace(/_/g, ' ')
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/\s+/g, ' ')
      .trim();

    return spaced
      .split(' ')
      .map((part) => part ? part[0].toUpperCase() + part.slice(1).toLowerCase() : part)
      .join(' ');
  }

  getSettingsControlTypeForEditor(): string {
    if (this.settingsEditorControlType) {
      return this.settingsEditorControlType;
    }

    const controlType = String(
      this.settingsEditValues?.['controlType'] ??
      this.settingsEditValues?.['control_type'] ?? ''
    ).trim().toLowerCase().replace(/\s+/g, '');
    if (controlType) return controlType;

    const dataType = String(
      this.settingsEditValues?.['dataType'] ??
      this.settingsEditValues?.['data_type'] ??
      this.settingsEditValues?.['DataType'] ?? ''
    ).trim().toLowerCase().replace(/\s+/g, '');
    if (dataType) return dataType;

    const fieldName = String(this.settingsEditValues?.['fieldName'] ?? this.settingsEditValues?.['field_name'] ?? '').trim().toLowerCase();
    if (!fieldName) return '';
    return this.gridControlTypeMap[fieldName] || '';
  }

  getPipePatternsForSettingsEditor(): string[] {
    const controlType = this.getSettingsControlTypeForEditor();
    const current = String(this.settingsEditValues?.['pipeName'] ?? this.settingsEditValues?.['pipe_name'] ?? this.settingsEditValues?.['pipe'] ?? '').trim();

    let options: string[];
    switch (controlType) {
      case 'date':
        options = [...this.datePipePatterns];
        break;
      case 'time':
        options = [...this.timePipePatterns];
        break;
      case 'datetime':
      case 'timestamp':
        options = [...this.dateTimePipePatterns];
        break;
      case 'boolean':
      case 'bool':
      case 'checkbox':  
        options = [...this.booleanPipePatterns];
        break;
      case 'email':
        options = [...this.emailMaskPatterns];
        break;
      case 'tel':
      case 'phone':
      case 'mobile':
        options = [...this.phoneMaskPatterns];
        break;
      case 'text':
      case 'textarea':
      case 'password':
        options = [...this.textMaskPatterns];
        break; 
      default:
        options = [];
        break;
    }

    return current && !options.includes(current) ? [current, ...options] : options;
  }

  isSettingsRowSelected(row: any): boolean {
    const recordId = String(row?.recordId ?? row?.record_id ?? '').trim();
    return !!recordId && recordId === this.settingsEditRecordId;
  }

  async saveSettingsFieldValue(key: string): Promise<void> {
    if (!this.settingsEditRecordId) return;
    if (this.isSettingsReadOnlyField(key)) return;

    this.isSettingsSaving = true;
    this.requestUiRefresh();
    try {
      const value = this.settingsEditValues[key];
      const payload = {
        TableName: this.settingsActiveTab === 'form' ? 'FormCSS' : 'FormGridTableInfo',
        Action: 'UPDATE',
        RecordId: this.settingsEditRecordId,
        JsonData: JSON.stringify({ columnName: key, UpdatedData: value })
      };

      const result = await this.commonDataUpdateService.updateApplicationFormFieldSetting(payload);
      const text = String(result?.apiData ?? 'Updated');
      if (text.toLowerCase().startsWith('success')) {
        this.toastr.showSuccess(text);
        await this.loadSettingsRows();
        if (this.settingsActiveTab === 'grid') {
          await this.loadGridLabels();
          this.loadGridData();
        }
      } else {
        this.toastr.showError(text);
      }
    } catch (error) {
      console.error('Failed to update setting field:', error);
      this.toastr.showError('Failed to update setting field.');
    } finally {
      this.isSettingsSaving = false;
      this.requestUiRefresh();
    }
  }

  loadGridData() {
    if (!this.formCode) return;
    this.isLoading = true;
    this.isProcessing = true;
    this.exportProgressMessage = 'Loading data, please wait...';
    const payload = {
      TableName: this.dataSaveTableName || this.formCode,
      Action: 'SELECT',
      RecordId: null,
      JsonData: null,
      ClientCode: null,
      FormCode: this.formCode,
      UserEmail: localStorage.getItem('userEmail') || '',
      FromDate: this.fromDate,
      ToDate: this.toDate,
      FromRowNumber: 0,
      ToRowNumber : 2000000
    };
    const headers = this.authService.getJwtToken();
    const url = `${this.envService.siteUrl}/api/FormOperations/ExecuteOperation`;
    this.http.post<any>(url, payload, { headers }).subscribe({
      next: (data: any) => {
        this.parseGridResponse(data);
        this.isLoading = false;
        this.isProcessing = false;
        this.exportProgressMessage = '';
        setTimeout(() => this.cdr.detectChanges());
      },
      error: (err) => {
        console.error('Grid load error:', err);
        this.isLoading = false;
        this.isProcessing = false;
        this.exportProgressMessage = '';
        setTimeout(() => this.cdr.detectChanges());
      },
    });
  }

  parseGridResponse(data: any) {    let rows: any[] = [];
    try {
      if (Array.isArray(data)) {
        rows = data[0].apiData || [];
      } else if (data?.apiResult?.JsonData) {
        const parsed =
          typeof data.apiResult.JsonData === 'string'
            ? JSON.parse(data.apiResult.JsonData)
            : data.apiResult.JsonData;
        rows = Array.isArray(parsed) ? parsed : parsed ? [parsed] : [];
      } else if (data?.data && Array.isArray(data.data)) {
        rows = data.data;
      }
    } catch (e) {
      console.error('Response parse error:', e);
    }

    this.multiselectSelectionCache.clear();
    this.multiselectSelectionLoadInProgress.clear();
    this.repeaterCellValueCache.clear();
    this.repeaterCellCountCache.clear();
    this.rowNestedJsonCache.clear();
    this.rowNestedJsonLoadInProgress.clear();
    this.rowNestedJsonLoadAttempted.clear();
    this.tableData = rows.map(r => ({ ...r, _selected: false }));
    this.filteredData = [...this.tableData];

    if (this.tableData.length > 0) {
      this.displayedColumns = Object.keys(this.tableData[0]).filter(k => !k.startsWith('_'));
    }

    this.currentPage = 1;
    void this.loadWorkflowStatuses(
      this.workflowStatusFilter === 'all' ? this.pagedData : this.tableData,
      true,
      this.workflowStatusFilter !== 'all'
    );
  }

  //                                                               
  // Computed helpers
  //                                                               
  get visibleColumns(): string[] {
    return this.displayedColumns.filter(
      c => !['id', 'recordid', 'updated_date', '_selected'].includes(c.toLowerCase())
    );
  }

  get pagedData(): any[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredData.slice(start, start + this.pageSize);
  }

  get hasWorkflowStatuses(): boolean {
    return this.pagedData.some(row => !!row._workflowStatus);
  }

  private async loadWorkflowStatuses(
    rows: any[] = this.pagedData,
    showWarning = true,
    applyFilterAfterLoad = false
  ): Promise<boolean> {
    const records = rows
      .map(row => ({ row, id: String(this.getRowRecordId(row) ?? '').trim() }))
      .filter(record => record.id.length > 0);
    if (!this.formCode) return false;
    if (records.length === 0) {
      if (applyFilterAfterLoad) this.applyGridFilters();
      return true;
    }

    rows.forEach(row => {
      row._workflowStatus = null;
      row._workflowStage = null;
      row._workflowAttemptCount = 0;
      row._workflowApprovedCount = 0;
      row._workflowRejectedCount = 0;
    });

    try {
      const url = `${this.envService.siteUrl}/api/FormWorkflow/FormRecords/${encodeURIComponent(this.formCode)}/Statuses`;
      for (let offset = 0; offset < records.length; offset += 1000) {
        const batch = records.slice(offset, offset + 1000);
        const batchIds = batch.map(record => record.id);
        const response: any = await firstValueFrom(this.http.post<any>(url, batchIds, {
          headers: this.authService.getJwtToken()
        }));
        const statuses = Array.isArray(response?.apiData) ? response.apiData : [];
        const byRecordId = new Map<string, any>(
          statuses.map((item: any) => [String(item.formRecordId ?? item.FormRecordId).toLowerCase(), item])
        );

        batch.forEach(({ row, id }) => {
          const status = byRecordId.get(id.toLowerCase());
          if (status) {
            row._workflowStatus = String(status.status ?? status.Status ?? '').toLowerCase();
            row._workflowStage = status.stageName ?? status.StageName ?? null;
            row._workflowAttemptCount = Number(status.attemptCount ?? status.AttemptCount ?? 0);
            row._workflowApprovedCount = Number(status.approvedCount ?? status.ApprovedCount ?? 0);
            row._workflowRejectedCount = Number(status.rejectedCount ?? status.RejectedCount ?? 0);
          }
        });
      }
      if (applyFilterAfterLoad && this.workflowStatusFilter !== 'all') {
        this.applyGridFilters();
        this.currentPage = Math.min(this.currentPage, this.totalPages);
      } else {
        this.cdr.detectChanges();
      }
      return true;
    } catch (error) {
      console.error('Unable to load form approval statuses:', error);
      if (showWarning) {
        this.toastr.showWarning('Approval statuses could not be loaded. Refresh the form to try again.');
      }
      return false;
    }
  }

  async onWorkflowStatusFilterChange(): Promise<void> {
    this.currentPage = 1;
    if (this.workflowStatusFilter === 'all') {
      this.applyGridFilters();
      void this.loadWorkflowStatuses();
      return;
    }

    this.isWorkflowStatusFilterLoading = true;
    this.cdr.detectChanges();
    const loaded = await this.loadWorkflowStatuses(this.tableData, false, true);
    if (!loaded) {
      this.workflowStatusFilter = 'all';
      this.applyGridFilters();
      this.toastr.showWarning('Approval statuses could not be loaded. Refresh the form to try again.');
    } else {
      this.applyGridFilters();
    }
    this.isWorkflowStatusFilterLoading = false;
    this.cdr.detectChanges();
  }

  private applyGridFilters(): void {
    const query = this.searchQuery.toLowerCase().trim();
    this.filteredData = this.tableData.filter(row => {
      const matchesSearch = !query
        || Object.values(row).some(value => String(value ?? '').toLowerCase().includes(query));
      const matchesWorkflowStatus = this.workflowStatusFilter === 'all'
        || (this.workflowStatusFilter === 'none'
          ? !row._workflowStatus
          : row._workflowStatus === this.workflowStatusFilter);
      return matchesSearch && matchesWorkflowStatus;
    });
  }

  async openWorkflowHistory(row: any): Promise<void> {
    const recordId = String(this.getRowRecordId(row) ?? '').trim();
    if (!recordId) {
      this.toastr.showWarning('Record ID not found; approval history is unavailable.');
      return;
    }

    this.workflowHistoryRecordId = recordId;
    this.workflowHistory = [];
    this.isWorkflowHistoryLoading = true;
    this.showWorkflowHistoryModal = true;

    try {
      const url = `${this.envService.siteUrl}/api/FormWorkflow/FormRecords/${encodeURIComponent(this.formCode)}/${encodeURIComponent(recordId)}/History`;
      const response: any = await firstValueFrom(this.http.get<any>(url, {
        headers: this.authService.getJwtToken()
      }));
      this.workflowHistory = this.groupWorkflowHistory(Array.isArray(response?.apiData) ? response.apiData : []);
    } catch (error) {
      console.error('Unable to load approval history:', error);
      this.toastr.showWarning('Approval history could not be loaded. Please try again.');
      this.showWorkflowHistoryModal = false;
    } finally {
      this.isWorkflowHistoryLoading = false;
      this.cdr.detectChanges();
    }
  }

  private groupWorkflowHistory(events: any[]): any[] {
    const attempts = new Map<string, any>();
    for (const event of events) {
      const workflowRecordId = String(event.workflowRecordId ?? event.WorkflowRecordId ?? '');
      let attempt = attempts.get(workflowRecordId);
      if (!attempt) {
        attempt = {
          workflowRecordId,
          status: event.status ?? event.Status,
          stageName: event.stageName ?? event.StageName,
          startedAt: event.startedAt ?? event.StartedAt,
          actions: []
        };
        attempts.set(workflowRecordId, attempt);
      }

      const action = event.action ?? event.Action;
      if (action) {
        attempt.actions.push({
          action,
          stageNumber: event.stageNumber ?? event.StageNumber,
          actorEmail: event.actorEmail ?? event.ActorEmail,
          comments: event.comments ?? event.Comments,
          actionAt: event.actionAt ?? event.ActionAt
        });
      }
    }

    return Array.from(attempts.values());
  }

  closeWorkflowHistory(): void {
    this.showWorkflowHistoryModal = false;
    this.workflowHistory = [];
    this.workflowHistoryRecordId = '';
  }

  get pageCurrencyTotals(): Array<{ name: string; label: string; symbol: string; total: number }> {
    return Array.from(this.currencyFieldMap.entries()).map(([fieldName, field]) => {
      const total = this.pagedData.reduce((sum, row) => {
        const key = Object.keys(row).find(candidate => candidate.toLowerCase() === fieldName);
        if (!key || row[key] === null || row[key] === undefined || row[key] === '') return sum;
        const value = Number(row[key]);
        return Number.isFinite(value) ? sum + value : sum;
      }, 0);

      return {
        name: fieldName,
        label: String(field?.label || field?.name || fieldName),
        symbol: String(field?.currencySymbol || ''),
        total
      };
    });
  }

  formatPageCurrencyTotal(total: number): string {
    return total.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredData.length / this.pageSize));
  }

  get pageNumbers(): number[] {
    const total = this.totalPages;
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    // Show pages around current
    const pages: number[] = [1];
    if (this.currentPage > 3) pages.push(-1); // ellipsis
    for (let i = Math.max(2, this.currentPage - 1); i <= Math.min(total - 1, this.currentPage + 1); i++) {
      pages.push(i);
    }
    if (this.currentPage < total - 2) pages.push(-2); // ellipsis
    pages.push(total);
    return pages;
  }

  get recordIdKey(): string {
    if (!this.tableData.length) return 'id';
    const keys = Object.keys(this.tableData[0]);
    return ['recordId', 'RecordId', 'recordid', 'record_id', 'RecordID', 'id', 'ID', 'Id'].find(k => keys.includes(k)) || keys[0];
  }

  private getRowRecordId(row: any): any {
    if (!row || typeof row !== 'object') return null;

    const keys = Object.keys(row);
    const preferred = ['RecordId', 'recordId', 'recordid', 'record_id', 'RecordID', 'Id', 'id', 'ID'];

    for (const candidate of preferred) {
      const matchedKey = keys.find(k => k.toLowerCase() === candidate.toLowerCase());
      if (!matchedKey) continue;

      const value = row[matchedKey];
      if (value !== null && value !== undefined && String(value).trim() !== '') {
        return value;
      }
    }

    const fallback = row?.[this.recordIdKey];
    return fallback !== undefined ? fallback : null;
  }

  private normalizeControlType(controlType: string): string {
    return String(controlType || '').replace(/\s+/g, '').toLowerCase();
  }

  private setFileUploadColumnsFromSchema(section: any): void {
    this.fileUploadColumns.clear();
    this.fileUploadFieldMap.clear();
    this.collectFileUploadColumns(section);
    this.refreshFileUploadCaches();
  }

  private setMultiselectFieldsFromSchema(section: any): void {
    this.multiselectFieldMap.clear();
    this.collectMultiselectFields(section);
  }

  private collectFileUploadColumns(section: any): void {
    if (!section) return;

    section.fields?.forEach((field: any) => {
      const normalizedType = this.normalizeControlType(field?.type);
      if (field?.name && this.fileUploadControlTypes.has(normalizedType)) {
        const key = String(field.name).toLowerCase();
        this.fileUploadColumns.add(key);
        this.fileUploadFieldMap.set(key, { type: normalizedType, label: field.label || field.name });
      }

      if ((field?.type === 'section' || field?.type === 'repeater' || field?.type === 'repeatable-section') && field?.fields?.length) {
        this.collectFileUploadColumns({ fields: field.fields });
      }
    });

    section.children?.forEach((child: any) => this.collectFileUploadColumns(child));
  }

  private collectMultiselectFields(section: any): void {
    if (!section) return;

    section.fields?.forEach((field: any) => {
      const normalizedType = this.normalizeControlType(field?.type);
      if (field?.name && this.multiselectControlTypes.has(normalizedType)) {
        this.multiselectFieldMap.set(String(field.name).toLowerCase(), field);
      }

      if ((field?.type === 'section' || field?.type === 'repeater' || field?.type === 'repeatable-section') && field?.fields?.length) {
        this.collectMultiselectFields({ fields: field.fields });
      }
    });

    section.children?.forEach((child: any) => this.collectMultiselectFields(child));
  }

  //     Special columns: tags / colorpicker / statusbadge / matrix             
  private setSpecialColumnsFromSchema(section: any): void {
    this.tagsFieldMap.clear();
    this.colorColumns.clear();
    this.statusFieldMap.clear();
    this.matrixFieldMap.clear();
    this.optionLabelFieldMap.clear();
    this.selectFieldMap.clear();
    this.currencyFieldMap.clear();
    this.signatureColumns.clear();
    this.gpsColumns.clear();
    this.timeColumns.clear();
    this.collectSpecialColumns(section);
    this.refreshMatrixCaches();
    this.refreshSignatureCaches();
  }

  private collectSpecialColumns(section: any): void {
    if (!section) return;
    section.fields?.forEach((field: any) => {
      const t = this.normalizeControlType(field?.type);
      const key = String(field?.name || '').toLowerCase();
      if (!key) return;
      if (t === 'tags') this.tagsFieldMap.set(key, field);
      if (t === 'colorpicker') this.colorColumns.add(key);
      if (t === 'statusbadge') this.statusFieldMap.set(key, field);
      if (t === 'matrix') this.matrixFieldMap.set(key, field);
      if (t === 'buttongroup' || t === 'cardselect') this.optionLabelFieldMap.set(key, field);
      if (t === 'select') this.selectFieldMap.set(key, field);
      if (t === 'currency') this.currencyFieldMap.set(key, field);
      if (t === 'signature') this.signatureColumns.add(key);
      if (t === 'gps') this.gpsColumns.add(key);
      if (t === 'time') this.timeColumns.add(key);
      if ((field?.type === 'section' || field?.type === 'repeater' || field?.type === 'repeatable-section') && field?.fields?.length) {
        this.collectSpecialColumns({ fields: field.fields });
      }
    });
    section.children?.forEach((child: any) => this.collectSpecialColumns(child));
  }

  private setNestedTextOverflowColumnsFromSchema(section: any): void {
    this.nestedTextOverflowColumns.clear();
    this.collectNestedTextOverflowColumns(section, false);
    this.nestedRepeaterTypedColumns.clear();
    this.nestedRepeaterColumns.clear();
    this.collectNestedRepeaterTypedColumns(section, false);
  }

  private collectNestedRepeaterTypedColumns(section: any, insideRepeater: boolean): void {
    if (!section) return;

    section.fields?.forEach((field: any) => {
      const type = this.normalizeControlType(field?.type);
      const key = String(field?.name || '').toLowerCase();

      if ((type === 'repeater' || type === 'repeatable-section') && field?.fields?.length) {
        this.collectNestedRepeaterTypedColumns({ fields: field.fields }, true);
        return;
      }

      if (type === 'section' && field?.fields?.length) {
        this.collectNestedRepeaterTypedColumns({ fields: field.fields }, insideRepeater);
        return;
      }

      if (insideRepeater && key) {
        this.nestedRepeaterColumns.add(key);
        if (['integer', 'number', 'date', 'currency', 'range', 'slider'].includes(type)) {
          this.nestedRepeaterTypedColumns.add(key);
        }
      }
    });

    section.children?.forEach((child: any) => {
      this.collectNestedRepeaterTypedColumns(child, insideRepeater);
    });
  }

  private collectNestedTextOverflowColumns(section: any, isNestedContext: boolean): void {
    if (!section) return;

    section.fields?.forEach((field: any) => {
      const t = this.normalizeControlType(field?.type);
      const key = String(field?.name || '').toLowerCase();
      const isContainer = t === 'section' || t === 'repeater' || t === 'repeatable-section';

      if (isContainer && field?.fields?.length) {
        this.collectNestedTextOverflowColumns({ fields: field.fields }, true);
        return;
      }

      if (isNestedContext && key && this.isNestedTextLikeControlType(t)) {
        this.nestedTextOverflowColumns.add(key);
      }
    });

    // Child nodes are grouped containers, so treat them as nested context.
    section.children?.forEach((child: any) => this.collectNestedTextOverflowColumns(child, true));
  }

  private isNestedTextLikeControlType(type: string): boolean {
    const nonTextLikeTypes = new Set([
      'number',
      'currency',
      'range',
      'slider',
      'date',
      'datetime',
      'time',
      'checkbox',
      'toggle',
      'file',
      'photowithcomment',
      'documentwithexpiration',
      'documentwithexpirationandremarknote',
      'webcamphoto',
      'imageannotation',
      'multiselect',
      'checkboxlist',
      'matrix',
      'signature',
      'gps'
    ]);

    return !nonTextLikeTypes.has(type);
  }

  isTagsColumn(columnName: string): boolean {
    return this.tagsFieldMap.has(String(columnName || '').toLowerCase());
  }

  isColorColumn(columnName: string): boolean {
    return this.colorColumns.has(String(columnName || '').toLowerCase());
  }

  isStatusColumn(columnName: string): boolean {
    return this.statusFieldMap.has(String(columnName || '').toLowerCase());
  }

  isMatrixColumn(columnName: string): boolean {
    return this.matrixFieldMap.has(String(columnName || '').toLowerCase());
  }

  /** Maps lowercase column name to schema type (e.g. 'photowithcomment') - kept for other callers outside record-view */
  // Note: record-view bindings use the cached getters defined near the top of the class.

  isOptionLabelColumn(columnName: string): boolean {
    return this.optionLabelFieldMap.has(String(columnName || '').toLowerCase());
  }

  isCurrencyColumn(columnName: string): boolean {
    return this.currencyFieldMap.has(String(columnName || '').toLowerCase());
  }

  isSignatureColumn(columnName: string): boolean {
    return this.signatureColumns.has(String(columnName || '').toLowerCase());
  }

  isTimeColumn(columnName: string): boolean {
    return this.timeColumns.has(String(columnName || '').toLowerCase());
  }

  isGpsColumn(columnName: string): boolean {
    return this.gpsColumns.has(String(columnName || '').toLowerCase());
  }

  isRepeaterColumn(columnName: string): boolean {
    return this.nestedRepeaterColumns.has(String(columnName || '').toLowerCase());
  }

  private isRepeaterPopupColumn(columnName: string): boolean {
    return this.isFileUploadColumn(columnName)
      || this.isMultiselectColumn(columnName)
      || this.isTagsColumn(columnName)
      || this.isColorColumn(columnName)
      || this.isStatusColumn(columnName)
      || this.isMatrixColumn(columnName)
      || this.isOptionLabelColumn(columnName)
      || this.isSignatureColumn(columnName)
      || this.isGpsColumn(columnName);
  }

  openGpsPopup(value: string, columnName: string, recordId: any): void {
    const parts = (value || '').split(',').map(s => s.trim());
    const lat = parseFloat(parts[0]);
    const lng = parseFloat(parts[1]);
    if (isNaN(lat) || isNaN(lng)) {
      this.toastr.showError('Invalid GPS coordinates.');
      return;
    }
    const delta = 0.005;
    const osmUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${lng - delta}%2C${lat - delta}%2C${lng + delta}%2C${lat + delta}&layer=mapnik&marker=${lat}%2C${lng}`;
    this.gpsPopupCoords = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
    this.gpsPopupColumnLabel = this.getColumnLabel(columnName);
    this.gpsPopupRecordId = recordId;
    this.gpsPopupSafeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(osmUrl);
    this.showGpsPopup = true;
  }

  closeGpsPopup(): void {
    this.showGpsPopup = false;
    this.gpsPopupSafeUrl = null;
    this.gpsPopupCoords = '';
    this.gpsPopupColumnLabel = '';
    this.gpsPopupRecordId = null;
  }

  openGpsInMaps(): void {
    if (!this.gpsPopupCoords) return;
    const [lat, lng] = this.gpsPopupCoords.split(',').map(s => s.trim());
    window.open(`https://www.google.com/maps?q=${lat},${lng}`, '_blank');
  }

  async openSignaturePopup(value: string, columnName: string, recordId: any, row?: any): Promise<void> {
    const requestId = ++this.signaturePopupRequestId;
    this.signatureRepeaterEntries = [];
    this.signatureRepeaterSelectedIndex = 0;
    this.signaturePopupData = value || '';
    this.signaturePopupColumnLabel = this.getColumnLabel(columnName);
    this.signaturePopupRecordId = recordId;

    if (row && this.isRepeaterColumn(columnName)) {
      try {
        let nested = this.getNestedJsonDataFromRow(row);
        if (!nested) nested = await this.loadRowNestedJsonData(row);
        if (requestId !== this.signaturePopupRequestId) return;
        if (nested) {
          this.collectSignatureRepeaterEntries(this.schema, nested, columnName, [], this.signatureRepeaterEntries);
        }
        if (this.signatureRepeaterEntries.length) {
          this.signaturePopupData = this.signatureRepeaterEntries[0].value;
        }
      } catch (error) {
        if (requestId !== this.signaturePopupRequestId) return;
        console.error('Error loading repeater signatures:', error);
        this.toastr.showError('Failed to load repeater signatures.');
        return;
      }
    }

    this.showSignaturePopup = true;
  }

  private collectSignatureRepeaterEntries(section: any, source: any, columnName: string,
    rows: number[], entries: Array<{ label: string; value: string }>): void {
    if (!section || !source || typeof source !== 'object') return;
    section.fields?.forEach((field: any) => {
      const key = field?.name || field?.id;
      if (!key) return;
      const type = this.normalizeControlType(field.type);
      const value = this.getValueForColumnFromNode(source, key);
      if (type === 'repeater' || type === 'repeatable-section') {
        if (Array.isArray(value)) {
          value.forEach((row, index) => this.collectSignatureRepeaterEntries(
            { fields: field.fields }, row, columnName, [...rows, index + 1], entries));
        }
        return;
      }
      if (type === 'section') {
        this.collectSignatureRepeaterEntries({ fields: field.fields },
          value && typeof value === 'object' ? value : source, columnName, rows, entries);
        return;
      }
      if (rows.length && String(key).toLowerCase() === columnName.toLowerCase()
        && typeof value === 'string' && value.trim()) {
        entries.push({
          label: rows.map((index, depth) => `Level ${depth + 1}: Row ${index}`).join(' / '),
          value
        });
      }
    });
    section.children?.forEach((child: any) => {
      const value = this.getValueForColumnFromNode(source, child.id || child.name);
      this.collectSignatureRepeaterEntries(child, value && typeof value === 'object' ? value : source,
        columnName, rows, entries);
    });
  }

  selectSignatureRepeaterRow(index: number): void {
    if (!Number.isInteger(index) || index < 0 || index >= this.signatureRepeaterEntries.length) return;
    this.signatureRepeaterSelectedIndex = index;
    this.signaturePopupData = this.signatureRepeaterEntries[index].value;
  }

  closeSignaturePopup(): void {
    this.signaturePopupRequestId++;
    this.showSignaturePopup = false;
    this.signaturePopupData = '';
    this.signaturePopupColumnLabel = '';
    this.signaturePopupRecordId = null;
    this.signatureRepeaterEntries = [];
    this.signatureRepeaterSelectedIndex = 0;
  }

  getOptionDisplayText(columnName: string, value: any): string {
    if (value === null || value === undefined || String(value).trim() === '') return '-';
    const field = this.optionLabelFieldMap.get(String(columnName || '').toLowerCase());
    if (!field?.optionItems?.length) return String(value);
    const mapOne = (single: string): string => {
      const match = field.optionItems.find((opt: any) => String(opt.value) === single);
      return match?.text || single;
    };
    const text = String(value).trim();
    if (text.includes(',')) {
      const parts = text.split(',').map((p) => p.trim()).filter(Boolean);
      if (parts.length > 1) {
        return parts.map(mapOne).join(', ');
      }
    }
    return mapOne(text);
  }

  getGridTagList(row: any, columnName: string): string[] {
    const val = row?.[columnName];
    if (!val) return [];
    return String(val).split(',').map((t: string) => t.trim()).filter(Boolean);
  }

  getGridStatusBadgeStyle(value: string): string {
    const key = (value || '').toLowerCase();
    const map: Record<string, string> = {
      'pending':  'background:#fef3c7;color:#92400e;border:1px solid #fbbf24;',
      'approved': 'background:#d1fae5;color:#065f46;border:1px solid #34d399;',
      'rejected': 'background:#fee2e2;color:#991b1b;border:1px solid #f87171;',
      'active':   'background:#dbeafe;color:#1e40af;border:1px solid #60a5fa;',
      'inactive': 'background:#f3f4f6;color:#374151;border:1px solid #9ca3af;',
    };
    return (map[key] ?? 'background:#dbeafe;color:#1e40af;border:1px solid #60a5fa;') +
           'display:inline-flex;align-items:center;padding:2px 10px;border-radius:9999px;font-size:12px;font-weight:600;white-space:nowrap;';
  }

  //     Tags popup                                                              
  openTagsPopup(row: any, columnName: string, event?: MouseEvent): void {
    event?.stopPropagation();
    const recordId = this.getRowRecordId(row);
    if (!recordId) { this.toastr.showInfo('Record ID not found.'); return; }
    this.tagsPopupRecordId = recordId;
    this.tagsPopupColumn = columnName;
    this.tagsPopupColumnLabel = this.getColumnLabel(columnName);
    this.tagsPopupRowRef = row;
    this.tagsPopupTags = [...this.getGridTagList(row, columnName)];
    this.tagsPopupNewInput = '';
    this.tagsPopupEditingIndex = null;
    this.tagsPopupEditingValue = '';
    this.showTagsPopup = true;
    this.cdr.detectChanges();
  }

  closeTagsPopup(): void {
    this.showTagsPopup = false;
    this.tagsPopupRecordId = null;
    this.tagsPopupColumn = '';
    this.tagsPopupColumnLabel = '';
    this.tagsPopupTags = [];
    this.tagsPopupNewInput = '';
    this.tagsPopupEditingIndex = null;
    this.tagsPopupEditingValue = '';
    this.tagsPopupRowRef = null;
  }

  addTagToPopup(): void {
    const tag = (this.tagsPopupNewInput || '').trim();
    if (!tag || this.tagsPopupTags.includes(tag)) return;
    this.tagsPopupTags.push(tag);
    this.tagsPopupNewInput = '';
  }

  onTagsPopupInputKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      this.addTagToPopup();
    }
  }

  removeTagFromPopup(index: number): void {
    this.tagsPopupTags.splice(index, 1);
    if (this.tagsPopupEditingIndex === index) {
      this.tagsPopupEditingIndex = null;
      this.tagsPopupEditingValue = '';
    }
  }

  startEditTag(index: number): void {
    this.tagsPopupEditingIndex = index;
    this.tagsPopupEditingValue = this.tagsPopupTags[index];
  }

  saveEditTag(): void {
    const val = (this.tagsPopupEditingValue || '').trim();
    if (val && this.tagsPopupEditingIndex !== null) {
      this.tagsPopupTags[this.tagsPopupEditingIndex] = val;
    }
    this.tagsPopupEditingIndex = null;
    this.tagsPopupEditingValue = '';
  }

  cancelEditTag(): void {
    this.tagsPopupEditingIndex = null;
    this.tagsPopupEditingValue = '';
  }

  async saveTagsPopup(): Promise<void> {
    if (!this.canUpdatePermission) {
      this.denyOperation('You do not have permission to update records.');
      return;
    }
    if (!this.tagsPopupRecordId || !this.tagsPopupColumn) return;
    this.isTagsPopupSaving = true;
    const joined = this.tagsPopupTags.join(',');
    const payload = {
      TableName: this.dataSaveTableName || this.formCode,
      Action: 'UPDATE',
      RecordId: String(this.tagsPopupRecordId),
      JsonData: JSON.stringify([{ key: this.tagsPopupColumn, value: joined }]),
      ClientCode: null,
      FormCode: this.formCode,
      UserEmail: localStorage.getItem('userEmail') || ''
    };
    const headers = this.authService.getJwtToken();
    const url = `${this.envService.siteUrl}/api/FormOperations/ExecuteOperation`;
    try {
      const data = await firstValueFrom(this.http.post<any>(url, payload, { headers }));
      const result = data?.[0]?.apiData?.Result || '';
      if (result.includes('Success')) {
        if (this.tagsPopupRowRef) this.tagsPopupRowRef[this.tagsPopupColumn] = joined;
        this.toastr.showSuccess('Tags saved.');
      } else {
        this.toastr.showError('Failed to save tags.');
        this.isTagsPopupSaving = false;
        return;
      }
    } catch {
      this.toastr.showError('Failed to save tags.');
      this.isTagsPopupSaving = false;
      return;
    }
    this.isTagsPopupSaving = false;
    this.closeTagsPopup();
    this.cdr.detectChanges();
  }

  //     Matrix popup                                                             
  async openMatrixPopup(row: any, columnName: string, event?: MouseEvent): Promise<void> {
    event?.stopPropagation();
    const recordId = this.getRowRecordId(row);
    if (!recordId) { this.toastr.showInfo('Record ID not found.'); return; }
    const requestId = ++this.matrixPopupRequestId;
    const field = this.matrixFieldMap.get(String(columnName).toLowerCase());
    this.matrixRepeaterEntries = [];
    this.matrixRepeaterOriginalJson = '';
    if (this.isRepeaterColumn(columnName)) {
      try {
        const record = await this.fetchRecord(recordId);
        if (requestId !== this.matrixPopupRequestId) return;
        const nested = this.parseNestedJsonValue(this.getNestedRawFromObject(record));
        if (!nested || Array.isArray(nested)) {
          this.toastr.showError('Repeater data is unavailable for this record.');
          return;
        }
        this.matrixRepeaterOriginalJson = JSON.stringify(nested);
        this.collectRepeaterMatrixEntries(nested, columnName, [], [], this.matrixRepeaterEntries);
        if (!this.matrixRepeaterEntries.length) {
          this.toastr.showError('No saved repeater matrix rows were found.');
          return;
        }
      } catch (error) {
        if (requestId !== this.matrixPopupRequestId) return;
        console.error('Error loading repeater matrix:', error);
        this.toastr.showError('Failed to load repeater matrix data.');
        return;
      }
    }

    this.matrixPopupRecordId = recordId;
    this.matrixPopupColumn = columnName;
    this.matrixPopupColumnLabel = this.getColumnLabel(columnName);
    this.matrixPopupRowRef = row;
    this.matrixPopupField = field;
    this.matrixRepeaterSelectedIndex = 0;
    const value = this.matrixRepeaterEntries.length ? this.matrixRepeaterEntries[0].value : row?.[columnName];
    if (!this.loadMatrixPopupValue(value, this.matrixRepeaterEntries.length > 0)) return;
    this.showMatrixPopup = true;
    this.cdr.detectChanges();
  }

  private collectRepeaterMatrixEntries(node: any, columnName: string, path: (string | number)[], rows: number[],
    entries: Array<{ label: string; path: (string | number)[]; value: string }>): void {
    if (Array.isArray(node)) {
      node.forEach((value, index) => this.collectRepeaterMatrixEntries(value, columnName, [...path, index], [...rows, index + 1], entries));
    } else if (node && typeof node === 'object') {
      Object.entries(node).forEach(([key, value]) => {
        const childPath = [...path, key];
        if (rows.length && key.toLowerCase() === columnName.toLowerCase()) {
          entries.push({ label: `Matrix Table ${rows.join(' / ')}`, path: childPath,
            value: typeof value === 'string' ? value : value == null ? '' : JSON.stringify(value) });
        } else {
          this.collectRepeaterMatrixEntries(value, columnName, childPath, rows, entries);
        }
      });
    }
  }

  private loadMatrixPopupValue(value: any, strict: boolean): boolean {
    const field = this.matrixPopupField;
    const rows = field?.matrixRows || 3;
    const cols = field?.matrixCols || 3;
    let data: string[][];
    let savedColHeaders: string[] | null = null;
    try {
      const stored = typeof value === 'string' ? JSON.parse(value || 'null') : value;
      if (stored && !Array.isArray(stored) && Array.isArray(stored.data)) {
        data = stored.data;
        savedColHeaders = Array.isArray(stored.colHeaders) ? stored.colHeaders : null;
      } else {
        data = Array.isArray(stored) ? stored : Array.from({ length: rows }, () => Array(cols).fill(''));
      }
      if (!data.every(Array.isArray) || (strict && stored !== null && stored !== undefined
        && !Array.isArray(stored) && (typeof stored !== 'object' || !Array.isArray(stored.data)))) {
        throw new Error('Invalid matrix data.');
      }
    } catch {
      if (strict) {
        this.toastr.showError('The saved repeater matrix data is invalid.');
        return false;
      }
      data = Array.from({ length: rows }, () => Array(cols).fill(''));
    }
    // Pad to declared dimensions
    while (data.length < rows) data.push(Array(cols).fill(''));
    data.forEach(r => { while (r.length < cols) r.push(''); });

    this.matrixPopupData = data.map(r => [...r]);
    const actualCols = this.matrixPopupData[0]?.length || cols;
    const actualRows = this.matrixPopupData.length || rows;
    this.matrixPopupColHeaders = Array.from({ length: actualCols }, (_, i) => savedColHeaders?.[i] ?? field?.matrixColHeaders?.[i] ?? `Col ${i + 1}`);
    this.matrixPopupRowHeaders = Array.from({ length: actualRows }, (_, i) => field?.matrixRowHeaders?.[i] ?? `Row ${i + 1}`);
    this.matrixPopupSelectedRows.clear();
    this.matrixPopupSelectedCols.clear();
    return true;
  }

  selectMatrixRepeaterRow(index: number): void {
    if (!Number.isInteger(index) || index < 0 || index >= this.matrixRepeaterEntries.length || index === this.matrixRepeaterSelectedIndex) return;
    const previousValue = JSON.stringify({ colHeaders: this.matrixPopupColHeaders, data: this.matrixPopupData });
    if (!this.loadMatrixPopupValue(this.matrixRepeaterEntries[index].value, true)) return;
    this.matrixRepeaterEntries[this.matrixRepeaterSelectedIndex].value = previousValue;
    this.matrixRepeaterSelectedIndex = index;
  }

  closeMatrixPopup(): void {
    if (this.isMatrixPopupSaving) return;
    this.matrixPopupRequestId++;
    this.showMatrixPopup = false;
    this.matrixPopupRecordId = null;
    this.matrixPopupColumn = '';
    this.matrixPopupColumnLabel = '';
    this.matrixPopupData = [];
    this.matrixPopupColHeaders = [];
    this.matrixPopupRowHeaders = [];
    this.matrixPopupSelectedRows.clear();
    this.matrixPopupSelectedCols.clear();
    this.matrixPopupField = null;
    this.matrixPopupRowRef = null;
    this.matrixRepeaterEntries = [];
    this.matrixRepeaterOriginalJson = '';
  }

  hasMatrixPopupSelection(): boolean {
    return this.matrixPopupSelectedRows.size > 0 || this.matrixPopupSelectedCols.size > 0;
  }

  isMatrixPopupRowSelected(index: number): boolean {
    return this.matrixPopupSelectedRows.has(index);
  }

  isMatrixPopupColSelected(index: number): boolean {
    return this.matrixPopupSelectedCols.has(index);
  }

  toggleMatrixPopupRowSelection(index: number, checked: boolean): void {
    if (checked) this.matrixPopupSelectedRows.add(index);
    else this.matrixPopupSelectedRows.delete(index);
  }

  toggleMatrixPopupColSelection(index: number, checked: boolean): void {
    if (checked) this.matrixPopupSelectedCols.add(index);
    else this.matrixPopupSelectedCols.delete(index);
  }

  deleteSelectedMatrixPopupItems(): void {
    const rowsCount = this.matrixPopupData.length;
    const colsCount = this.matrixPopupData[0]?.length || 0;

    if (!this.hasMatrixPopupSelection()) {
      this.toastr.showInfo('Select row(s) or column(s) to delete.');
      return;
    }

    if (rowsCount > 0 && this.matrixPopupSelectedRows.size >= rowsCount) {
      this.toastr.showInfo('At least one row is required.');
      return;
    }

    if (colsCount > 0 && this.matrixPopupSelectedCols.size >= colsCount) {
      this.toastr.showInfo('At least one column is required.');
      return;
    }

    const selectedRows = Array.from(this.matrixPopupSelectedRows).sort((a, b) => b - a);
    selectedRows.forEach(r => {
      this.matrixPopupData.splice(r, 1);
      this.matrixPopupRowHeaders.splice(r, 1);
    });

    const selectedCols = Array.from(this.matrixPopupSelectedCols).sort((a, b) => b - a);
    selectedCols.forEach(c => {
      this.matrixPopupData.forEach(row => row.splice(c, 1));
      this.matrixPopupColHeaders.splice(c, 1);
    });

    this.matrixPopupSelectedRows.clear();
    this.matrixPopupSelectedCols.clear();
  }

  onMatrixPopupCellChange(value: string, r: number, c: number): void {
    this.matrixPopupData[r][c] = value;
  }

  onMatrixPopupKeydown(event: KeyboardEvent, r: number, c: number): void {
    if (event.key !== 'Tab') return;
    event.preventDefault();
    const cols = this.matrixPopupData[0]?.length || 0;
    const rows = this.matrixPopupData.length;
    let nr = r; let nc = c + (event.shiftKey ? -1 : 1);
    if (nc >= cols) { nc = 0; nr++; }
    if (nc < 0) { nc = cols - 1; nr--; }
    if (nr < 0 || nr >= rows) return;
    const el = document.getElementById(`mpc_${nr}_${nc}`) as HTMLInputElement;
    el?.focus();
  }

  async saveMatrixPopup(): Promise<void> {
    if (!this.canUpdatePermission) {
      this.denyOperation('You do not have permission to update records.');
      return;
    }
    if (!this.matrixPopupRecordId || !this.matrixPopupColumn) return;
    this.isMatrixPopupSaving = true;
    const json = JSON.stringify({ colHeaders: this.matrixPopupColHeaders, data: this.matrixPopupData });
    let fullJsonData: string | undefined;
    let flatValue: string | null = json;
    if (this.matrixRepeaterEntries.length) {
      this.matrixRepeaterEntries[this.matrixRepeaterSelectedIndex].value = json;
      const nested = JSON.parse(this.matrixRepeaterOriginalJson);
      for (const entry of this.matrixRepeaterEntries) {
        let target = nested;
        for (const key of entry.path.slice(0, -1)) target = target[key];
        target[entry.path[entry.path.length - 1]] = entry.value;
      }
      fullJsonData = JSON.stringify(nested);
      flatValue = this.getTypedNestedValue(this.matrixPopupField, this.matrixRepeaterEntries.map(entry => entry.value));
    }
    const payload = {
      TableName: this.dataSaveTableName || this.formCode,
      Action: 'UPDATE',
      RecordId: String(this.matrixPopupRecordId),
      JsonData: JSON.stringify([{ key: this.matrixPopupColumn, value: flatValue }]),
      FullJsonData: fullJsonData,
      ExpectedFullJsonData: fullJsonData ? this.matrixRepeaterOriginalJson : undefined,
      ClientCode: null,
      FormCode: this.formCode,
      UserEmail: localStorage.getItem('userEmail') || ''
    };
    const headers = this.authService.getJwtToken();
    const url = `${this.envService.siteUrl}/api/FormOperations/ExecuteOperation`;
    try {
      const data = await firstValueFrom(this.http.post<any>(url, payload, { headers }));
      const result = data?.[0]?.apiData?.Result || '';
      if (result.includes('Success')) {
        const approvalPending = data?.[0]?.apiData?.ApprovalPending === true;
        if (!approvalPending && this.matrixPopupRowRef) this.matrixPopupRowRef[this.matrixPopupColumn] = flatValue;
        if (!approvalPending && fullJsonData) {
          const cacheKey = String(this.matrixPopupRecordId);
          const nested = JSON.parse(fullJsonData);
          this.rowNestedJsonCache.set(cacheKey, nested);
          this.repeaterCellValueCache.delete(cacheKey);
          this.repeaterCellCountCache.delete(cacheKey);
          if (this.matrixPopupRowRef) {
            for (const key of Object.keys(this.matrixPopupRowRef)) {
              if (['fulljsondata', 'jsondata'].includes(this.normalizeJsonLikeKey(key))) {
                this.matrixPopupRowRef[key] = nested;
              }
            }
            this.matrixPopupRowRef.json_data = nested;
          }
        }
        if (approvalPending) this.toastr.showInfo('Matrix update submitted for approval.');
        else this.toastr.showSuccess('Matrix saved.');
      } else {
        this.toastr.showError('Failed to save matrix.');
        this.isMatrixPopupSaving = false;
        return;
      }
    } catch (error) {
      console.error('Error saving matrix:', error);
      this.toastr.showError('Failed to save matrix. The record may have changed; reload it and try again.');
      this.isMatrixPopupSaving = false;
      return;
    }
    this.isMatrixPopupSaving = false;
    this.closeMatrixPopup();
    this.cdr.detectChanges();
  }

  //     Option-select popup (buttongroup / cardselect)                         
  openOptionSelectPopup(row: any, columnName: string, event?: MouseEvent): void {
    event?.stopPropagation();
    const recordId = this.getRowRecordId(row);
    if (!recordId) { this.toastr.showInfo('Record ID not found.'); return; }
    const field = this.optionLabelFieldMap.get(String(columnName).toLowerCase());
    this.optionSelectPopupRecordId = recordId;
    this.optionSelectPopupColumn = columnName;
    this.optionSelectPopupColumnLabel = this.getColumnLabel(columnName);
    this.optionSelectPopupOptions = (field?.optionItems || []).map((o: any) => ({ text: o.text, value: o.value, icon: o.icon }));
    this.optionSelectPopupValue = String(row?.[columnName] ?? '');
    this.optionSelectPopupRowRef = row;
    this.showOptionSelectPopup = true;
    this.cdr.detectChanges();
  }

  closeOptionSelectPopup(): void {
    this.showOptionSelectPopup = false;
    this.optionSelectPopupRecordId = null;
    this.optionSelectPopupColumn = '';
    this.optionSelectPopupColumnLabel = '';
    this.optionSelectPopupOptions = [];
    this.optionSelectPopupValue = '';
    this.optionSelectPopupRowRef = null;
  }

  async saveOptionSelectPopup(): Promise<void> {
    if (!this.canUpdatePermission) {
      this.denyOperation('You do not have permission to update records.');
      return;
    }
    if (!this.optionSelectPopupRecordId || !this.optionSelectPopupColumn) return;
    this.isOptionSelectPopupSaving = true;
    const payload = {
      TableName: this.dataSaveTableName || this.formCode,
      Action: 'UPDATE',
      RecordId: String(this.optionSelectPopupRecordId),
      JsonData: JSON.stringify([{ key: this.optionSelectPopupColumn, value: this.optionSelectPopupValue }]),
      ClientCode: null,
      FormCode: this.formCode,
      UserEmail: localStorage.getItem('userEmail') || ''
    };
    const headers = this.authService.getJwtToken();
    const url = `${this.envService.siteUrl}/api/FormOperations/ExecuteOperation`;
    try {
      const data = await firstValueFrom(this.http.post<any>(url, payload, { headers }));
      const result = data?.[0]?.apiData?.Result || '';
      if (result.includes('Success')) {
        if (this.optionSelectPopupRowRef) this.optionSelectPopupRowRef[this.optionSelectPopupColumn] = this.optionSelectPopupValue;
        this.toastr.showSuccess('Saved.');
      } else {
        this.toastr.showError('Failed to save.');
        this.isOptionSelectPopupSaving = false;
        return;
      }
    } catch {
      this.toastr.showError('Failed to save.');
      this.isOptionSelectPopupSaving = false;
      return;
    }
    this.isOptionSelectPopupSaving = false;
    this.closeOptionSelectPopup();
    this.cdr.detectChanges();
  }

  addMatrixPopupRow(): void {
    const cols = this.matrixPopupData[0]?.length || 1;
    this.matrixPopupData.push(Array(cols).fill(''));
    this.matrixPopupRowHeaders.push(`Row ${this.matrixPopupData.length}`);
    this.matrixPopupSelectedRows.clear();
    this.matrixPopupSelectedCols.clear();
  }

  removeMatrixPopupRow(): void {
    if (this.matrixPopupData.length <= 1) {
      this.toastr.showInfo('At least one row is required.');
      return;
    }
    this.matrixPopupData.pop();
    this.matrixPopupRowHeaders.pop();
    this.matrixPopupSelectedRows.clear();
    this.matrixPopupSelectedCols.clear();
  }

  addMatrixPopupColumn(): void {
    const newIndex = (this.matrixPopupData[0]?.length || 0) + 1;
    this.matrixPopupData.forEach(row => row.push(''));
    this.matrixPopupColHeaders.push(`Col ${newIndex}`);
    this.matrixPopupSelectedRows.clear();
    this.matrixPopupSelectedCols.clear();
  }

  removeMatrixPopupColumn(): void {
    const cols = this.matrixPopupData[0]?.length || 0;
    if (cols <= 1) {
      this.toastr.showInfo('At least one column is required.');
      return;
    }
    this.matrixPopupData.forEach(row => row.pop());
    this.matrixPopupColHeaders.pop();
    this.matrixPopupSelectedRows.clear();
    this.matrixPopupSelectedCols.clear();
  }

  trackByIndex(index: number): number {
    return index;
  }

  isFileUploadColumn(columnName: string): boolean {
    return this.fileUploadColumns.has(String(columnName || '').toLowerCase());
  }

  isMultiselectColumn(columnName: string): boolean {
    return this.multiselectFieldMap.has(String(columnName || '').toLowerCase());
  }

  getMultiselectDisplayValue(row: any, columnName: string): string {
    const value = row?.[columnName];
    if (value === null || value === undefined) return '-';
    const text = String(value).trim();
    return text || '-';
  }

  async openMultiselectPopup(row: any, columnName: string, event?: MouseEvent): Promise<void> {
    event?.stopPropagation();

    const field = this.multiselectFieldMap.get(String(columnName || '').toLowerCase());
    if (!field) return;

    const recordId = this.getRowRecordId(row);
    if (!recordId) {
      this.toastr.showInfo('Record ID not found for this row.');
      return;
    }

    this.showMultiselectPopup = true;
    this.isMultiselectPopupLoading = true;
    this.multiselectPopupRecordId = recordId;
    this.multiselectPopupColumn = columnName;
    this.multiselectPopupColumnLabel = this.getColumnLabel(columnName);
    this.multiselectPopupRowRef = row;
    this.multiselectPopupOptions = [];

    await this.ensureMultiselectSelectionsLoaded(recordId);
    const selectedValues = this.getSelectedValuesForRowAndColumn(row, columnName);

    this.multiselectPopupOptions = (field.optionItems || []).map((opt: any) => {
      const value = this.getOptionValue(opt);
      return {
        value,
        label: this.getOptionLabel(opt),
        selected: selectedValues.includes(value),
      };
    });

    this.isMultiselectPopupLoading = false;
    this.cdr.markForCheck();
  }

  closeMultiselectPopup(): void {
    this.showMultiselectPopup = false;
    this.isMultiselectPopupLoading = false;
    this.isMultiselectPopupSaving = false;
    this.multiselectPopupRecordId = null;
    this.multiselectPopupColumn = '';
    this.multiselectPopupColumnLabel = '';
    this.multiselectPopupRowRef = null;
    this.multiselectPopupOptions = [];
  }

  async saveMultiselectPopupSelections(): Promise<void> {
    if (!this.multiselectPopupRecordId || !this.multiselectPopupColumn) return;

    this.isMultiselectPopupSaving = true;
    const selectedValues = this.multiselectPopupOptions
      .filter(opt => opt.selected)
      .map(opt => opt.value);

    const isSaved = await this.saveSingleCheckBoxList(
      String(this.multiselectPopupRecordId),
      this.multiselectPopupColumn,
      selectedValues
    );

    this.isMultiselectPopupSaving = false;

    if (!isSaved) {
      this.toastr.showError('Failed to save selected options.');
      return;
    }

    const cacheKey = String(this.multiselectPopupRecordId);
    const existing = this.multiselectSelectionCache.get(cacheKey) || {};
    existing[this.multiselectPopupColumn] = [...selectedValues];
    existing[this.multiselectPopupColumn.toLowerCase()] = [...selectedValues];
    this.multiselectSelectionCache.set(cacheKey, existing);

    if (this.multiselectPopupRowRef) {
      this.multiselectPopupRowRef[this.multiselectPopupColumn] = selectedValues.join(',');
    }

    this.toastr.showSuccess('Options updated successfully.');
    this.closeMultiselectPopup();
    this.loadGridData();
    this.cdr.markForCheck();
  }

  private async ensureMultiselectSelectionsLoaded(recordId: any): Promise<void> {
    const cacheKey = String(recordId || '');
    if (!cacheKey || this.multiselectSelectionCache.has(cacheKey) || this.multiselectSelectionLoadInProgress.has(cacheKey)) {
      return;
    }

    this.multiselectSelectionLoadInProgress.add(cacheKey);
    try {
      const selections = await this.loadCheckBoxListSelections(cacheKey);
      this.multiselectSelectionCache.set(cacheKey, selections || {});
    } catch {
      this.multiselectSelectionCache.set(cacheKey, {});
    } finally {
      this.multiselectSelectionLoadInProgress.delete(cacheKey);
    }
  }

  private getSelectedValuesForRowAndColumn(row: any, columnName: string): string[] {
    const recordId = String(row?.[this.recordIdKey] ?? '');
    if (recordId) {
      const cached = this.multiselectSelectionCache.get(recordId);
      const fromCache = cached?.[columnName] ?? cached?.[columnName.toLowerCase()];
      if (Array.isArray(fromCache)) {
        return fromCache.map(v => String(v).trim()).filter(Boolean);
      }
    }

    return this.parseSelectedValues(row?.[columnName]);
  }

  private parseSelectedValues(value: any): string[] {
    if (Array.isArray(value)) {
      return value.map(v => String(v).trim()).filter(Boolean);
    }

    if (typeof value === 'string') {
      return value.split(',').map(v => v.trim()).filter(Boolean);
    }

    if (value === null || value === undefined) {
      return [];
    }

    const text = String(value).trim();
    return text ? [text] : [];
  }

  private getOptionValue(option: any): string {
    const raw = option?.value ?? option?.id ?? option?.key ?? option?.text ?? option?.label ?? '';
    return String(raw).trim();
  }

  private getOptionLabel(option: any): string {
    const raw = option?.text ?? option?.label ?? option?.displayText ?? option?.name ?? option?.value ?? '';
    return String(raw).trim();
  }

  hasFileReference(value: any): boolean {
    if (value === null || value === undefined) return false;
    const text = String(value).trim();
    return text.length > 0 && text.toLowerCase() !== 'null' && text.toLowerCase() !== 'undefined';
  }

  hasRepeaterFileReference(row: any, columnName: string): boolean {
    return this.hasFileReference(this.resolveRepeaterGridValue(row, columnName));
  }

  private isEmptyGridValue(value: any): boolean {
    if (value === null || value === undefined) return true;
    const text = String(value).trim();
    return text.length === 0 || text.toLowerCase() === 'null' || text.toLowerCase() === 'undefined';
  }

  private getRowCacheKey(row: any): string {
    const rid = this.getRowRecordId(row);
    return rid === null || rid === undefined ? '' : String(rid);
  }

  private getNestedJsonDataFromRow(row: any): any | null {
    if (!row || typeof row !== 'object') return null;

    const inlineNested = this.parseNestedJsonValue(this.getNestedRawFromObject(row));
    if (inlineNested) return inlineNested;

    const rowKey = this.getRowCacheKey(row);
    if (rowKey && this.rowNestedJsonCache.has(rowKey)) {
      return this.rowNestedJsonCache.get(rowKey) || null;
    }

    if (rowKey && !this.rowNestedJsonLoadAttempted.has(rowKey)) {
      void this.loadRowNestedJsonData(row);
    }

    return null;
  }

  private normalizeJsonLikeKey(key: string): string {
    return String(key || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
  }

  private isFlatKeyValueArray(parsed: any): boolean {
    return Array.isArray(parsed)
      && parsed.length > 0
      && parsed.every((item: any) =>
        item && typeof item === 'object' && !Array.isArray(item)
        && Object.prototype.hasOwnProperty.call(item, 'key')
        && Object.prototype.hasOwnProperty.call(item, 'value')
      );
  }

  private hasNestedObjectContent(parsed: any): boolean {
    if (!parsed || typeof parsed !== 'object') return false;
    if (Array.isArray(parsed)) return parsed.length > 0 && !this.isFlatKeyValueArray(parsed);
    return Object.keys(parsed).length > 0;
  }

  private getNestedRawFromObject(obj: any): any {
    if (!obj || typeof obj !== 'object') return null;

    // Prefer FullJsonData first: JsonData holds flat scalarized [{key, value}] pairs on save,
    // while FullJsonData holds the complete nested repeater row arrays.
    const preferred = [
      'FullJsonData',
      'full_json_data',
      'fullJsonData',
      'fulljsondata',
      'JsonData',
      'json_data',
      'jsonData',
      'jsondata'
    ];

    const candidateKeys: string[] = [];
    for (const key of preferred) {
      if (Object.prototype.hasOwnProperty.call(obj, key) && !candidateKeys.includes(key)) {
        candidateKeys.push(key);
      }
    }

    const normalizedTargets = new Set(['fulljsondata', 'jsondata']);
    Object.keys(obj).forEach((k) => {
      if (normalizedTargets.has(this.normalizeJsonLikeKey(k)) && !candidateKeys.includes(k)) {
        candidateKeys.push(k);
      }
    });

    for (const key of candidateKeys) {
      const candidate = obj[key];
      const parsed = this.parseNestedJsonValue(candidate);
      if (this.hasNestedObjectContent(parsed)) {
        return parsed;
      }
    }

    // Fallback: if repeater arrays are already spread directly on the row object
    const hasInlineArray = Object.values(obj).some((val: any) =>
      Array.isArray(val) && val.some((item: any) => item && typeof item === 'object')
    );
    return hasInlineArray ? obj : null;
  }

  private parseNestedJsonValue(nestedRaw: any): any | null {
    if (!nestedRaw) return null;

    try {
      const parsed = typeof nestedRaw === 'string' ? JSON.parse(nestedRaw) : nestedRaw;
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }

  private async loadRowNestedJsonData(row: any): Promise<any | null> {
    const rowKey = this.getRowCacheKey(row);
    if (!rowKey) return null;

    if (this.rowNestedJsonCache.has(rowKey)) {
      return this.rowNestedJsonCache.get(rowKey) || null;
    }

    const inFlight = this.rowNestedJsonLoadInProgress.get(rowKey);
    if (inFlight) {
      return inFlight;
    }

    this.rowNestedJsonLoadAttempted.add(rowKey);

    const request = (async (): Promise<any | null> => {
      try {
        const fullRecord = await this.fetchRecord(rowKey);
        const nested = this.parseNestedJsonValue(this.getNestedRawFromObject(fullRecord));
        if (nested) {
          this.rowNestedJsonCache.set(rowKey, nested);
        }

        // Clear BOTH value and count caches so "+Show More" recomputes with loaded repeater rows
        this.repeaterCellValueCache.delete(rowKey);
        this.repeaterCellCountCache.delete(rowKey);
        this.cdr.detectChanges();
        return nested;
      } catch {
        return null;
      } finally {
        this.rowNestedJsonLoadInProgress.delete(rowKey);
      }
    })();

    this.rowNestedJsonLoadInProgress.set(rowKey, request);
    return request;
  }

  private collectRepeaterFieldValues(node: any, columnName: string, out: Set<string>): void {
    if (node === null || node === undefined) return;

    if (Array.isArray(node)) {
      node.forEach((item) => this.collectRepeaterFieldValues(item, columnName, out));
      return;
    }

    if (typeof node !== 'object') return;

    const value = this.getValueForColumnFromNode(node, columnName);
    if (value !== undefined) {
      if (!this.isEmptyGridValue(value) && (typeof value !== 'object' || value instanceof Date)) {
        out.add(String(value).trim());
      }
    }

    Object.values(node).forEach((child: any) => this.collectRepeaterFieldValues(child, columnName, out));
  }

  private collectRepeaterFieldValuesOrdered(node: any, columnName: string, out: string[]): void {
    if (node === null || node === undefined) return;

    if (typeof node === 'string') {
      const trimmed = node.trim();
      if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
        const parsed = this.parseNestedJsonValue(trimmed);
        if (parsed) {
          this.collectRepeaterFieldValuesOrdered(parsed, columnName, out);
        }
      }
      return;
    }

    if (Array.isArray(node)) {
      node.forEach((item) => this.collectRepeaterFieldValuesOrdered(item, columnName, out));
      return;
    }

    if (typeof node !== 'object') return;

    const value = this.getValueForColumnFromNode(node, columnName);
    if (value !== undefined) {
      if (!this.isEmptyGridValue(value) && (typeof value !== 'object' || value instanceof Date)) {
        out.push(String(value).trim());
      }
    }

    Object.values(node).forEach((child: any) => this.collectRepeaterFieldValuesOrdered(child, columnName, out));
  }

  private getValueForColumnFromNode(node: any, columnName: string): any {
    if (!node || typeof node !== 'object') return undefined;

    if (Object.prototype.hasOwnProperty.call(node, columnName)) {
      return node[columnName];
    }

    const target = String(columnName || '').trim().toLowerCase();
    if (!target) return undefined;

    const matchedKey = Object.keys(node).find((k) => String(k || '').trim().toLowerCase() === target);
    return matchedKey ? node[matchedKey] : undefined;
  }

  private resolveRepeaterGridValue(row: any, columnName: string): string {
    const key = this.getRowCacheKey(row);
    const colKey = String(columnName || '').toLowerCase();

    if (key) {
      const rowCache = this.repeaterCellValueCache.get(key);
      const cached = rowCache?.get(colKey);
      if (cached !== undefined) return cached;
    }

    let resolved = '';
    let count = 0;
    const nested = this.getNestedJsonDataFromRow(row);
    if (nested) {
      if (this.nestedRepeaterColumns.has(colKey) || this.nestedRepeaterTypedColumns.has(colKey)) {
        const values: string[] = [];
        this.collectRepeaterFieldValuesOrdered(nested, columnName, values);
        count = values.length;
        if (values.length > 0) {
          resolved = values.length > 3 ? values.slice(0, 3).join(', ') : values.join(', ');
        }
      } else {
        const values = new Set<string>();
        this.collectRepeaterFieldValues(nested, columnName, values);
        const all = Array.from(values).filter(Boolean);
        count = all.length;
        if (all.length > 0) {
          resolved = all.slice(0, 3).join(', ');
        }
      }
    }

    if (key) {
      const rowCache = this.repeaterCellValueCache.get(key) ?? new Map<string, string>();
      const countCache = this.repeaterCellCountCache.get(key) ?? new Map<string, number>();
      rowCache.set(colKey, resolved);
      countCache.set(colKey, count);
      this.repeaterCellValueCache.set(key, rowCache);
      this.repeaterCellCountCache.set(key, countCache);
    }

    return resolved;
  }

  private getRepeaterFallbackCount(row: any, columnName: string): number {
    const key = this.getRowCacheKey(row);
    const colKey = String(columnName || '').toLowerCase();
    if (!key) return 0;

    const rowCache = this.repeaterCellCountCache.get(key);
    if (rowCache?.has(colKey)) {
      return rowCache.get(colKey) ?? 0;
    }

    // Populate caches when this path is reached first.
    this.resolveRepeaterGridValue(row, columnName);
    return this.repeaterCellCountCache.get(key)?.get(colKey) ?? 0;
  }

  private getCommaSeparatedValues(value: any): string[] {
    if (value === null || value === undefined) return [];
    const text = String(value).trim();
    if (!text) return [];
    return text
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0);
  }

  private getRawColumnListCount(row: any, columnName: string): number {
    return this.getCommaSeparatedValues(row?.[columnName]).length;
  }

  private getRawColumnPreview(row: any, columnName: string): string {
    const items = this.getCommaSeparatedValues(row?.[columnName]);
    if (!items.length) return '';
    return items.slice(0, 3).join(', ');
  }

  hasRepeaterGridFallback(row: any, columnName: string): boolean {
    if (!this.isRepeaterColumn(columnName) && !this.isEmptyGridValue(row?.[columnName])) {
      return false;
    }
    return !this.isEmptyGridValue(this.resolveRepeaterGridValue(row, columnName));
  }

  private isCurrencyDerivedColumn(columnName: string): boolean {
    const lower = String(columnName || '').toLowerCase();
    const suffixes = [
      '_initial_price',
      '_profit_percent',
      '_selling_price',
      '_gst_percent',
      '_total',
      '_discount_percent'
    ];
    return suffixes.some(suffix => lower.endsWith(suffix));
  }

  shouldShowRepeaterViewLink(row: any, columnName: string): boolean {
    const colKey = String(columnName || '').toLowerCase();
    const isEligible = this.nestedRepeaterColumns.has(colKey) || this.nestedTextOverflowColumns.has(colKey);
    if (!isEligible) return false;

    if (this.isRepeaterPopupColumn(columnName) || this.isCurrencyDerivedColumn(columnName)) return false;

    const rawCount = this.getRawColumnListCount(row, columnName);
    if (rawCount > 3) return true;

    if (!this.hasRepeaterGridFallback(row, columnName)) return false;
    return this.getRepeaterFallbackCount(row, columnName) > 3;
  }

  private formatCurrencyCellValue(value: any, columnName: string): string {
    const field = this.currencyFieldMap.get(String(columnName || '').toLowerCase());
    const symbol = field?.currencySymbol || '';
    const rawValue = value ?? '';

    if (this.isEmptyGridValue(rawValue)) return '-';

    const numberValue = Number(rawValue);
    if (!Number.isFinite(numberValue)) return String(rawValue);

    return `${symbol} ${numberValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  private getConfiguredGridPipe(columnName: string): string {
    return this.gridPipeMap[String(columnName || '').toLowerCase()] || '';
  }

  private formatTimeWithPattern(value: any, format: string): string | null {
    const normalizedFormat = String(format || '').trim();
    if (!normalizedFormat) return null;

    const parseToDate = (input: any): Date | null => {
      if (input instanceof Date && !Number.isNaN(input.getTime())) {
        return input;
      }

      const raw = String(input ?? '').trim();
      if (!raw) return null;

      // First try native parsing for full datetime / locale formats.
      const direct = new Date(raw);
      if (!Number.isNaN(direct.getTime())) return direct;

      // Then try time-only forms by anchoring to a fixed date.
      const normalized = raw.replace(',', '.');
      const candidates = [
        `1970-01-01T${normalized}`,
        `1970-01-01 ${normalized}`,
        `1970-01-01T${normalized.toUpperCase()}`,
        `1970-01-01 ${normalized.toUpperCase()}`
      ];

      for (const candidate of candidates) {
        const parsed = new Date(candidate);
        if (!Number.isNaN(parsed.getTime())) return parsed;
      }

      return null;
    };

    const parsed = parseToDate(value);
    if (!parsed) return null;

    let angularFormat = normalizedFormat;
    if (angularFormat === 'hh:mm A') angularFormat = 'hh:mm a';
    if (angularFormat === 'hh:mm:ss A') angularFormat = 'hh:mm:ss a';

    const formatted = this.datePipe.transform(parsed, angularFormat);
    if (!formatted) return null;

    if (angularFormat.includes('a')) {
      return formatted.replace(/\bam\b/gi, 'AM').replace(/\bpm\b/gi, 'PM');
    }

    return formatted;
  }

  private maskWithConfiguredPipe(value: string, format: string): string | null {
    const safeValue = String(value ?? '');
    const safeFormat = String(format ?? '').trim();
    if (!safeFormat) return null;

    if (safeFormat === '*') return '*'.repeat(safeValue.length);
    if (safeFormat === '#') return '#'.repeat(safeValue.length);

    const parts = safeFormat.split('-').map((p) => p.trim());

    if (safeFormat.includes('@')) {
      const [user = '', domain = ''] = safeValue.split('@');
      if (!domain) return safeValue;
      const start = Number(parts[0]);
      const end = Number(parts[2]);
      if (!Number.isFinite(start) || !Number.isFinite(end)) return safeValue;
      const left = user.substring(0, Math.max(0, start));
      const right = end > 0 ? user.substring(Math.max(0, user.length - end)) : '';
      return `${left}***${right}@${domain}`;
    }

    if (safeFormat.includes('*')) {
      const start = Number(parts[0]);
      const end = Number(parts[2]);
      if (!Number.isFinite(start) || !Number.isFinite(end)) return safeValue;
      const left = safeValue.substring(0, Math.max(0, start));
      const right = end > 0 ? safeValue.substring(Math.max(0, safeValue.length - end)) : '';
      return `${left}***${right}`;
    }

    return null;
  }

  private formatValueUsingGridPipe(value: any, columnName: string): string {
    const pipeFormat = this.getConfiguredGridPipe(columnName);
    if (!pipeFormat) return String(value);

    const rawText = String(value ?? '');
    const trimmed = rawText.trim();
    if (!trimmed) return rawText;

    if (pipeFormat === 'Yes / No') {
      const normalized = trimmed.toLowerCase();
      if (['true', '1', 'yes', 'on'].includes(normalized)) return 'Yes';
      if (['false', '0', 'no', 'off'].includes(normalized)) return 'No';
    }

    if (trimmed.includes(',') && !pipeFormat.includes('@') && pipeFormat !== '*' && pipeFormat !== '#') {
      const parts = trimmed.split(',').map((p) => p.trim()).filter((p) => !!p);
      if (parts.length > 1) {
        return parts.map((part) => this.formatValueUsingGridPipe(part, columnName)).join(', ');
      }
    }

    const isLikelyDateFormat = /y/i.test(pipeFormat);
    const isLikelyTimeFormat = /h|H/.test(pipeFormat) && /m/.test(pipeFormat);

    if (isLikelyDateFormat) {
      const date = new Date(value);
      if (!Number.isNaN(date.getTime())) {
        const formatted = this.datePipe.transform(date, pipeFormat);
        if (formatted) return formatted;
      }
    }

    if (isLikelyTimeFormat) {
      const timeFormatted = this.formatTimeWithPattern(value, pipeFormat);
      if (timeFormatted) return timeFormatted;
    }

    const masked = this.maskWithConfiguredPipe(trimmed, pipeFormat);
    if (masked !== null) return masked;

    return rawText;
  }

  private formatRepeaterCurrencyList(repeaterValue: string, columnName: string): string {
    return repeaterValue
      .split(',')
      .map((value) => this.formatCurrencyCellValue(value.trim(), columnName))
      .join(', ');
  }

  private formatSelectGridValue(value: any, columnName: string): string {
    const field = this.selectFieldMap.get(String(columnName || '').toLowerCase());
    if (!field?.optionItems?.length) return String(value ?? '');

    const raw = String(value ?? '');
    const values = raw.includes(',') ? raw.split(',').map(item => item.trim()) : [raw.trim()];
    return values.map(item => {
      const match = field.optionItems.find((option: any) =>
        String(option?.value ?? '').trim() === item);
      return match?.text ?? item;
    }).join(', ');
  }

  getGridDefaultCellDisplayValue(row: any, columnName: string): string {
    const raw = row?.[columnName];
    const colKey = String(columnName || '').toLowerCase();

    // Always prefer full nested repeater values over the scalarized flat DB column
    // so multi-row repeaters never collapse to a single value (date, datetime, time,
    // number, integer, currency, checkbox, toggle, text, select, etc.).
    if (this.nestedRepeaterColumns.has(colKey) || this.nestedRepeaterTypedColumns.has(colKey)) {
      const repeaterValue = this.resolveRepeaterGridValue(row, columnName);
      if (!this.isEmptyGridValue(repeaterValue)) {
        if (this.isCurrencyColumn(columnName)) {
          return this.formatRepeaterCurrencyList(repeaterValue, columnName);
        }

        if (this.selectFieldMap.has(colKey)) {
          const selectedText = this.formatSelectGridValue(repeaterValue, columnName);
          if (!this.isEmptyGridValue(selectedText)) {
            return this.formatValueUsingGridPipe(selectedText, columnName);
          }
        }
        return this.formatValueUsingGridPipe(repeaterValue, columnName);
      }
    }

    if (this.isCurrencyColumn(columnName)) {
      const formatted = this.formatCurrencyCellValue(raw, columnName);
      if (formatted !== '-') return formatted;
    }

    if (!this.isEmptyGridValue(raw)) {
      if (this.selectFieldMap.has(colKey)) {
        const selectedText = this.formatSelectGridValue(raw, columnName);
        if (!this.isEmptyGridValue(selectedText)) {
          return this.formatValueUsingGridPipe(selectedText, columnName);
        }
      }
      if (this.nestedTextOverflowColumns.has(colKey)) {
        const rawPreview = this.getRawColumnPreview(row, columnName);
        const previewValue = rawPreview || String(raw);
        return this.formatValueUsingGridPipe(previewValue, columnName);
      }
      return this.formatValueUsingGridPipe(raw, columnName);
    }

    const repeaterValue = this.resolveRepeaterGridValue(row, columnName);
    if (this.selectFieldMap.has(colKey)) {
      const selectedText = this.formatSelectGridValue(repeaterValue, columnName);
      if (!this.isEmptyGridValue(selectedText)) {
        return this.formatValueUsingGridPipe(selectedText, columnName);
      }
    }
    if (this.isCurrencyColumn(columnName)) {
      return this.isEmptyGridValue(repeaterValue)
        ? '-'
        : this.formatRepeaterCurrencyList(repeaterValue, columnName);
    }
    return this.isEmptyGridValue(repeaterValue) ? '-' : this.formatValueUsingGridPipe(repeaterValue, columnName);
  }

  getGridCellTooltip(row: any, columnName: string): string {
    if (this.isFileUploadColumn(columnName)) return 'Show uploaded documents';
    if (this.isMultiselectColumn(columnName)) return 'Select / unselect options';
    if (this.isTagsColumn(columnName)) return 'Edit tags';
    if (this.isMatrixColumn(columnName)) return 'View / edit matrix';

    const rawValue = row?.[columnName];
    if (this.isBase64TooltipValue(rawValue)) return '';
    return this.isEmptyGridValue(rawValue)
      ? this.getGridCellValueTooltip(row, columnName)
      : String(rawValue);
  }

  getGridCellValueTooltip(row: any, columnName: string): string {
    const value = this.getGridDefaultCellDisplayValue(row, columnName);
    return this.isBase64TooltipValue(value) ? '' : value;
  }

  private isBase64TooltipValue(value: any): boolean {
    if (typeof value !== 'string') return false;

    const text = value.trim();
    if (/^data:[^,]*;base64,/i.test(text)) return true;

    const compact = text.replace(/\s/g, '');
    return compact.length >= 128
      && compact.length % 4 !== 1
      && /^[A-Za-z0-9+/]*={0,2}$/.test(compact);
  }

  async openRepeaterDataFromGrid(row: any, columnName: string, event?: MouseEvent): Promise<void> {
    event?.stopPropagation();

    let nested = this.getNestedJsonDataFromRow(row);
    if (!nested) {
      nested = await this.loadRowNestedJsonData(row);
    }

    const orderedValues: string[] = [];
    if (nested) {
      this.collectRepeaterFieldValuesOrdered(nested, columnName, orderedValues);
    }

    if (!orderedValues.length) {
      orderedValues.push(...this.getCommaSeparatedValues(row?.[columnName]));
    }

    const displayValues = this.isCurrencyColumn(columnName)
      ? orderedValues.map((value) => this.formatCurrencyCellValue(value, columnName))
      : orderedValues;

    this.repeaterPreviewColumn = columnName;
    this.repeaterPreviewColumnLabel = this.getColumnLabel(columnName);
    this.repeaterPreviewRecordId = this.getRowRecordId(row);
    this.repeaterPreviewValues = displayValues;
    this.showRepeaterPreviewPopup = true;
    this.cdr.detectChanges();
  }

  closeRepeaterPreviewPopup(): void {
    this.showRepeaterPreviewPopup = false;
    this.repeaterPreviewColumn = '';
    this.repeaterPreviewColumnLabel = '';
    this.repeaterPreviewRecordId = null;
    this.repeaterPreviewValues = [];
  }

  showUploadedDocuments(row: any, columnName: string, event?: MouseEvent): void {
    event?.stopPropagation();

    const recordId = this.getRowRecordId(row);
    if (!recordId) {
      this.toastr.showInfo('Record ID not found for this row.');
      return;
    }

    this.selectedDocumentColumn = columnName;
    this.selectedDocumentColumnLabel = this.getColumnLabel(columnName);
    this.selectedDocumentRecordId = recordId;
    this.selectedDocumentRecordGuid = String(row?.[columnName] ?? '').trim();
    this.selectedDocumentRow = row;
    this.uploadedDocumentList = [];
    this.showDocumentsPopup = true;
    void this.loadUploadedDocumentList();
  }

  private collectDocumentRepeaterLevels(section: any, source: any, columnName: string, rows: number[],
    levels: Map<string, Set<string>>): void {
    if (!section || !source || typeof source !== 'object') return;
    section.fields?.forEach((field: any) => {
      const key = field?.name || field?.id;
      if (!key) return;
      const type = this.normalizeControlType(field.type);
      const value = this.getValueForColumnFromNode(source, key);
      if (type === 'repeater' || type === 'repeatable-section') {
        if (Array.isArray(value)) {
          value.forEach((row, index) => this.collectDocumentRepeaterLevels(
            { fields: field.fields }, row, columnName, [...rows, index + 1], levels));
        }
        return;
      }
      if (type === 'section') {
        this.collectDocumentRepeaterLevels({ fields: field.fields },
          value && typeof value === 'object' ? value : source, columnName, rows, levels);
        return;
      }
      const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (rows.length && String(key).toLowerCase() === columnName.toLowerCase()
        && typeof value === 'string' && uuidPattern.test(value.trim())) {
        const id = value.trim().toLowerCase();
        const labels = levels.get(id) || new Set<string>();
        labels.add(rows.map((index, depth) => `Level ${depth + 1}: Row ${index}`).join(' / '));
        levels.set(id, labels);
      }
    });
    section.children?.forEach((child: any) => {
      const value = this.getValueForColumnFromNode(source, child.id || child.name);
      this.collectDocumentRepeaterLevels(child, value && typeof value === 'object' ? value : source, columnName, rows, levels);
    });
  }

  private async loadUploadedDocumentList(showEmptyMessage = true): Promise<void> {
    if (!this.selectedDocumentRecordId || !this.selectedDocumentColumn) {
      this.uploadedDocumentList = [];
      return;
    }

    const requestId = ++this.documentListRequestId;
    const recordId = String(this.selectedDocumentRecordId);
    const columnName = this.selectedDocumentColumn;
    const row = this.selectedDocumentRow;
    this.isDocumentsLoading = true;

    try {
      const recordIds = new Set<string>([recordId.toLowerCase()]);
      const levelsByRecordId = new Map<string, Set<string>>();
      if (this.isRepeaterColumn(columnName)) {
        let nested = this.parseNestedJsonValue(this.getNestedRawFromObject(row))
          || this.rowNestedJsonCache.get(recordId);
        if (!nested) {
          const fullRecord = await this.fetchRecord(recordId);
          nested = this.parseNestedJsonValue(this.getNestedRawFromObject(fullRecord));
        }
        if (requestId !== this.documentListRequestId) return;
        const values: string[] = [];
        if (nested) this.collectRepeaterFieldValuesOrdered(nested, columnName, values);
        if (nested) this.collectDocumentRepeaterLevels(this.schema, nested, columnName, [], levelsByRecordId);
        const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        values.filter(value => uuidPattern.test(value)).forEach(value => recordIds.add(value.toLowerCase()));
      }

      const headers = this.authService.getJwtToken();
      const formName = this.dataSaveTableName || this.formCode;
      const requestedIds = Array.from(recordIds);
      const responses = await Promise.all(requestedIds.map(id => {
        const url = `${this.envService.siteUrl}/api/FileUpload/GetUploadedFileListUsingRecordIdAndColumnName/${encodeURIComponent(this.formCode)}/${encodeURIComponent(formName)}/${encodeURIComponent(id)}/${encodeURIComponent(columnName)}`;
        return firstValueFrom(this.http.get<any>(url, { headers }));
      }));
      if (requestId !== this.documentListRequestId) return;

      const seen = new Map<string, any>();
      const documentLevels = new WeakMap<object, Set<string>>();
      const documents: any[] = [];
      responses.forEach((data, index) => {
        const sourceId = requestedIds[index];
        const sourceLevels = sourceId === recordId.toLowerCase() ? undefined : levelsByRecordId.get(sourceId);
        const items = Array.isArray(data?.apiData) ? data.apiData : [];
        items.forEach((doc: any) => {
          const id = String(this.getDocumentValue(doc, 'recordId', 'RecordId') ?? '').toLowerCase();
          let displayed = id ? seen.get(id) : undefined;
          if (!displayed) {
            displayed = doc;
            documents.push(displayed);
            if (id) seen.set(id, displayed);
          }
          if (displayed && typeof displayed === 'object' && sourceLevels) {
            const labels = documentLevels.get(displayed) || new Set<string>();
            sourceLevels.forEach(label => labels.add(label));
            documentLevels.set(displayed, labels);
          }
        });
      });
      this.uploadedDocumentList = documents;
      this.documentRepeaterLevels = documentLevels;
      if (showEmptyMessage && !this.uploadedDocumentList.length) {
        this.toastr.showInfo('No uploaded documents found for this field.');
      }
    } catch (err) {
      if (requestId !== this.documentListRequestId) return;
      console.error('Error loading uploaded documents:', err);
      this.uploadedDocumentList = [];
      this.toastr.showError('Failed to load uploaded documents.');
    } finally {
      if (requestId === this.documentListRequestId) {
        this.isDocumentsLoading = false;
        this.cdr.detectChanges();
      }
    }
  }

  triggerDocumentUpload(input: HTMLInputElement, event?: MouseEvent): void {
    event?.stopPropagation();
    if (this.isDocumentsUploading) return;
    input.click();
  }

  onDocumentDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOverDocuments = true;
  }

  onDocumentDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOverDocuments = false;
  }

  onDocumentDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOverDocuments = false;

    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      this.processDocumentFiles(files);
    }
  }

  private processDocumentFiles(files: FileList): void {
    if (this.isDocumentsUploading) {
      this.toastr.showInfo('Upload already in progress...');
      return;
    }

    if (!this.selectedDocumentRecordId || !this.selectedDocumentColumn) {
      this.toastr.showError('Record details are missing for upload.');
      return;
    }

    const fileArray = Array.from(files);
    const NEW_RECORD_GUID = '00000000-0000-0000-0000-000000000001';
    const recordGuid = this.selectedDocumentRecordGuid && this.selectedDocumentRecordGuid !== 'New'
      ? this.selectedDocumentRecordGuid
      : NEW_RECORD_GUID;

    this.uploadDocumentFiles(fileArray, recordGuid);
  }

  private async uploadDocumentFiles(files: File[], recordGuid: string): Promise<void> {
    this.isDocumentsUploading = true;
    const headers = this.authService.getJwtToken();
    const uploadUrl = `${this.envService.siteUrl}/api/FileUpload/UploadFile`;
    const userEmail = localStorage.getItem('userEmail') || '';

    let successCount = 0;
    try {
      for (const file of files) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('FormCode', this.formCode || '');
        formData.append('UserEmail', userEmail);
        formData.append('RecordId', String(this.selectedDocumentRecordId));
        formData.append('FileUploadColumnName', this.selectedDocumentColumn || '');
        formData.append('RecordGuid', recordGuid);

        try {
          const response: any = await firstValueFrom(this.http.post<any>(uploadUrl, formData, { headers }));
          if (response?.uploadStatus === 'Success') {
            successCount++;
            if (!this.selectedDocumentRecordGuid && response?.uniqueRecordId) {
              this.selectedDocumentRecordGuid = String(response.uniqueRecordId);
            }
          }
        } catch (fileErr) {
          console.error(`Error uploading ${file.name}:`, fileErr);
        }
      }

      if (successCount > 0) {
        this.toastr.showSuccess(`${successCount} file(s) uploaded successfully.`);
        this.loadUploadedDocumentList();
      } else {
        this.toastr.showError('File upload failed.');
      }
    } catch (err) {
      console.error('Error uploading documents:', err);
      this.toastr.showError('Failed to upload document(s).');
    } finally {
      this.isDocumentsUploading = false;
    }
  }

  async onDocumentUploadSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = input.files;
    if (!files || files.length === 0) return;

    const fileArray = Array.from(files);
    const NEW_RECORD_GUID = '00000000-0000-0000-0000-000000000001';
    const recordGuid = this.selectedDocumentRecordGuid && this.selectedDocumentRecordGuid !== 'New'
      ? this.selectedDocumentRecordGuid
      : NEW_RECORD_GUID;

    this.uploadDocumentFiles(fileArray, recordGuid);
    input.value = '';
  }

  closeDocumentsPopup(): void {
    this.documentListRequestId++;
    this.showDocumentsPopup = false;
    this.isDocumentsLoading = false;
    this.isDocumentsUploading = false;
    this.selectedDocumentColumn = '';
    this.selectedDocumentRecordId = null;
    this.selectedDocumentRecordGuid = '';
    this.selectedDocumentRow = null;
    this.uploadedDocumentList = [];
    this.documentRepeaterLevels = new WeakMap<object, Set<string>>();
    this.closeDocumentPreview();
  }

  getDocumentValue(doc: any, camelKey: string, pascalKey: string): any {
    return doc?.[camelKey] ?? doc?.[pascalKey];
  }

  getDocumentRepeaterLevel(doc: any): string {
    if (!doc || typeof doc !== 'object') return 'Not available';
    const labels = this.documentRepeaterLevels.get(doc);
    return labels?.size ? Array.from(labels).join(', ') : 'Not available';
  }

  get selectedDocumentType(): string {
    return this.fileUploadTypeMap[this.selectedDocumentColumn.toLowerCase()] || '';
  }

  getDocumentDate(doc: any, camelKey: string, pascalKey: string): string {
    const value = this.getDocumentValue(doc, camelKey, pascalKey);
    if (!value) return '-';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value) : this.datePipe.transform(value, 'MM/dd/yyyy') || String(value);
  }

  getDocumentName(doc: any): string {
    return this.getDocumentValue(doc, 'originalFileName', 'OriginalFileName')
      || this.getDocumentValue(doc, 'azureFileName', 'AzureFileName')
      || this.getDocumentValue(doc, 'recordId', 'RecordId')
      || 'Document';
  }

  getDocumentFileType(doc: any): string {
    return this.getDocumentValue(doc, 'fileExtenssion', 'FileExtenssion')
      || this.getDocumentValue(doc, 'contentType', 'ContentType')
      || 'N/A';
  }

  getDocumentFileSize(doc: any): string {
    const size = this.getDocumentValue(doc, 'fileSize', 'FileSize');
    const bytes = Number(size);
    if (!Number.isFinite(bytes) || bytes <= 0) return 'N/A';
    const units = ['B', 'KB', 'MB', 'GB'];
    let value = bytes;
    let unitIndex = 0;
    while (value >= 1024 && unitIndex < units.length - 1) {
      value /= 1024;
      unitIndex++;
    }
    return `${value.toFixed(value >= 10 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
  }

  getDocumentDownloadLink(doc: any): string {
    const directLink = this.getDocumentValue(doc, 'downloadLink', 'DownloadLink');
    if (directLink) return String(directLink);

    const documentRecordId = this.getDocumentValue(doc, 'recordId', 'RecordId');
    if (!documentRecordId) return '';

    return `${this.envService.siteUrl}/api/FileUpload/DownloadFile/${encodeURIComponent(this.formCode)}/${encodeURIComponent(String(documentRecordId))}`;
  }

  async viewDocument(doc: any): Promise<void> {
    const link = this.getDocumentDownloadLink(doc);

    if (!link) {
      this.toastr.showError('Document link is not available.');
      return;
    }

    try {
      const headers = this.authService.getJwtToken();
      const fileBlob = await firstValueFrom(this.http.get(link, { headers, responseType: 'blob' }));
      this.openDocumentPreview(doc, fileBlob);
    } catch (err) {
      console.error('Error previewing document:', err);
      this.toastr.showError('Unable to preview this document.');
    }
  }

  private openDocumentPreview(doc: any, blob: Blob): void {
    this.closeDocumentPreview();

    const docName = this.getDocumentName(doc);
    const extension = this.getDocumentExtension(docName);
    const contentType = String(blob?.type || '').toLowerCase();

    this.previewDocumentName = docName;
    this.previewDocumentUrl = URL.createObjectURL(blob);

    const imageExtensions = new Set(['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'svg']);
    if (contentType.startsWith('image/') || imageExtensions.has(extension)) {
      this.previewDocumentType = 'image';
      this.previewDocumentSafeUrl = null;
    } else if (contentType.includes('pdf') || extension === 'pdf') {
      this.previewDocumentType = 'pdf';
      this.previewDocumentSafeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.previewDocumentUrl);
    } else {
      this.previewDocumentType = 'other';
      this.previewDocumentSafeUrl = null;
    }

    this.showDocumentPreviewPopup = true;
    this.cdr.detectChanges();
  }

  private getDocumentExtension(fileName: string): string {
    const parts = String(fileName || '').split('.');
    if (parts.length < 2) return '';
    return parts[parts.length - 1].toLowerCase();
  }

  closeDocumentPreview(): void {
    this.showDocumentPreviewPopup = false;
    this.previewDocumentType = 'other';
    this.previewDocumentName = '';
    this.previewDocumentSafeUrl = null;

    if (this.previewDocumentUrl) {
      URL.revokeObjectURL(this.previewDocumentUrl);
      this.previewDocumentUrl = '';
    }
  }

  shareDocument(doc: any): void {
    const link = this.getDocumentDownloadLink(doc);
    if (!link) {
      this.toastr.showError('Document link is not available.');
      return;
    }

    const title = this.getDocumentName(doc);
    if (navigator.share) {
      navigator.share({ title, url: link })
        .catch(() => {
          // User may cancel the native share dialog.
        });
      return;
    }

    this.copyTextToClipboard(link).then(() => {
      this.toastr.showSuccess('Share is not supported. Link copied to clipboard.');
    }).catch(() => {
      this.toastr.showInfo(`Document link: ${link}`);
    });
  }

  copyDocumentLink(doc: any): void {
    const link = this.getDocumentDownloadLink(doc);
    if (!link) {
      this.toastr.showError('Document link is not available.');
      return;
    }

    this.copyTextToClipboard(link).then(() => {
      this.toastr.showSuccess('Document link copied to clipboard.');
    }).catch(() => {
      this.toastr.showInfo(`Document link: ${link}`);
    });
  }

  downloadDocument(doc: any): void {
    const link = this.getDocumentDownloadLink(doc);
    if (!link) {
      this.toastr.showError('Document link is not available.');
      return;
    }

    const a = document.createElement('a');
    a.href = link;
    a.target = '_blank';
    a.download = this.getDocumentName(doc);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  deleteDocument(doc: any): void {
    const documentRecordId = this.getDocumentValue(doc, 'recordId', 'RecordId');
    if (!documentRecordId) {
      this.toastr.showError('Document record ID is not available.');
      return;
    }
    this.pendingDeleteDoc = doc;
    this.pendingDeleteDocName = this.getDocumentName(doc);
    this.showDeleteDocConfirm = true;
  }

  confirmDeleteDocument(): void {
    const doc = this.pendingDeleteDoc;
    this.showDeleteDocConfirm = false;
    this.pendingDeleteDoc = null;
    this.pendingDeleteDocName = '';

    if (!doc) return;
    const documentRecordId = this.getDocumentValue(doc, 'recordId', 'RecordId');
    this.isDeletingDocument = true;
    const headers = this.authService.getJwtToken();
    const url = `${this.envService.siteUrl}/api/FileUpload/DeleteDataByRecordId/${encodeURIComponent(String(documentRecordId))}/${encodeURIComponent(this.formCode)}`;

    this.http.get<any>(url, { headers }).subscribe({
      next: (response: any) => {
        const status = String(response?.resultStatus || response?.ResultStatus || '').toLowerCase();
        if (!status || status.includes('success')) {
          const deletedRecordId = String(documentRecordId).trim().toLowerCase();
          this.uploadedDocumentList = this.uploadedDocumentList.filter(item =>
            String(this.getDocumentValue(item, 'recordId', 'RecordId') ?? '').trim().toLowerCase() !== deletedRecordId
          );
          this.closeDocumentPreview();
          this.loadUploadedDocumentList(false);
          this.toastr.showSuccess(response?.resultMessage || 'Document deleted successfully.');
          this.cdr.detectChanges();
        } else {
          this.toastr.showError(response?.resultMessage || 'Failed to delete document.');
        }
        this.isDeletingDocument = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error deleting document:', err);
        this.isDeletingDocument = false;
        this.cdr.detectChanges();
        this.toastr.showError('Failed to delete document.');
      }
    });
  }

  cancelDeleteDocument(): void {
    this.showDeleteDocConfirm = false;
    this.pendingDeleteDoc = null;
    this.pendingDeleteDocName = '';
  }

  private copyTextToClipboard(text: string): Promise<void> {
    if (navigator.clipboard?.writeText) {
      return navigator.clipboard.writeText(text);
    }

    return new Promise((resolve, reject) => {
      try {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.left = '-9999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(textArea);
        if (ok) resolve(); else reject();
      } catch {
        reject();
      }
    });
  }

  get selectedRows(): any[] {
    return this.filteredData.filter(r => r._selected);
  }

  get modalTitle(): string {
    if (this.approvalWorkflowRecordId) {
      const requestType = this.approvalRequestType || 'submission';
      return `Review ${this.formTitle} ${requestType} request`;
    }
    if (this.modalMode === 'edit') return `Edit ${this.formTitle} Record`;
    if (this.modalMode === 'copy') return `Copy ${this.formTitle} Record`;
    return `Add New ${this.formTitle} Record`;
  }

  get submitLabel(): string {
    if (this.modalMode === 'edit') return this.formDesignCSS?.updateButtonCaption || 'Update';
    if (this.modalMode === 'copy') return this.formDesignCSS?.copyButtonCaption || 'Copy';
    return this.formDesignCSS?.saveButtonCaption || 'Save';
  }

  //                                                               
  // Search & filter
  //                                                               
  onSearch() {
    this.applyGridFilters();
    this.currentPage = 1;
    void this.loadWorkflowStatuses();
  }

  async refreshGrid() {
    this.searchQuery = '';
    await this.loadGridData();
  }

  //                                                               
  // AI Grid Assistant
  //                                                               

  /** Returns the flat list of fields for AI context */
  get aiGridSchema(): { fieldName: string; label: string; type: string }[] {
    if (!this.schema) return [];
    const result: { fieldName: string; label: string; type: string }[] = [];
    const traverse = (section: any) => {
      section?.fields?.forEach((f: any) => {
        if (f.type === 'section' || f.type === 'repeater') {
          traverse(f);
        } else if (f.name) {
          result.push({ fieldName: f.name, label: f.label || f.name, type: f.type || 'text' });
        }
      });
    };
    traverse(this.schema);
    return result;
  }

  handleAiAction(action: GridAction): void {
    const intent = action.intent;
    const matchedId = action.matchedRecordId?.trim();

    switch (intent) {
      case 'insert': {
        this.openAddModal();
        if (action.fieldValues && Object.keys(action.fieldValues).length) {
          setTimeout(() => {
            this.form?.patchValue(action.fieldValues!);
            this.cdr.detectChanges();
          }, 150);
        }
        break;
      }

      case 'edit': {
        const row = this.findAiRow(matchedId, action.matchCriteria);
        if (row) {
          this.editRecord(row, action.fieldValues);
        } else {
          this.toastr.showWarning(action.message || 'Could not find a matching record.');
        }
        break;
      }

      case 'delete': {
        const row = this.findAiRow(matchedId, action.matchCriteria);
        if (row) {
          this.confirmDelete(row);
        } else {
          this.toastr.showWarning(action.message || 'Could not find a matching record.');
        }
        break;
      }

      case 'showDocuments': {
        const row = this.findAiRow(matchedId, action.matchCriteria);
        if (row) {
          const colName = action.fieldName?.trim() || [...this.fileUploadColumns][0] || '';
          if (colName) {
            this.showUploadedDocuments(row, colName);
          } else {
            this.toastr.showInfo('No document/file fields found in this form.');
          }
        } else {
          this.toastr.showWarning(action.message || 'Could not find a matching record.');
        }
        break;
      }

      case 'search': {
        this.searchQuery = action.searchQuery || '';
        this.onSearch();
        break;
      }

      default: {
        this.toastr.showInfo(action.message || 'Command not understood. Please try again.');
      }
    }
  }

  private findAiRow(matchedId?: string, criteria?: Record<string, any>): any {
    if (matchedId) {
      const found = this.tableData.find(r =>
        String(r[this.recordIdKey] ?? '').toLowerCase() === matchedId.toLowerCase()
      );
      if (found) return found;
    }
    if (criteria && Object.keys(criteria).length) {
      return this.tableData.find(row =>
        Object.entries(criteria).every(([k, v]) => {
          const rowVal = String(
            row[k] ?? row[k.toLowerCase()] ?? row[Object.keys(row).find(rk => rk.toLowerCase() === k.toLowerCase()) ?? ''] ?? ''
          ).toLowerCase();
          return rowVal.includes(String(v ?? '').toLowerCase());
        })
      ) ?? null;
    }
    return null;
  }

  //                                                               
  // Selection
  //                                                               
  toggleSelectAll() {
    this.selectAll = !this.selectAll;
    this.tableData.forEach(r => (r._selected = this.selectAll));
    this.filteredData.forEach(r => (r._selected = this.selectAll));
  }

  //                                                               
  // Action menu
  //                                                               
  toggleMenu(row: any, event: MouseEvent) {
    if (!this.canShowActionMenuPermission) {
      return;
    }

    event.stopPropagation();
    const id = row[this.recordIdKey];
    this.activeMenuRowId = this.activeMenuRowId === id ? null : id;

    // Calculate if menu should appear above the button
    if (this.activeMenuRowId === id) {
      // Find the button element (handles clicks on SVG child)
      let buttonElement = event.target as HTMLElement;
      if (buttonElement.tagName !== 'BUTTON') {
        buttonElement = buttonElement.closest('button') as HTMLElement;
      }
      
      if (buttonElement) {
        const buttonRect = buttonElement.getBoundingClientRect();
        const distanceFromBottom = window.innerHeight - buttonRect.bottom;
        const distanceFromTop = buttonRect.top;
        
        // Menu is ~360px height + 8px margin = ~368px needed
        // Show above if there's less than 380px space from bottom
        const menuHeight = 450;
        
        if (distanceFromBottom < menuHeight && distanceFromTop > menuHeight) {
          // Not enough space below but enough space above - show above
          this.isMenuNearBottom = true;
        } else {
          // Show below (default)
          this.isMenuNearBottom = false;
        }
      }
      
      // Force change detection
      this.cdr.markForCheck();
    }
  }

  closeMenu() {
    this.activeMenuRowId = null;
  }

  @HostListener('document:click')
  onDocumentClick() {
    this.closeMenu();
  }

  //                                                               
  // Modal: Add
  //                                                               
  openAddModal() {
    if (!this.canInsertPermission) {
      this.denyOperation('You do not have permission to add records.');
      return;
    }
    this.modalMode = 'add';
    this.editRecordId = 'New';
    this.initForm();
    this.showModal = true;
    this.closeMenu();
  }

  openAddRecordUsingQr() {
    if (!this.canInsertPermission) {
      this.denyOperation('You do not have permission to add records.');
      return;
    }
    if (!this.formCode) {
      this.toastr.showInfo('Form code is not available.');
      return;
    }
    this.showModal = false;
    this._resetPopupFlags();
    this.addRecordUsingQrButton = true;
    this.operationModeTitle = 'Add New Record Using QR';
    this.qrCodeUrl = `${window.location.origin}/mobile-form?formCode=${encodeURIComponent(this.formCode)}`;
    this.isReportFormVisible = true;
  }

  openAddRecordQrLink() {
    if (!this.qrCodeUrl) {
      this.toastr.showInfo('QR link is not available.');
      return;
    }
    window.open(this.qrCodeUrl, '_blank', 'noopener');
  }

  //                                                               
  // Modal: View Record (read-only)
  //                                                               
  async openViewRecord(row: any) {
    this.viewRecordId = row[this.recordIdKey];
    this.viewRecordData = null;
    this.viewFileLinksData = {};
    this.closeMenu();

    this.isProcessing = true;
    this.exportProgressMessage = 'Loading record, please wait...';
    try {
      const [record, fileLinksMap] = await Promise.all([
        this.fetchRecord(this.viewRecordId),
        this.fetchFileLinksMap([row])
      ]);
      this.viewRecordData = record || row;
      // Convert map keys from `recordId__colname` to just `colname`
      const prefix = `${this.viewRecordId}__`;
      fileLinksMap.forEach((files, key) => {
        const colName = key.startsWith(prefix) ? key.slice(prefix.length) : key;
        this.viewFileLinksData[colName] = files;
      });
    } catch {
      this.viewRecordData = row;
    } finally {
      this.isProcessing = false;
      this.exportProgressMessage = '';
      this.showViewModal = true;
      setTimeout(() => this.cdr.detectChanges());
    }
  }

  closeViewModal() {
    this.showViewModal = false;
    this.viewRecordData = null;
    this.viewRecordId = null;
    this.viewFileLinksData = {};
  }

  //                                                               
  // Modal: Edit
  //                                                               
  editRecord(row: any, aiOverrideValues?: Record<string, any>) {
    if (!this.canUpdatePermission) {
      this.denyOperation('You do not have permission to update records.');
      return;
    }
    this.modalMode = 'edit';
    this.editRecordId = row[this.recordIdKey];
    this.cloneSelectedDate = this.datePipe.transform(new Date(), 'yyyy-MM-dd') || '';
    // Render form first (empty), then patch values after API fetch
    this.initForm();
    this.closeMenu();

    this.isProcessing = true;
    this.exportProgressMessage = 'Loading record, please wait...';
    this.fetchRecord(this.editRecordId).then(async record => {
      if (record) {
        // Load previously saved checkbox-list selections and merge into record
        const checkboxSelections = await this.loadCheckBoxListSelections(this.editRecordId);
        Object.assign(record, checkboxSelections);
        this.patchFormValues(record);
        // Apply AI-proposed field changes on top of the fetched record
        if (aiOverrideValues && Object.keys(aiOverrideValues).length) {
          this.form?.patchValue(aiOverrideValues);
        }
      }
      this.isProcessing = false;
      this.exportProgressMessage = '';
      this.showModal = true;
      this.isFormLoading = false;
      setTimeout(() => this.cdr.detectChanges());
    }).catch(err => {
      console.error('Error fetching record for edit:', err);
      this.isProcessing = false;
      this.exportProgressMessage = '';
      this.showModal = true;
      this.isFormLoading = false;
      setTimeout(() => this.cdr.detectChanges());
    });
  }

  //                                                               
  // Modal: Copy
  //                                                               
  copyRecord(row: any) {
    if (!this.canInsertPermission) {
      this.denyOperation('You do not have permission to add records.');
      return;
    }
    this.modalMode = 'copy';
    this.editRecordId = null;
    this.initForm();
    this.closeMenu();

    this.isProcessing = true;
    this.exportProgressMessage = 'Loading record, please wait...';
    const sourceRecordId = row[this.recordIdKey];
    this.fetchRecord(sourceRecordId).then(async record => {
      if (record) {
        // Load checkbox-list selections from the source record and prefill them
        const checkboxSelections = await this.loadCheckBoxListSelections(sourceRecordId);
        Object.assign(record, checkboxSelections);
        this.patchFormValues(record);
      }
      this.isProcessing = false;
      this.exportProgressMessage = '';
      this.showModal = true;
      this.isFormLoading = false;
      setTimeout(() => this.cdr.detectChanges());
    }).catch(err => {
      console.error('Error fetching record for copy:', err);
      this.isProcessing = false;
      this.exportProgressMessage = '';
      this.showModal = true;
      this.isFormLoading = false;
      setTimeout(() => this.cdr.detectChanges());
    });
  }

  //                                                               
  // Fetch single record from API
  //                                                               
  fetchRecord(recordId: any): Promise<any> {
    return new Promise((resolve, reject) => {
      const payload = {
        TableName: this.dataSaveTableName || this.formCode,
        Action: 'GETBYRECORDID',
        RecordId: recordId,
        JsonData: null,
        ClientCode: null,
        FormCode: this.formCode,
        UserEmail: localStorage.getItem('userEmail') || '',
        FromDate: this.fromDate,
        ToDate: this.toDate,
      };
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/FormOperations/ExecuteOperation`;
      this.http.post<any>(url, payload, { headers }).subscribe({
        next: (data: any) => {          let record: any = null;
          try {
            if (data[0]?.apiData?.JsonData) {
              const parsed =
                typeof data[0].apiData.JsonData === 'string'
                  ? JSON.parse(data[0].apiData.JsonData)
                  : data[0].apiData.JsonData;
              record = Array.isArray(parsed) ? parsed[0] : parsed;
            } else if (Array.isArray(data) && data.length) {
              record = data[0].apiData[0];
            }

            if (record && typeof record === 'object') {
              const nestedParsed = this.parseNestedJsonValue(this.getNestedRawFromObject(record));
              if (nestedParsed && typeof nestedParsed === 'object' && !Array.isArray(nestedParsed)) {
                record = { ...record, ...nestedParsed };
              }
            }
          } catch (e) {
            console.error('Record parse error:', e);
          }
          resolve(record);
        },
        error: reject,
      });
    });
  }

  //                                                               
  // Patch form with record data
  //                                                               
  patchFormValues(data: any) {
    if (!this.form || !data) return;
    const patch = this.buildPatchObject(this.schema, data);

    // FormArray.patchValue only patches existing indexes. Ensure repeater arrays
    // have enough row FormGroups so all saved rows are restored.
    this.syncRepeaterRowsBeforePatch(this.schema, patch, this.form);

    this.form.patchValue(patch);
  }

  private syncRepeaterRowsBeforePatch(section: any, patchData: any, group: FormGroup): void {
    if (!section || !patchData || !group) return;

    section.fields?.forEach((field: any) => {
      const key = field.name || field.id;
      if (!key) return;
      const fieldType = this.normalizeControlType(field?.type);

      if (fieldType === 'section' && field.fields?.length) {
        const childCtrl = group.get(key);
        const childPatch = patchData[key];
        if (childCtrl instanceof FormGroup && childPatch && typeof childPatch === 'object') {
          this.syncRepeaterRowsBeforePatch({ fields: field.fields }, childPatch, childCtrl);
        }
        return;
      }

      if ((fieldType === 'repeater' || fieldType === 'repeatable-section') && field.fields?.length) {
        const rowsPatch = patchData[key];
        const arrayCtrl = group.get(key);

        if (!(arrayCtrl instanceof FormArray) || !Array.isArray(rowsPatch)) {
          return;
        }

        const requiredRows = Math.max(rowsPatch.length, 1);
        while (arrayCtrl.length < requiredRows) {
          arrayCtrl.push(this.buildGroup({ fields: field.fields }));
        }
        while (arrayCtrl.length > requiredRows && arrayCtrl.length > 1) {
          arrayCtrl.removeAt(arrayCtrl.length - 1);
        }

        rowsPatch.forEach((rowPatch: any, index: number) => {
          const rowCtrl = arrayCtrl.at(index);
          if (rowCtrl instanceof FormGroup && rowPatch && typeof rowPatch === 'object') {
            this.syncRepeaterRowsBeforePatch({ fields: field.fields }, rowPatch, rowCtrl);
          }
        });
      }
    });

    section.children?.forEach((child: any) => {
      const childKey = child.id;
      if (!childKey) return;
      const childCtrl = group.get(childKey);
      const childPatch = patchData[childKey];
      if (childCtrl instanceof FormGroup && childPatch && typeof childPatch === 'object') {
        this.syncRepeaterRowsBeforePatch(child, childPatch, childCtrl);
      }
    });
  }

  buildPatchObject(section: any, data: any): any {
    const patch: any = {};
    section.fields?.forEach((field: any) => {
      const fieldType = this.normalizeControlType(field?.type);
      if (fieldType === 'section') {
        const key = field.name || field.id;
        if (key) {
          if (data[key] && typeof data[key] === 'object') {
            // Stored as a JSON object (legacy path) - recurse into it
            patch[key] = this.buildPatchObject({ fields: field.fields }, data[key]);
          } else {
            // Stored flat (fields were flattened on save) - look up child values
            // from the same flat data object
            const nestedPatch = this.buildPatchObject({ fields: field.fields }, data);
            if (Object.keys(nestedPatch).length > 0) {
              patch[key] = nestedPatch;
            }
          }
        }
        return;
      }

      if (fieldType === 'repeater' || fieldType === 'repeatable-section') {
        const key = field.name || field.id;
        if (!key) return;

        const repeaterRows = data[key];
        if (Array.isArray(repeaterRows)) {
          patch[key] = repeaterRows.map((row: any) => this.buildPatchObject({ fields: field.fields }, row || {}));
        } else if (repeaterRows && typeof repeaterRows === 'object') {
          // Backward compatibility: single object stored under repeater key
          patch[key] = [this.buildPatchObject({ fields: field.fields }, repeaterRows)];
        }
        return;
      }

      // Expand multiselect array  individual boolean controls
      if (field.type === 'multiselect' && field.optionItems?.length) {
        const storedValue = data[field.name];
        const selectedArray: string[] = Array.isArray(storedValue)
          ? storedValue.map(String)
          : typeof storedValue === 'string' && storedValue
          ? storedValue.split(',').map((s: string) => s.trim())
          : [];
        field.optionItems.forEach((opt: any) => {
          const key = `${field.name}_${String(opt.value).replace(/\s+/g, '_')}`;
          patch[key] = selectedArray.includes(String(opt.value));
        });
        return;
      }

      if (field.type === 'currency' && field.name) {
        const currencyKeys = [
          field.name,
          field.name + '_initial_price',
          field.name + '_profit_percent',
          field.name + '_selling_price',
          field.name + '_gst_percent',
          field.name + '_total',
          field.name + '_discount_percent'
        ];

        currencyKeys.forEach(key => {
          const dataKey = Object.keys(data).find(candidate => candidate.toLowerCase() === key.toLowerCase());
          if (dataKey) patch[key] = data[dataKey] ?? '';
        });
        return;
      }

      if (field.name && Object.prototype.hasOwnProperty.call(data, field.name)) {
        patch[field.name] = data[field.name] ?? '';
      }
    });
    section.children?.forEach((child: any) => {
      if (child.id && data[child.id]) {
        patch[child.id] = this.buildPatchObject(child, data[child.id]);
      }
    });
    return patch;
  }

  closeModal() {
    if (this.approvalWorkflowRecordId) {
      this.cancelWorkflowReview();
      return;
    }
    this.showModal = false;
    this.editRecordId = null;
    if (this.schema) this.initForm();
  }

  //                                                               
  // Collapse multiselect boolean controls  selected-values array
  // e.g. fieldName_val1: true, fieldName_val2: false    fieldName: ["val1"]
  //                                                               
  collectMultiSelectValues(section: any, data: any) {
    section.fields?.forEach((field: any) => {
      if (field.type === 'multiselect' && field.optionItems?.length) {
        const selected: any[] = [];
        field.optionItems.forEach((opt: any) => {
          const key = `${field.name}_${String(opt.value).replace(/\s+/g, '_')}`;
          if (data[key]) selected.push(opt.value);
          delete data[key];
        });
        data[field.name] = selected;
      } else if (field.type === 'section' && field.fields?.length) {
        const nestedKey = field.name || field.id;
        if (data[nestedKey] && typeof data[nestedKey] === 'object') {
          this.collectMultiSelectValues({ fields: field.fields }, data[nestedKey]);
        }
      } else if ((field.type === 'repeater' || field.type === 'repeatable-section') && field.fields?.length) {
        const nestedKey = field.name || field.id;
        const rows = data[nestedKey];
        if (Array.isArray(rows)) {
          rows.forEach((row: any) => {
            if (row && typeof row === 'object') {
              this.collectMultiSelectValues({ fields: field.fields }, row);
            }
          });
        }
      }
    });
    section.children?.forEach((child: any) => {
      if (data[child.id] && typeof data[child.id] === 'object') {
        this.collectMultiSelectValues(child, data[child.id]);
      }
    });
  }

  /** Recursively flatten nested section FormGroup values into a single-level map. */
  private flattenFormData(data: any): any {
    const result: any = {};
    for (const key of Object.keys(data)) {
      const value = data[key];
      if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
        // Nested object from a section FormGroup - merge its leaf values upward
        Object.assign(result, this.flattenFormData(value));
      } else {
        result[key] = value;
      }
    }
    return result;
  }

  collectFormData(): any {
    const data = JSON.parse(JSON.stringify(this.form.value));
    this.collectMultiSelectValues(this.schema, data);
    // Strip _guid sub-controls - these are frontend-only helpers and have no DB column
    Object.keys(data).forEach(key => {
      if (key.endsWith('_guid')) delete data[key];
    });
    return data;
  }

  private normalizeBooleanLikeValue(value: any): boolean | null {
    if (value === null || value === undefined) return null;
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') {
      if (value === 1) return true;
      if (value === 0) return false;
    }
    const text = String(value).trim().toLowerCase();
    if (!text) return null;
    if (['true', 'yes', '1', 'on'].includes(text)) return true;
    if (['false', 'no', '0', 'off'].includes(text)) return false;
    return null;
  }

  private getTypedNestedValue(field: any, values: any[]): any {
    const normalizedType = this.normalizeControlType(field?.type);
    const scalarValues = values.filter(v => v !== null && v !== undefined && typeof v !== 'object');

    if (!scalarValues.length) {
      return null;
    }

    if (['integer', 'number', 'date', 'currency', 'range', 'slider'].includes(normalizedType)) {
      const firstValue = scalarValues.find((value) => !this.isEmptyGridValue(value));
      if (firstValue === undefined) return null;

      if (normalizedType === 'date') {
        return Number.isNaN(new Date(firstValue).getTime()) ? null : firstValue;
      }

      const numericValue = Number(firstValue);
      if (!Number.isFinite(numericValue)) return null;
      return normalizedType === 'integer' && !Number.isInteger(numericValue) ? null : numericValue;
    }

    if (normalizedType === 'datetime') {
      const timestamps = scalarValues
        .map((value) => new Date(value))
        .map((date) => date.getTime())
        .filter((ts) => Number.isFinite(ts));
      if (!timestamps.length) return null;
      return this.datePipe.transform(new Date(Math.max(...timestamps)), 'yyyy-MM-dd HH:mm:ss') || null;
    }

    if (normalizedType === 'time') {
      const parseTimeToSeconds = (value: any): number | null => {
        const text = String(value ?? '').trim();
        const match = text.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
        if (match) {
          const h = Number(match[1]);
          const m = Number(match[2]);
          const s = Number(match[3] ?? '0');
          if (h >= 0 && h <= 23 && m >= 0 && m <= 59 && s >= 0 && s <= 59) {
            return h * 3600 + m * 60 + s;
          }
        }

        const date = new Date(value);
        if (!Number.isNaN(date.getTime())) {
          return date.getHours() * 3600 + date.getMinutes() * 60 + date.getSeconds();
        }

        return null;
      };

      const formatSeconds = (seconds: number): string => {
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = seconds % 60;
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      };

      const parsedSeconds = scalarValues
        .map((value) => parseTimeToSeconds(value))
        .filter((v): v is number => v !== null);

      if (!parsedSeconds.length) return null;
      return formatSeconds(Math.max(...parsedSeconds));
    }

    if (normalizedType === 'checkbox' || normalizedType === 'toggle') {
      const parsedBooleanValues = scalarValues
        .map((value) => this.normalizeBooleanLikeValue(value))
        .filter((value): value is boolean => value !== null);

      if (!parsedBooleanValues.length) return null;
      return parsedBooleanValues.some((v) => v === true);
    }

    const cleaned = scalarValues
      .map(v => String(v).trim())
      .filter(v => !this.isEmptyGridValue(v));

    if (!cleaned.length) return null;
    const uniqueValues = Array.from(new Set(cleaned));
    return uniqueValues.join(', ');
  }

  private collectNestedTypedValues(section: any, source: any, out: Record<string, any>): void {
    if (!section || !source || typeof source !== 'object') return;

    section.fields?.forEach((field: any) => {
      const fieldKey = field?.name || field?.id;
      if (!fieldKey) return;

      const normalizedType = this.normalizeControlType(field?.type);

      if (normalizedType === 'section' && field?.fields?.length) {
        const nestedSource = source[fieldKey] && typeof source[fieldKey] === 'object'
          ? source[fieldKey]
          : source;
        this.collectNestedTypedValues({ fields: field.fields }, nestedSource, out);
        return;
      }

      if ((normalizedType === 'repeater' || normalizedType === 'repeatable-section') && field?.fields?.length) {
        const rows = Array.isArray(source[fieldKey]) ? source[fieldKey] : [];
        if (!rows.length) return;

        field.fields.forEach((childField: any) => {
          const childKey = childField?.name || childField?.id;
          if (!childKey) return;

          const childType = this.normalizeControlType(childField?.type);
          if (childType === 'section' || childType === 'repeater' || childType === 'repeatable-section') {
            rows.forEach((row: any) => {
              if (row && typeof row === 'object') {
                this.collectNestedTypedValues({ fields: [childField] }, row, out);
              }
            });
            return;
          }

          const childValues = rows
            .map((row: any) => (row && typeof row === 'object' ? this.getValueForColumnFromNode(row, childKey) : undefined))
            .filter((value: any) => value !== undefined);

          const typedValue = this.getTypedNestedValue(childField, childValues);
          if (typedValue !== undefined) {
            out[childKey] = typedValue;
          }
        });
      }
    });

    section.children?.forEach((child: any) => {
      const childSource = child?.id && source[child.id] && typeof source[child.id] === 'object'
        ? source[child.id]
        : source;
      this.collectNestedTypedValues(child, childSource, out);
    });
  }

  //                                                               
  // Multiselect / CheckBoxList helpers
  //                                                               

  /** Recursively collect all fields whose type === 'multiselect' from the schema. */
  getMultiselectFields(section: any): any[] {
    const fields: any[] = [];
    section.fields?.forEach((field: any) => {
      if (field.type === 'multiselect') {
        fields.push(field);
      } else if ((field.type === 'section' || field.type === 'repeater' || field.type === 'repeatable-section') && field.fields?.length) {
        fields.push(...this.getMultiselectFields({ fields: field.fields }));
      }
    });
    section.children?.forEach((child: any) => {
      fields.push(...this.getMultiselectFields(child));
    });
    return fields;
  }

  /** POST selected items to InsertCheckBoxList for every multiselect field. */
  async saveCheckBoxLists(recordId: string, formData: any): Promise<void> {
    const multiselectFields = this.getMultiselectFields(this.schema);
    if (!multiselectFields.length) return;

    const headers = this.authService.getJwtToken();
    const url = `${this.envService.siteUrl}/api/CheckBoxList/InsertCheckBoxList`;
    const userEmail = localStorage.getItem('userEmail') || '';

    for (const field of multiselectFields) {
      const selectedItems: any[] = formData[field.name] || [];
      const selectedItemList = Array.isArray(selectedItems)
        ? selectedItems.join(',')
        : String(selectedItems);

      const payload = {
        RecordId: recordId,
        FormCode: this.formCode,
        LoginEmail: userEmail,
        CheckBoxListColumnName: field.name,
        selectedItemList: selectedItemList,
      };

      try {
        await firstValueFrom(this.http.post<any>(url, payload, { headers }));
      } catch (err) {
        console.error(`Error saving checkbox list for field "${field.name}":`, err);
      }
    }
  }

  private async saveSingleCheckBoxList(recordId: string, columnName: string, selectedValues: string[]): Promise<boolean> {
    try {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/CheckBoxList/InsertCheckBoxList`;
      const payload = {
        RecordId: recordId,
        FormCode: this.formCode,
        LoginEmail: localStorage.getItem('userEmail') || '',
        CheckBoxListColumnName: columnName,
        selectedItemList: selectedValues.join(','),
      };

      await firstValueFrom(this.http.post<any>(url, payload, { headers }));
      return true;
    } catch (err) {
      console.error(`Error saving checkbox list for field "${columnName}":`, err);
      return false;
    }
  }

  /**
   * Fetch previously selected checkbox items for a record.
   * Returns a map of { fieldName: string[] } ready to be merged into record data.
   */
  async loadCheckBoxListSelections(recordId: string): Promise<{ [fieldName: string]: string[] }> {
    try {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/CheckBoxList/GetSelectedCheckBoxList`;
      const payload = {
        RecordId: recordId,
        FormCode: this.formCode,
        LoginEmail: localStorage.getItem('userEmail') || '',
      };

      const result = await firstValueFrom(this.http.post<any[]>(url, payload, { headers }));
      const selections: { [fieldName: string]: string[] } = {};

      if (Array.isArray(result)) {
        result.forEach((row: any) => {
          const colName = row.checkbox_list_column_name || row.CheckboxListColumnName;
          const itemId  = row.selected_item_id        || row.SelectedItemId;
          if (colName && itemId != null) {
            if (!selections[colName]) selections[colName] = [];
            selections[colName].push(String(itemId));
          }
        });
      }
      return selections;
    } catch (err) {
      console.error('Error loading checkbox list selections:', err);
      return {};
    }
  }

  //                                                               
  // AI: Suggest values for empty form fields
  //                                                               
  async aiSuggestValues(): Promise<void> {
    if (!this.form || !this.schema) return;
    this.isAISuggesting = true;

    try {
      const currentValues: Record<string, any> = this.form.value ?? {};

      // Collect fields that are currently empty
      const emptyFields = this.getAllSchemaFields()
        .filter(f => {
          const val = currentValues[f.name];
          return val === null || val === undefined || val === '';
        })
        .map(f => ({ name: f.name, label: f.label, type: f.type, optionItems: f.optionItems }));

      if (emptyFields.length === 0) {
        this.toastr.showInfo('All fields already have values.');
        return;
      }

      const suggestions = await this.aiService.suggestValues(currentValues, emptyFields);

      let applied = 0;
      for (const [key, value] of Object.entries(suggestions)) {
        if (value !== null && value !== undefined && this.form.contains(key)) {
          this.form.patchValue({ [key]: value });
          applied++;
        }
      }

      this.toastr.showSuccess(`AI suggested values for ${applied} field(s).`);
      this.cdr.detectChanges();
    } catch (err: any) {
      const msg = err?.error?.error ?? 'AI suggestions unavailable. Please try again.';
      this.toastr.showError(msg);
    } finally {
      this.isAISuggesting = false;
    }
  }

  /** Flatten all fields from all sections in the schema */
  private getAllSchemaFields(): any[] {
    if (!this.schema) return [];
    const sections: any[] = this.schema.sections ?? (this.schema.fields ? [{ fields: this.schema.fields }] : []);
    return sections.flatMap((s: any) => s.fields ?? []);
  }

  //                                                               
  // Form submit (insert / update)
  //                                                               
  async submitForm() {
    if (this.modalMode === 'edit' && !this.canUpdatePermission) {
      this.denyOperation('You do not have permission to update records.');
      return;
    }
    if (this.modalMode !== 'edit' && !this.canInsertPermission) {
      this.denyOperation('You do not have permission to add records.');
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toastr.showError('Please fill all required fields.');
      return;
    }

    const formData = this.collectFormData();

    // Flatten nested section objects into a single-level keyvalue map so that
    // child fields (e.g. customersection.customername) are sent as individual
    // entries ({ key: "customername", value: "..." }) to the backend INSERT/UPDATE.
    const flatData = this.flattenFormData(formData);

    // Keep typed DB columns scalar; the full repeater rows remain in FullJsonData.
    const nestedTypedValues: Record<string, any> = {};
    this.collectNestedTypedValues(this.schema, formData, nestedTypedValues);
    Object.assign(flatData, nestedTypedValues);

    // Exclude multiselect fields from the main INSERT/UPDATE JSON - they are
    // saved to livegen.check_box_list_data via InsertCheckBoxList separately.
    const multiselectFields = this.getMultiselectFields(this.schema);
    const multiselectFieldNames = new Set(multiselectFields.map((f: any) => f.name));
    const insertJson = Object.keys(flatData)
      .filter(key => !multiselectFieldNames.has(key))
      .filter(key => {
        const value = flatData[key];
        return value === null || value === undefined || typeof value !== 'object';
      })
      .map(key => ({ key, value: flatData[key] }));
    const jsonDataString = JSON.stringify(insertJson);
    const workflowMultiselectValues: Record<string, string[]> = {};
    for (const field of multiselectFields) {
      const selectedItems = formData[field.name];
      workflowMultiselectValues[field.name] = Array.isArray(selectedItems)
        ? selectedItems.map((item: any) => String(item))
        : String(selectedItems ?? '').split(',').filter(Boolean);
    }

    const action = this.modalMode === 'edit' ? 'UPDATE' : 'INSERT';
    const recordId = this.modalMode === 'edit' ? this.editRecordId : null;

    const payload = {
      TableName: this.dataSaveTableName,
      Action: action,
      RecordId: recordId,
      JsonData: jsonDataString,
      FullJsonData: JSON.stringify(formData),
      WorkflowMultiselectValues: workflowMultiselectValues,
      ClientCode: null,
      FormCode: this.formCode,
      UserEmail: localStorage.getItem('userEmail') || '',
      FromDate: this.datePipe.transform(this.fromDate, 'yyyy-MM-dd'),
      ToDate: this.datePipe.transform(this.toDate, 'yyyy-MM-dd'),
    };

    const headers = this.authService.getJwtToken();
    const url = `${this.envService.siteUrl}/api/FormOperations/ExecuteOperation`;

    this.isProcessing = true;
    this.exportProgressMessage = action === 'UPDATE' ? 'Updating record, please wait...' : 'Saving record, please wait...';

    try {
      const data = await firstValueFrom(this.http.post<any>(url, payload, { headers }));

      if (data[0]?.apiData?.Result?.includes('Success')) {
        // Resolve the saved record ID (INSERT returns ResultGuid; UPDATE uses editRecordId)
        const savedRecordId = action === 'INSERT'
          ? String(data[0].apiData.ResultGuid)
          : String(this.editRecordId);

        // Persist multiselect selections to the checkbox-list table
        const approvalPending = Boolean(
          data[0]?.apiData?.ApprovalPending ?? data[0]?.apiData?.approvalPending
        );
        if (multiselectFields.length && !approvalPending) {
          await this.saveCheckBoxLists(savedRecordId, formData);
        }

        this.toastr.showSuccess(
          data[0].apiData.ResultMessage || (action === 'INSERT' ? 'Record added.' : 'Record updated.')
        );
        this.closeModal();
        const approvalNumber = Number(data[0]?.apiData?.ApprovalNumber ?? data[0]?.apiData?.approvalNumber);
        if (Number.isSafeInteger(approvalNumber) && approvalNumber > 0
          && (action === 'INSERT' || approvalPending)) {
          this.temporaryApprovalNumber = approvalNumber;
          this.approvalNumberPopupTitle = action === 'INSERT'
            ? 'Submitted for approval'
            : 'Update submitted for approval';
          this.approvalNumberPopupDescription = 'This number tracks your request while it is awaiting approval.';
          this.showApprovalNumberPopup = true;
        }
        this.loadGridData();
      } else {
        this.toastr.showError(data[0]?.apiData?.ResultMessage || 'Operation failed.');
      }
    } catch (err) {
      console.error('Submit error:', err);
      this.toastr.showError('Operation failed. Please try again.');
    } finally {
      this.isProcessing = false;
      this.exportProgressMessage = '';
    }
  }

  //                                                               
  // Delete
  //                                                               
  confirmDelete(row: any) {
    if (!this.canDeletePermission) {
      this.denyOperation('You do not have permission to delete records.');
      return;
    }
    this.deleteRecordId = row[this.recordIdKey];
    this.showDeleteConfirm = true;
    this.closeMenu();
  }

  deleteRecord() {
    if (!this.canDeletePermission) {
      this.denyOperation('You do not have permission to delete records.');
      return;
    }
    if (!this.deleteRecordId) return;
    const payload = {
      TableName: this.dataSaveTableName,
      Action: 'DELETE',
      RecordId: this.deleteRecordId,
      JsonData: null,
      ClientCode: null,
      FormCode: this.formCode,
      UserEmail: localStorage.getItem('userEmail') || '',
      FromDate: this.datePipe.transform(this.fromDate, 'yyyy-MM-dd'),
      ToDate: this.datePipe.transform(this.toDate, 'yyyy-MM-dd'),
    };
    const headers = this.authService.getJwtToken();
    const url = `${this.envService.siteUrl}/api/FormOperations/ExecuteOperation`;
    this.isProcessing = true;
    this.exportProgressMessage = 'Deleting record, please wait...';
    this.http.post<any>(url, payload, { headers }).subscribe({
      next: (data: any) => {
        this.isProcessing = false;
        this.exportProgressMessage = '';
        if (data[0]?.apiData?.Result?.includes('Success')) {
          this.toastr.showSuccess(data[0].apiData.ResultMessage || 'Record deleted.');
          const approvalPending = Boolean(
            data[0]?.apiData?.ApprovalPending ?? data[0]?.apiData?.approvalPending
          );
          const approvalNumber = Number(
            data[0]?.apiData?.ApprovalNumber ?? data[0]?.apiData?.approvalNumber
          );
          if (approvalPending && Number.isSafeInteger(approvalNumber) && approvalNumber > 0) {
            this.temporaryApprovalNumber = approvalNumber;
            this.approvalNumberPopupTitle = 'Deletion submitted for approval';
            this.approvalNumberPopupDescription = 'This number tracks your deletion request while it is awaiting approval.';
            this.showApprovalNumberPopup = true;
          }
          this.showDeleteConfirm = false;
          this.deleteRecordId = null;
          this.loadGridData();
        } else {
          this.toastr.showError(data[0]?.apiData?.ResultMessage || 'Delete failed.');
        }
      },
      error: (err) => {
        this.isProcessing = false;
        this.exportProgressMessage = '';
        console.error('Delete error:', err);
        this.toastr.showError('Delete failed. Please try again.');
      },
    });
  }

  cancelDelete() {
    this.showDeleteConfirm = false;
    this.deleteRecordId = null;
  }

  //                                                               
  // Action menu operations
  //                                                               
  //    Unified Operation Popup methods                           
  private _resetPopupFlags() {
    this.shareButton = false;
    this.qrCodeButton = false;
    this.emailButton = false;
    this.pdfButton = false;
    this.wordButton = false;
    this.excelButton = false;
    this.sendToMobileButton = false;
    this.cloneToSelectedDateButton = false;
    this.addRecordUsingQrButton = false;
    this.deleteMultiple = false;
    this.deleteButton = false;
    this.shareRow = null;
    this.shareLinkUrl = '';
    this.sharePopupActiveTab = 'details';
    this.shareQrVisible = false;
    this.shareQrImageUrl = '';
    this.myAngularxQrCode = '';
    this.qrReport = [];
    this.qrRecordData = null;
    this.cloneSelectedDate = '';
    this._activeCloneRow = null;
  }

  OperationModePopup(mode: string, _unused: string) {
    if (mode === 'Close') {
      this.isReportFormVisible = false;
      return;
    }
  }

  private async openShareLikePopup(row: any, useQrAction: boolean, title: string): Promise<void> {
    this._resetPopupFlags();
    this.shareButton = !useQrAction;
    this.qrCodeButton = useQrAction;
    this.shareRow = row;
    this.qrRecordData = row;
    this.operationModeTitle = title;
    const origin = window.location.origin;
    this.shareLinkUrl = `${origin}/view-record?formCode=${encodeURIComponent(this.formCode)}&recordId=${encodeURIComponent(row[this.recordIdKey])}`;
    this.myAngularxQrCode = this.shareLinkUrl;
    this.sharePopupActiveTab = 'details';
    this.isReportFormVisible = true;
    this.closeMenu();

    this.isProcessing = true;
    this.exportProgressMessage = 'Loading record details, please wait...';
    try {
      const [record, fileLinksMap] = await Promise.all([
        this.fetchRecord(row[this.recordIdKey]),
        this.fetchFileLinksMap([row])
      ]);

      const hydratedRecord = record || row;
      this.shareRow = hydratedRecord;
      this.qrRecordData = hydratedRecord;

      this.viewRecordId = row[this.recordIdKey];
      const prefix = `${this.viewRecordId}__`;
      const newMap: typeof this.viewFileLinksData = {};
      fileLinksMap.forEach((files, key) => {
        const colName = key.startsWith(prefix) ? key.slice(prefix.length) : key;
        newMap[colName] = files;
      });
      this.viewFileLinksData = newMap;
    } catch {
      this.loadPopupFileLinks(row);
    } finally {
      this.isProcessing = false;
      this.exportProgressMessage = '';
      this.cdr.detectChanges();
    }
  }

  private loadPopupFileLinks(row: any) {
    this.viewRecordId = row[this.recordIdKey];
    this.viewFileLinksData = {};
    this.fetchFileLinksMap([row]).then(fileLinksMap => {
      const prefix = `${this.viewRecordId}__`;
      const newMap: typeof this.viewFileLinksData = {};
      fileLinksMap.forEach((files, key) => {
        const colName = key.startsWith(prefix) ? key.slice(prefix.length) : key;
        newMap[colName] = files;
      });
      this.viewFileLinksData = newMap;
      this.cdr.detectChanges();
    }).catch(() => {});
  }

  shareRecord(row: any) {
    this.openShareLikePopup(row, false, this.formDesignCSS?.shareButtonCaption || 'Share Record');
  }

  async generateShareQR() {
    if (!this.qrRecordData) {
      return;
    }
    this.shareQrVisible = true;
    this.shareQrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(this.shareLinkUrl)}`;
    this.sharePopupActiveTab = 'qr';
    this.isProcessing = true;
    this.exportProgressMessage = 'Generating QR Code, please wait...';
    let fileLinksMap: Awaited<ReturnType<typeof this.fetchFileLinksMap>> = new Map();
    try {
      fileLinksMap = await this.fetchFileLinksMap([this.qrRecordData]);
    } finally {
      this.isProcessing = false;
      this.exportProgressMessage = '';
    }
    this.qrReport = Object.entries(this.qrRecordData)
      .filter(([key]) => !key.startsWith('_'))
      .map(([key]) => ({
        gridLabel: this.getColumnLabel(key),
        value: this.resolveFileLinksHtmlWithDetails(fileLinksMap, this.qrRecordData, key)
      }));
  }

  shareRecordMethod() {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(this.shareLinkUrl).then(() => {
        this.toastr.showSuccess('Link copied to clipboard.');
      });
    } else {
      this.toastr.showInfo('Clipboard not available in this browser.');
    }
  }

  openShareLink() {
    if (!this.shareLinkUrl) {
      this.toastr.showInfo('Link not available.');
      return;
    }
    window.open(this.shareLinkUrl, '_blank', 'noopener');
  }

  selectSocialMedia(platform: string) {
    const url = encodeURIComponent(this.shareLinkUrl);
    const urls: Record<string, string> = {
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${url}`,
      twitter: `https://twitter.com/intent/tweet?url=${url}`,
      linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${url}`,
      instagram: `https://www.instagram.com/`,
      youtube: `https://www.youtube.com/`
    };
    if (urls[platform]) window.open(urls[platform], '_blank');
  }

  async emailRecord(row: any) {
    this._resetPopupFlags();
    this.emailButton = true;
    this.operationModeTitle = this.formDesignCSS?.emailButtonCaption || 'Email Record';
    this.activeEmailRow = row;
    this.emailReportSubject = `${this.formTitle} Record`;
    this.isProcessing = true;
    this.exportProgressMessage = 'Preparing email, please wait...';
    try {
      this.emailReport = await this.buildProfessionalEmailBody(row);
      this.emailForm.patchValue({ subject: this.emailReportSubject, emailBody: this.emailReport });
      this.isReportFormVisible = true;
    } finally {
      this.isProcessing = false;
      this.exportProgressMessage = '';
    }
    this.closeMenu();
  }

  private async buildProfessionalEmailBody(row: any): Promise<string> {
    const today = new Date().toLocaleDateString('en-GB', { year: 'numeric', month: 'long', day: '2-digit' });

    // Separate regular fields from special controls
    const regularEntries = Object.entries(row).filter(([k]) =>
      !k.startsWith('_') && !this.isFileUploadColumn(k) && !this.isMatrixColumn(k) && !this.isSignatureColumn(k)
    );
    const fileUploadCols = Object.keys(row).filter(k => !k.startsWith('_') && this.isFileUploadColumn(k));
    const matrixCols = Object.keys(row).filter(k => !k.startsWith('_') && this.isMatrixColumn(k));
    const signatureCols = Object.keys(row).filter(k => !k.startsWith('_') && this.isSignatureColumn(k));

    //    Normalised type  human-readable label                   
    const readableControlType = (type: string): string => {
      const map: Record<string, string> = {
        'file':                              'File Upload',
        'photowithcomment':                  'Photo with Comment',
        'documentwithexpiration':            'Document with Expiration',
        'documentwithexpirationandremarknote': 'Document with Expiration & Remark Note',
        'matrix':                            'Matrix Table',
        'signature':                         'Signature',
      };
      return map[type] || type;
    };

    //    Section heading style helper                            
    // Shows: FIELD LABEL (bold, upper) + control type tag (small, muted, readable)
    const sectionHeading = (fieldLabel: string, controlType: string) => {
      const readable = controlType ? readableControlType(controlType) : '';
      const typeTag = readable
        ? `<span style="margin-left:8px;font-size:10px;font-weight:400;color:#64748b;text-transform:none;letter-spacing:0;font-style:italic;vertical-align:middle">(${readable})</span>`
        : '';
      return `<tr><td style="padding:20px 0 8px">
         <div style="display:flex;align-items:center">
           <div style="width:4px;height:20px;background:#2563eb;border-radius:2px;margin-right:10px;display:inline-block;vertical-align:middle"></div>
           <span style="font-size:13px;font-weight:700;color:#1e3a5f;text-transform:uppercase;letter-spacing:0.7px;vertical-align:middle">${fieldLabel}</span>${typeTag}
         </div>
       </td></tr>`;
    };

    //    Regular field rows                                       
    const fieldRows = regularEntries.map(([k, v], i) => {
      const bg = i % 2 === 0 ? '#ffffff' : '#f0f4ff';
      const display = this.getEmailFieldDisplayHtml(k, v);
      return `<tr style="background:${bg}">
        <td style="padding:9px 14px;background:#1e3a5f;color:#ffffff;font-weight:700;font-size:12px;width:36%;border-bottom:1px solid #2d4f7c;vertical-align:top;letter-spacing:0.2px">${this.escapeHtml(this.getColumnLabel(k))}</td>
        <td style="padding:9px 14px;color:#1f2937;font-size:13px;border-bottom:1px solid #e2e8f0;vertical-align:top">${display}</td>
      </tr>`;
    }).join('');

    //    Document sections                                        
    const docSectionHtmlParts: string[] = [];

    if (fileUploadCols.length > 0) {
      const headers = this.authService.getJwtToken();

      for (const col of fileUploadCols) {
        const containerGuid = String(row[col] ?? '').trim();
        if (!containerGuid || containerGuid === 'null' || containerGuid === 'undefined') continue;

        // Resolve the control type from schema (determines which columns to show)
        const schemaField   = this.fileUploadFieldMap.get(col.toLowerCase());
        const schemaType    = schemaField?.type || 'file'; // normalised, no spaces, lowercase
        const schemaLabel   = schemaField?.label || this.getColumnLabel(col);

        // Column visibility is driven by schema type, NOT by data presence
        const showExpiry    = schemaType === 'documentwithexpiration' || schemaType === 'documentwithexpirationandremarknote';
        const showComment   = schemaType === 'photowithcomment';
        const showRemark    = schemaType === 'documentwithexpirationandremarknote';

        try {
          const url = `${this.envService.siteUrl}/api/FileUpload/GetListOfAllDocumentsByContainerGuid/${encodeURIComponent(this.formCode)}/${encodeURIComponent(containerGuid)}`;
          const res: any = await firstValueFrom(this.http.get<any>(url, { headers }));

          // Normalise keys to camelCase and filter to this column
          const allFiles: any[] = Array.isArray(res?.apiData) ? res.apiData : [];
          const files = allFiles
            .map((f: any) => {
              const obj: any = {};
              Object.keys(f).forEach(key => { obj[key.charAt(0).toLowerCase() + key.slice(1)] = f[key]; });
              return obj;
            })
            .filter((f: any) => String(f.fileUploadColumnName ?? '').toLowerCase() === col.toLowerCase());

          if (!files.length) continue;

          // Table header - only schema-appropriate columns
          let thHtml = `<th style="padding:8px 12px;background:#1e3a5f;color:#ffffff;font-size:11px;font-weight:700;text-align:left;letter-spacing:0.5px;text-transform:uppercase">File Name</th>`;
          if (showExpiry)  thHtml += `<th style="padding:8px 12px;background:#1e3a5f;color:#ffffff;font-size:11px;font-weight:700;text-align:left;letter-spacing:0.5px;text-transform:uppercase;white-space:nowrap">Expiration Period</th>`;
          if (showComment) thHtml += `<th style="padding:8px 12px;background:#1e3a5f;color:#ffffff;font-size:11px;font-weight:700;text-align:left;letter-spacing:0.5px;text-transform:uppercase">File Comment</th>`;
          if (showRemark)  thHtml += `<th style="padding:8px 12px;background:#1e3a5f;color:#ffffff;font-size:11px;font-weight:700;text-align:left;letter-spacing:0.5px;text-transform:uppercase">Remark / Note</th>`;

          // Table body rows
          const fileTableRows = files.map((f: any, idx: number) => {
            const bg      = idx % 2 === 0 ? '#ffffff' : '#f0f4ff';
            const link    = this.getDocumentDownloadLink(f);
            const name    = f.originalFileName || 'Document';
            const fromStr = f.fromDate ? new Date(f.fromDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
            const toStr   = f.toDate   ? new Date(f.toDate).toLocaleDateString('en-GB',   { day: '2-digit', month: 'short', year: 'numeric' }) : '';
            const comment = String(f.fileComment ?? '').trim();
            const remark  = String(f.remarkNote ?? f.remark_note ?? '').trim();

            const fileNameCell = link
              ? `<td style="padding:9px 12px;border-bottom:1px solid #e2e8f0;vertical-align:top;background:${bg}"><a href="${link}" style="color:#2563eb;text-decoration:none;font-weight:700;font-size:13px">${name}</a></td>`
              : `<td style="padding:9px 12px;border-bottom:1px solid #e2e8f0;vertical-align:top;background:${bg};font-weight:700;font-size:13px;color:#1e3a5f">${name}</td>`;

            let rowHtml = fileNameCell;

            if (showExpiry) {
              const expiryCell = (fromStr || toStr)
                ? `<span style="font-size:12px;color:#374151;white-space:nowrap">
                     <span style="display:inline-block;background:#dbeafe;color:#1d4ed8;border-radius:3px;padding:1px 6px;font-size:11px;font-weight:700">From</span>&nbsp;${fromStr || '-'}
                     &nbsp;<span style="display:inline-block;background:#fee2e2;color:#b91c1c;border-radius:3px;padding:1px 6px;font-size:11px;font-weight:700">To</span>&nbsp;${toStr || '-'}
                   </span>`
                : `<span style="color:#9ca3af;font-size:12px">-</span>`;
              rowHtml += `<td style="padding:9px 12px;border-bottom:1px solid #e2e8f0;vertical-align:top;background:${bg}">${expiryCell}</td>`;
            }

            if (showComment) {
              rowHtml += `<td style="padding:9px 12px;border-bottom:1px solid #e2e8f0;vertical-align:top;font-size:12px;color:#374151;background:${bg}">${comment || '<span style="color:#9ca3af">-</span>'}</td>`;
            }

            if (showRemark) {
              rowHtml += `<td style="padding:9px 12px;border-bottom:1px solid #e2e8f0;vertical-align:top;font-size:12px;color:#374151;background:${bg}">${remark || '<span style="color:#9ca3af">-</span>'}</td>`;
            }

            return `<tr>${rowHtml}</tr>`;
          }).join('');

          docSectionHtmlParts.push(`
            ${sectionHeading(schemaLabel, schemaType)}
            <tr><td>
              <table width="100%" cellpadding="0" cellspacing="0" style="border-radius:6px;overflow:hidden;border:1px solid #e2e8f0">
                <thead><tr>${thHtml}</tr></thead>
                <tbody>${fileTableRows}</tbody>
              </table>
            </td></tr>`);
        } catch (err) {
          console.warn('[emailRecord] Could not load documents for column:', col, err);
        }
      }
    }

    const docSectionsHtml = docSectionHtmlParts.length
      ? `<table width="100%" cellpadding="0" cellspacing="0">${docSectionHtmlParts.join('')}</table>`
      : '';

    const matrixSectionHtmlParts = matrixCols.map(col => {
      const label = this.getColumnLabel(col);
      const raw = String(row[col] ?? '');
      const matrixHtml = raw.trim()
        ? this.matrixJsonToHtmlTable(raw)
        : '<span style="color:#9ca3af">-</span>';

      return `
        ${sectionHeading(label, 'matrix')}
        <tr><td>
          <table width="100%" cellpadding="0" cellspacing="0" style="border-radius:6px;overflow:hidden;border:1px solid #e2e8f0">
            <thead>
              <tr>
                <th style="padding:8px 12px;background:#1e3a5f;color:#ffffff;font-size:11px;font-weight:700;text-align:left;letter-spacing:0.5px;text-transform:uppercase">Matrix Values</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="padding:9px 12px;border-bottom:1px solid #e2e8f0;vertical-align:top;background:#ffffff">${matrixHtml}</td>
              </tr>
            </tbody>
          </table>
        </td></tr>`;
    });

    const matrixSectionsHtml = matrixSectionHtmlParts.length
      ? `<table width="100%" cellpadding="0" cellspacing="0">${matrixSectionHtmlParts.join('')}</table>`
      : '';

    const signatureSectionHtmlParts = signatureCols.map(col => {
      const label = this.getColumnLabel(col);
      const sigHtml = this.signatureValueToHtml(String(row[col] ?? ''));

      return `
        ${sectionHeading(label, 'signature')}
        <tr><td>
          <table width="100%" cellpadding="0" cellspacing="0" style="border-radius:6px;overflow:hidden;border:1px solid #e2e8f0">
            <thead>
              <tr>
                <th style="padding:8px 12px;background:#1e3a5f;color:#ffffff;font-size:11px;font-weight:700;text-align:left;letter-spacing:0.5px;text-transform:uppercase">Signature Preview</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="padding:9px 12px;border-bottom:1px solid #e2e8f0;vertical-align:top;background:#ffffff">${sigHtml}</td>
              </tr>
            </tbody>
          </table>
        </td></tr>`;
    });

    const signatureSectionsHtml = signatureSectionHtmlParts.length
      ? `<table width="100%" cellpadding="0" cellspacing="0">${signatureSectionHtmlParts.join('')}</table>`
      : '';

    return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:32px 16px">
    <tr><td align="center">
      <table width="640" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:10px;overflow:hidden;box-shadow:0 4px 16px rgba(0,0,0,0.10);max-width:640px">

        <!-- Header -->
        <tr><td style="background:#1e3a5f;padding:28px 32px">
          <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;letter-spacing:-0.3px">${this.formTitle}</h1>
          <p style="margin:6px 0 0;color:rgba(255,255,255,0.72);font-size:13px">Record Details &nbsp;&middot;&nbsp; ${today}</p>
        </td></tr>

        <!-- Body -->
        <tr><td style="padding:28px 32px">

          <!-- Record Information section heading -->
          <table width="100%" cellpadding="0" cellspacing="0">
            ${sectionHeading('Record Information', '')}
            <tr><td>
              <!-- Record Fields -->
              <table width="100%" cellpadding="0" cellspacing="0" style="border-radius:6px;overflow:hidden;border:1px solid #e2e8f0">
                ${fieldRows}
              </table>
            </td></tr>
          </table>

          <!-- Document Sections -->
          ${docSectionsHtml}

          <!-- Matrix Sections -->
          ${matrixSectionsHtml}

          <!-- Signature Sections -->
          ${signatureSectionsHtml}

        </td></tr>

        <!-- Footer -->
        <tr><td style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:16px 32px;text-align:center">
          <p style="margin:0;font-size:11px;color:#94a3b8">This is an automated email generated by <strong style="color:#64748b">LiveGen Form Engine</strong>. Please do not reply to this email.</p>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body></html>`;
  }

  private getEmailFieldDisplayHtml(columnName: string, value: any): string {
    if (value === null || value === undefined || String(value).trim() === '') {
      return '<span style="color:#9ca3af">-</span>';
    }

    if (this.isOptionLabelColumn(columnName)) {
      const resolved = this.getOptionDisplayText(columnName, value);
      if (resolved === '-' || String(resolved).trim() === '') {
        return '<span style="color:#9ca3af">-</span>';
      }
      return this.escapeHtml(String(resolved));
    }

    if (this.isMatrixColumn(columnName)) {
      return this.matrixJsonToHtmlTable(String(value ?? ''));
    }

    if (this.isSignatureColumn(columnName)) {
      return this.signatureValueToHtml(String(value ?? ''));
    }

    return this.escapeHtml(String(value)).replace(/\n/g, '<br>');
  }

  openEmailPreview(): void {
    const html = this.emailForm.get('emailBody')?.value || this.emailReport;
    if (!html) return;
    const blob = new Blob([html], { type: 'text/html' });
    const url  = URL.createObjectURL(blob);
    const win  = window.open(url, '_blank');
    // Revoke the object URL after the tab has loaded to free memory
    if (win) { win.addEventListener('load', () => URL.revokeObjectURL(url)); }
  }

  async emailRecordMethod() {
    const { toEmail, ccEmail, bccEmail, subject } = this.emailForm.value;
    if (!toEmail) { this.toastr.showError('Please enter a To email address.'); return; }

    const payload = {
      ToEmail: toEmail,
      EmailCC: ccEmail || '',
      EmailBCC: bccEmail || '',
      Subject: subject || this.emailReportSubject,
      Body: this.emailForm.get('emailBody')?.value || this.emailReport,
      FormName: this.dataSaveTableName,
      FormCode: this.formCode,
      EmailType: 'Record Sharing',
      UserEmail: localStorage.getItem('userEmail') || '',
    };

    try {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/Email/CreateEmail`;
      this.http.post<any>(url, payload, { headers }).subscribe({
        next: (data: any) => {
          if (data?.apiData?.toString().toLowerCase().includes('success')) {
            this.toastr.showSuccess(data.apiData.toString());
            this.isReportFormVisible = false;
          } else {
            this.toastr.showError(data?.apiData?.toString() || 'Email sending failed.');
          }
        },
        error: (err) => {
          console.error('HTTP Error:', err);
          this.toastr.showError('Failed to send email. Please try again.');
        }
      });
    } catch (error) {
      console.error('Error sending email:', error);
      this.toastr.showError('Failed to send email.');
    }
  }

  async generateQR(row: any) {
    this.openShareLikePopup(row, true, this.formDesignCSS?.qrButtonCaption || 'Generate QR Code');
  }

  async DownloadGeneratedQRCode() {
    const img = document.querySelector('#qrDownload img') as HTMLImageElement;
    if (!img) { this.toastr.showInfo('QR image not found.'); return; }
    try {
      const response = await fetch(img.src);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `QR_${this.formCode}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
    } catch {
      this.toastr.showInfo('Failed to download QR code. Please try again.');
    }
  }

  get qrImageUrl(): string {
    if (!this.myAngularxQrCode) return '';
    return `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(this.myAngularxQrCode)}`;
  }

  get mobileQrImageUrl(): string {
    if (!this.qrCodeUrl) return '';
    return `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(this.qrCodeUrl)}`;
  }

  //                                                               
  // Export helpers
  //                                                               

  private _exportRow: any = null;
  private _exportFileLinksMap = new Map<string, { name: string; link: string }[]>();

  /** Fetches uploaded file lists for every file-upload column in every row and returns a lookup map. */
  private async fetchFileLinksMap(data: any[]): Promise<Map<string, { name: string; link: string; fromDate: string; toDate: string; fileComment: string; remarkNote: string }[]>> {
    const map = new Map<string, { name: string; link: string; fromDate: string; toDate: string; fileComment: string; remarkNote: string }[]>();
    if (!this.fileUploadColumns.size || !data.length) return map;

    const fileCols = Object.keys(data[0]).filter(k => !k.startsWith('_') && this.isFileUploadColumn(k));
    if (!fileCols.length) return map;

    const headers = this.authService.getJwtToken();
    const formName = this.dataSaveTableName || this.formCode;

    const promises: Promise<void>[] = [];
    for (const row of data) {
      const rowRecordId = row[this.recordIdKey];
      for (const col of fileCols) {
        if (!this.hasFileReference(row[col])) continue;
        const key = `${rowRecordId}__${col.toLowerCase()}`;
        if (map.has(key)) continue;
        const url = `${this.envService.siteUrl}/api/FileUpload/GetUploadedFileListUsingRecordIdAndColumnName/${encodeURIComponent(this.formCode)}/${encodeURIComponent(formName)}/${encodeURIComponent(String(rowRecordId))}/${encodeURIComponent(col)}`;
        promises.push(
          firstValueFrom(this.http.get<any>(url, { headers })).then(res => {
            const files = (res?.apiData || []).map((f: any) => ({
              name: this.getDocumentName(f),
              link: this.getDocumentDownloadLink(f),
              fromDate:    String(f.fromDate    ?? f.FromDate    ?? ''),
              toDate:      String(f.toDate      ?? f.ToDate      ?? ''),
              fileComment: String(f.fileComment ?? f.FileComment ?? ''),
              remarkNote:  String(f.remarkNote  ?? f.RemarkNote  ?? f.remark_note ?? '')
            }));
            map.set(key, files);
          }).catch(() => { map.set(key, []); })
        );
      }
    }
    await Promise.all(promises);
    return map;
  }

  //                                                               
  // Matrix rendering helpers
  //                                                               

  private escapeHtml(value: string): string {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  private signatureValueToHtml(value: string): string {
    const v = String(value ?? '').trim();
    if (!v) return '<span style="color:#9ca3af">-</span>';

    const isDataImage = /^data:image\/[a-zA-Z0-9.+-]+;base64,/.test(v);
    const isImageUrl = /^https?:\/\/.+\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i.test(v);

    if (isDataImage || isImageUrl) {
      const src = this.escapeHtml(v);
      return `<img src="${src}" alt="Signature" style="max-width:260px;max-height:90px;object-fit:contain;border:1px solid #d1d5db;background:#ffffff;border-radius:4px;padding:2px" />`;
    }

    return `<span style="color:#64748b;font-size:12px">${this.escapeHtml(v)}</span>`;
  }

  /** Converts matrix JSON `{colHeaders, data}` into an HTML table string. */
  private matrixJsonToHtmlTable(jsonValue: string): string {
    if (!jsonValue) return '';
    try {
      const parsed = JSON.parse(jsonValue);
      const headers: string[] = parsed.colHeaders || [];
      const rows: string[][] = parsed.data || [];
      if (!headers.length && !rows.length) return this.escapeHtml(jsonValue);
      let html = `<table style="border-collapse:collapse;font-size:12px;width:100%;margin-top:4px">`;
      if (headers.length) {
        html += `<thead><tr>${headers.map(h =>
          `<th style="background:#1e3a5f;color:#fff;padding:4px 8px;border:1px solid #999;white-space:nowrap;font-weight:600">${this.escapeHtml(String(h ?? ''))}</th>`
        ).join('')}</tr></thead>`;
      }
      html += `<tbody>`;
      rows.forEach((row, ri) => {
        const bg = ri % 2 === 0 ? '#f9f9f9' : '#ffffff';
        html += `<tr style="background:${bg}">${row.map(cell =>
          `<td style="padding:3px 8px;border:1px solid #ccc">${this.escapeHtml(String(cell ?? ''))}</td>`
        ).join('')}</tr>`;
      });
      html += `</tbody></table>`;
      return html;
    } catch {
      return this.escapeHtml(jsonValue);
    }
  }

  /** Converts matrix JSON `{colHeaders, data}` into pipe-separated plain text. Used in CSV. */
  private matrixJsonToPlainText(jsonValue: string): string {
    if (!jsonValue) return '';
    try {
      const parsed = JSON.parse(jsonValue);
      const headers: string[] = parsed.colHeaders || [];
      const rows: string[][] = parsed.data || [];
      if (!headers.length && !rows.length) return jsonValue;
      const lines: string[] = [];
      if (headers.length) lines.push(headers.join(' | '));
      rows.forEach(row => lines.push(row.map(c => c ?? '').join(' | ')));
      return lines.join('\n');
    } catch {
      return jsonValue;
    }
  }

  /** Returns HTML anchor tags for file columns; plain value otherwise. Used in popups (innerHTML). */
  private resolveFileLinksHtml(map: Map<string, any[]>, row: any, col: string): string {
    if (this.isOptionLabelColumn(col)) { const t = this.getOptionDisplayText(col, row[col]); return t === '\u2014' ? '' : t; }
    if (!this.isFileUploadColumn(col) || !this.hasFileReference(row[col])) return String(row[col] ?? '');
    const key = `${row[this.recordIdKey]}__${col.toLowerCase()}`;
    const files = map.get(key) || [];
    if (!files.length) return String(row[col] ?? '');
    return files.map(f => `<a href="${f.link}" target="_blank" style="color:#2563eb;text-decoration:underline">${f.name}</a>`).join(', ');
  }

  /** Returns plain-text URLs for file columns; plain value otherwise. Used in CSV/RTF. */
  private resolveFileLinksText(map: Map<string, any[]>, row: any, col: string): string {
    if (this.isOptionLabelColumn(col)) { const t = this.getOptionDisplayText(col, row[col]); return t === '\u2014' ? '' : t; }
    if (!this.isFileUploadColumn(col) || !this.hasFileReference(row[col])) return String(row[col] ?? '');
    const key = `${row[this.recordIdKey]}__${col.toLowerCase()}`;
    const files = map.get(key) || [];
    if (!files.length) return String(row[col] ?? '');
    return files.map(f => f.link).join(', ');
  }

  /**
   * Returns rich HTML for file columns including expiry / comment / remark
   * based on the schema control type. Used in Excel popup and Word export.
   */
  private resolveFileLinksHtmlWithDetails(map: Map<string, any[]>, row: any, col: string): string {
    if (this.isOptionLabelColumn(col)) { const t = this.getOptionDisplayText(col, row[col]); return t === '\u2014' ? '' : t; }
    if (this.isMatrixColumn(col)) return this.matrixJsonToHtmlTable(String(row[col] ?? ''));
    if (this.isSignatureColumn(col)) return this.signatureValueToHtml(String(row[col] ?? ''));
    if (!this.isFileUploadColumn(col) || !this.hasFileReference(row[col])) return String(row[col] ?? '');
    const key = `${row[this.recordIdKey]}__${col.toLowerCase()}`;
    const files = map.get(key) || [];
    if (!files.length) return String(row[col] ?? '');

    const schema     = this.fileUploadFieldMap.get(col.toLowerCase());
    const schemaType = schema?.type || 'file';
    const showExpiry   = schemaType === 'documentwithexpiration' || schemaType === 'documentwithexpirationandremarknote';
    const showComment  = schemaType === 'photowithcomment';
    const showRemark   = schemaType === 'documentwithexpirationandremarknote';

    return files.map(f => {
      const link = f.link
        ? `<a href="${f.link}" target="_blank" style="color:#2563eb;text-decoration:underline;font-weight:600">${f.name}</a>`
        : `<span style="font-weight:600">${f.name}</span>`;

      const extras: string[] = [];
      if (showExpiry) {
        const from = f.fromDate ? new Date(f.fromDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';
        const to   = f.toDate   ? new Date(f.toDate).toLocaleDateString('en-GB',   { day: '2-digit', month: 'short', year: 'numeric' }) : '-';
        extras.push(`<span style="font-size:11px;color:#555"><b>From:</b> ${from} &nbsp; <b>To:</b> ${to}</span>`);
      }
      if (showComment && f.fileComment.trim()) {
        extras.push(`<span style="font-size:11px;color:#555"><b>Comment:</b> ${f.fileComment}</span>`);
      }
      if (showRemark && f.remarkNote.trim()) {
        extras.push(`<span style="font-size:11px;color:#555"><b>Remark:</b> ${f.remarkNote}</span>`);
      }
      return extras.length
        ? `<div>${link}<br>${extras.join(' &nbsp;|&nbsp; ')}</div>`
        : `<div>${link}</div>`;
    }).join('');
  }

  /**
   * Returns plain-text for file columns including expiry / comment / remark
   * based on the schema control type. Used in CSV and RTF export.
   */
  private resolveFileLinksTextWithDetails(map: Map<string, any[]>, row: any, col: string): string {
    if (this.isOptionLabelColumn(col)) { const t = this.getOptionDisplayText(col, row[col]); return t === '\u2014' ? '' : t; }
    if (this.isMatrixColumn(col)) return this.matrixJsonToPlainText(String(row[col] ?? ''));
    if (!this.isFileUploadColumn(col) || !this.hasFileReference(row[col])) return String(row[col] ?? '');
    const key = `${row[this.recordIdKey]}__${col.toLowerCase()}`;
    const files = map.get(key) || [];
    if (!files.length) return String(row[col] ?? '');

    const schema     = this.fileUploadFieldMap.get(col.toLowerCase());
    const schemaType = schema?.type || 'file';
    const showExpiry   = schemaType === 'documentwithexpiration' || schemaType === 'documentwithexpirationandremarknote';
    const showComment  = schemaType === 'photowithcomment';
    const showRemark   = schemaType === 'documentwithexpirationandremarknote';

    return files.map(f => {
      const parts: string[] = [f.name];
      if (showExpiry) {
        const from = f.fromDate ? new Date(f.fromDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';
        const to   = f.toDate   ? new Date(f.toDate).toLocaleDateString('en-GB',   { day: '2-digit', month: 'short', year: 'numeric' }) : '-';
        parts.push(`From: ${from} | To: ${to}`);
      }
      if (showComment && f.fileComment.trim()) parts.push(`Comment: ${f.fileComment}`);
      if (showRemark  && f.remarkNote.trim())  parts.push(`Remark: ${f.remarkNote}`);
      return parts.join(' | ');
    }).join('; ');
  }

  async exportCurrentRecords() {
    let data: any[];
    if (this.exportType === 'Selected Records') {
      data = this.selectedRows;
      if (!data.length) { this.toastr.showWarning('No rows selected. Please check the rows you want to export.'); return; }
    } else {
      data = this.filteredData;
    }
    this.isProcessing = true;
    this.exportProgressMessage = 'Exporting records, please wait...';
    try {
      const map = await this.fetchFileLinksMap(data);
      this.doExportToCSV(data, map);
    } finally {
      this.isProcessing = false;
      this.exportProgressMessage = '';
    }
  }

  async exportToExcel(row?: any) {
    this._resetPopupFlags();
    this.excelButton = true;
    this.operationModeTitle = this.formDesignCSS?.excelButtonCaption || 'Export To Excel';
    const data = row ? [row] : this.selectedRows.length ? this.selectedRows : this.filteredData;
    this._exportRow = row ?? null;
    this.isProcessing = true;
    this.exportProgressMessage = 'Preparing Excel export, please wait...';
    try {
      this._exportFileLinksMap = await this.fetchFileLinksMap(data);
    } finally {
      this.isProcessing = false;
      this.exportProgressMessage = '';
    }
    this.excelReport = data.length
      ? Object.entries(data[0])
          .filter(([k]) => !k.startsWith('_'))
          .map(([k]) => ({ gridLabel: this.getColumnLabel(k), value: this.resolveFileLinksHtmlWithDetails(this._exportFileLinksMap, data[0], k) }))
      : [];
    this.isReportFormVisible = true;
    this.closeMenu();
  }

  exportToExcelMethod() {
    const data = this._exportRow ? [this._exportRow] : this.selectedRows.length ? this.selectedRows : this.filteredData;
    this.doExportToCSV(data, this._exportFileLinksMap);
    this.isReportFormVisible = false;
  }

  doExportToCSV(data: any[], fileLinksMap?: Map<string, any[]>) {
    if (!data.length) { this.toastr.showWarning('No data to export.'); return; }
    const map = fileLinksMap || new Map();
    const cols = this.visibleColumns;
    const headers = cols
      .map(column => `"${this.getColumnLabel(column).replace(/"/g, '""')}"`)
      .join(',');
    const rows = [headers];
    data.forEach(r => rows.push(cols.map(c => `"${this.resolveFileLinksTextWithDetails(map, r, c).replace(/"/g, '""')}"`).join(',')));
    this.downloadFile(rows.join('\r\n'), `${this.formTitle || 'export'}.csv`, 'text/csv');
  }

  exportToWord(row?: any) {
    this._resetPopupFlags();
    this.wordButton = true;
    this.operationModeTitle = this.formDesignCSS?.wordButtonCaption || 'Export To Word';
    this._exportRow = row ?? null;
    this.isReportFormVisible = true;
    this.closeMenu();
  }

  async exportToWordMethod() {
    const data = this._exportRow ? [this._exportRow] : this.selectedRows.length ? this.selectedRows : this.filteredData;
    if (!data.length) { this.toastr.showWarning('No data to export.'); return; }
    const map = await this.fetchFileLinksMap(data);
    const cols = this.visibleColumns;
    const matrixCols = cols.filter(c => this.isMatrixColumn(c));
    const nonMatrixCols = cols.filter(c => !this.isMatrixColumn(c));

    let html = `<html xmlns:o='urn:schemas-microsoft-com:office:office'><head><meta charset='utf-8'></head><body>`;
    html += `<h2>${this.formTitle}</h2>`;

    //    Main record table (non-matrix columns only)                            
    html += `<table border="1" style="border-collapse:collapse;width:100%">`;
    html += `<tr>${nonMatrixCols.map(c => `<th style="background:#111827;color:#fff;padding:6px">${this.getColumnLabel(c)}</th>`).join('')}</tr>`;
    data.forEach(r => {
      html += `<tr>${nonMatrixCols.map(c => `<td style="padding:5px;vertical-align:top">${this.resolveFileLinksHtmlWithDetails(map, r, c)}</td>`).join('')}</tr>`;
    });
    html += `</table>`;

    //    Separate matrix tables (one per matrix column, per record)             
    if (matrixCols.length) {
      data.forEach(r => {
        matrixCols.forEach(c => {
          const rawVal = String(r[c] ?? '');
          if (!rawVal) return;
          html += `<br><h3 style="margin-top:20px;color:#1e3a5f">${this.getColumnLabel(c)}</h3>`;
          html += this.matrixJsonToHtmlTable(rawVal);
        });
      });
    }

    html += `</body></html>`;
    this.downloadFile(html, `${this.formTitle || 'export'}.doc`, 'application/msword');
    this.isReportFormVisible = false;
  }

  async exportToRTF(row?: any) {
    const data = row ? [row] : this.selectedRows.length ? this.selectedRows : this.filteredData;
    if (!data.length) { this.toastr.showWarning('No data to export.'); return; }
    this.isProcessing = true;
    this.exportProgressMessage = 'Exporting to RTF, please wait...';
    try {
      const map = await this.fetchFileLinksMap(data);
      const cols = this.visibleColumns;
      let rtf = '{\\rtf1\\ansi\\deff0\n';
      rtf += `{\\b \\fs28 ${this.formTitle}\\par}\n`;
      data.forEach(r => {
        cols.forEach(c => { rtf += `{\\b ${this.getColumnLabel(c)}:} ${this.resolveFileLinksTextWithDetails(map, r, c)}\\par\n`; });
        rtf += '\\par\n';
      });
      rtf += '}';
      this.downloadFile(rtf, `${this.formTitle || 'export'}.rtf`, 'application/rtf');
    } finally {
      this.isProcessing = false;
      this.exportProgressMessage = '';
      this.closeMenu();
    }
  }

  async exportToImage(row?: any): Promise<void> {
    const data = row ? [row] : this.selectedRows.length ? this.selectedRows : this.filteredData;
    if (!data.length) { this.toastr.showWarning('No data to export.'); return; }

    this.isExportingImage = true;
    this.exportProgressMessage = 'Exporting to image, please wait...';

    // API accepts a single record - loop if multiple rows selected
    const headers = this.authService.getJwtToken();
    const url = `${this.envService.siteUrl}/api/Report/ExportToImage`;

    try {
      for (const r of data) {
        const recordId = String(r[this.recordIdKey] ?? '');
        if (!recordId) continue;

        const payload = {
          FormCode: this.formCode,
          FormName: this.dataSaveTableName || this.formCode,
          RecordId: recordId,
          UserEmail: localStorage.getItem('userEmail') || '',
        };

        try {
          const blob = await firstValueFrom(
            this.http.post(url, payload, { headers, responseType: 'blob' })
          ) as Blob;

          const mimeType = blob.type || 'application/octet-stream';
          const extMap: Record<string, string> = {
            'image/png': 'png', 'image/jpeg': 'jpg', 'image/jpg': 'jpg',
            'image/gif': 'gif', 'application/zip': 'zip', 'application/pdf': 'pdf'
          };
          const ext = extMap[mimeType] || 'bin';
          const filename = `${this.dataSaveTableName || this.formCode}_${recordId}.${ext}`;

          const objectUrl = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = objectUrl;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.URL.revokeObjectURL(objectUrl);
        } catch (err: any) {
          console.error('[exportToImage] Error:', err);
          this.toastr.showError(`Export to image failed for record ${recordId}.`);
        }
      }
    } finally {
      this.isExportingImage = false;
      this.exportProgressMessage = '';
      this.closeMenu();
    }
  }

  sendToMobile(row: any) {
    this._resetPopupFlags();
    this.sendToMobileButton = true;
    this.operationModeTitle = this.formDesignCSS?.sendToMobileButtonCaption || 'Send To Mobile';
    this._activeMobileRow = row;
    const recordId = row[this.recordIdKey];
    this.qrCodeUrl = `${window.location.origin}/mobile-form?formCode=${encodeURIComponent(this.formCode)}&recordId=${encodeURIComponent(recordId)}`;
    this.jobInformation = '';
    this.jobNote = '';
    this.sendMobileJobUsingEmail = '';
    this.mobileJobProjectName = this.resolveLockFieldValueForRow(row);
    const defaultStartDate = this.datePipe.transform(new Date(), 'yyyy-MM-dd') || '';
    this.mobileJobStartDate = defaultStartDate;
    this.mobileJobEndDate = this.addDaysToDateString(defaultStartDate, 7);
    this.isReportFormVisible = true;
    this.closeMenu();
  }

  cloneToSelectedDate(row: any) {
    this._resetPopupFlags();
    this.cloneToSelectedDateButton = true;
    this.operationModeTitle = 'Clone to Selected Date';
    this._activeCloneRow = row;
    this.cloneSelectedDate = this.datePipe.transform(new Date(), 'yyyy-MM-dd') || '';
    this.isReportFormVisible = true;
    this.closeMenu();
  }

  async cloneRecordToSelectedDateFromEdit(): Promise<void> {
    if (!this.canInsertPermission) {
      this.denyOperation('You do not have permission to add records.');
      return;
    }
    if (!this.cloneSelectedDate) {
      this.toastr.showError('Please select a date.');
      return;
    }

    const sourceRecordId = this.editRecordId;
    if (!sourceRecordId) {
      this.toastr.showError('Unable to clone: source record ID is missing.');
      return;
    }

    try {
      this.isProcessing = true;
      this.exportProgressMessage = 'Cloning record, please wait...';

      const sourceRecord = await this.fetchRecord(sourceRecordId);
      if (!sourceRecord) {
        this.toastr.showError('Unable to load source record for cloning.');
        return;
      }

      const insertJson = this.buildCloneInsertJson(sourceRecord, this.cloneSelectedDate);
      if (!insertJson.length) {
        this.toastr.showError('No cloneable fields found in source record.');
        return;
      }

      const payload = {
        TableName: this.dataSaveTableName,
        Action: 'INSERT',
        RecordId: null,
        JsonData: JSON.stringify(insertJson),
        ClientCode: null,
        FormCode: this.formCode,
        UserEmail: localStorage.getItem('userEmail') || '',
        FromDate: this.cloneSelectedDate,
        ToDate: this.cloneSelectedDate,
      };

      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/FormOperations/ExecuteOperation`;
      const result = await firstValueFrom(this.http.post<any>(url, payload, { headers }));

      if (result?.[0]?.apiData?.Result?.toString().toLowerCase().includes('success')) {
        this.toastr.showSuccess(result[0].apiData.ResultMessage || 'Record cloned successfully.');
        this.closeModal();
        await this.loadGridData();
        this.cdr.detectChanges();
      } else {
        this.toastr.showError(result?.[0]?.apiData?.ResultMessage || 'Failed to clone record.');
      }
    } catch (err) {
      console.error('Clone to selected date failed:', err);
      this.toastr.showError('Failed to clone record to selected date.');
    } finally {
      this.isProcessing = false;
      this.exportProgressMessage = '';
    }
  }

  async cloneRecordToSelectedDate(): Promise<void> {
    if (!this.canInsertPermission) {
      this.denyOperation('You do not have permission to add records.');
      return;
    }
    if (!this.cloneSelectedDate) {
      this.toastr.showError('Please select a date.');
      return;
    }

    const sourceRow = this._activeCloneRow;
    const sourceRecordId = this.getRowRecordId(sourceRow);

    if (!sourceRecordId) {
      this.toastr.showError('Unable to clone: source record ID is missing.');
      return;
    }

    try {
      this.isProcessing = true;
      this.exportProgressMessage = 'Cloning record, please wait...';

      const sourceRecord = await this.fetchRecord(sourceRecordId);
      if (!sourceRecord) {
        this.toastr.showError('Unable to load source record for cloning.');
        return;
      }

      const insertJson = this.buildCloneInsertJson(sourceRecord, this.cloneSelectedDate);
      if (!insertJson.length) {
        this.toastr.showError('No cloneable fields found in source record.');
        return;
      }

      const payload = {
        TableName: this.dataSaveTableName,
        Action: 'INSERT',
        RecordId: null,
        JsonData: JSON.stringify(insertJson),
        ClientCode: null,
        FormCode: this.formCode,
        UserEmail: localStorage.getItem('userEmail') || '',
        FromDate: this.cloneSelectedDate,
        ToDate: this.cloneSelectedDate,
      };

      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/FormOperations/ExecuteOperation`;
      const result = await firstValueFrom(this.http.post<any>(url, payload, { headers }));

      if (result?.[0]?.apiData?.Result?.toString().toLowerCase().includes('success')) {
        this.toastr.showSuccess(result[0].apiData.ResultMessage || 'Record cloned successfully.');
        this.isReportFormVisible = false;
        this._resetPopupFlags();
        await this.loadGridData();
        this.cdr.detectChanges();
      } else {
        this.toastr.showError(result?.[0]?.apiData?.ResultMessage || 'Failed to clone record.');
      }
    } catch (err) {
      console.error('Clone to selected date failed:', err);
      this.toastr.showError('Failed to clone record to selected date.');
    } finally {
      this.isProcessing = false;
      this.exportProgressMessage = '';
    }
  }

  private buildCloneInsertJson(sourceRecord: any, selectedDate: string): Array<{ key: string; value: any }> {
    const fields = this.getSchemaFieldsForClone(this.schema);
    const excludedTypes = new Set<string>([
      ...Array.from(this.fileUploadControlTypes),
      ...Array.from(this.multiselectControlTypes),
      'section',
      'repeater',
      'repeatable-section',
      'matrix',
      'signature'
    ]);

    const entries: Array<{ key: string; value: any }> = [];

    for (const field of fields) {
      const fieldName = String(field?.name || '').trim();
      if (!fieldName) continue;

      const normalizedType = this.normalizeControlType(field?.type);
      if (excludedTypes.has(normalizedType)) continue;

      const currentValue = this.getRecordValueCaseInsensitive(sourceRecord, fieldName);
      const clonedValue = this.getCloneFieldValueByType(normalizedType, currentValue, selectedDate);

      entries.push({ key: fieldName, value: clonedValue });
    }

    return entries;
  }

  private getSchemaFieldsForClone(section: any): any[] {
    if (!section) return [];

    const fields: any[] = [];

    section.fields?.forEach((field: any) => {
      if (!field) return;

      const normalizedType = this.normalizeControlType(field.type);
      if ((normalizedType === 'section' || normalizedType === 'repeater' || normalizedType === 'repeatable-section') && field.fields?.length) {
        fields.push(...this.getSchemaFieldsForClone({ fields: field.fields }));
        return;
      }

      fields.push(field);
    });

    section.children?.forEach((child: any) => {
      fields.push(...this.getSchemaFieldsForClone(child));
    });

    return fields;
  }

  private getRecordValueCaseInsensitive(record: any, fieldName: string): any {
    if (!record || typeof record !== 'object') return null;

    const target = fieldName.toLowerCase();
    const key = Object.keys(record).find((k) => k.toLowerCase() === target);
    return key ? record[key] : null;
  }

  private getCloneFieldValueByType(normalizedType: string, currentValue: any, selectedDate: string): any {
    const dateTypes = new Set<string>(['date', 'date-picker', 'datepicker', 'mat-date-picker', 'matdatepicker']);
    if (dateTypes.has(normalizedType)) {
      return selectedDate;
    }

    if (normalizedType === 'daterange') {
      // Many forms store range as text/json; use a simple selected date fallback.
      return selectedDate;
    }

    return currentValue ?? null;
  }

  async JobSendToMobile() {
    if (!this.sendMobileJobUsingEmail) {
      this.toastr.showError('Please select a mobile user.');
      return;
    }

    if (!this.mobileJobStartDate || !this.mobileJobEndDate) {
      this.toastr.showError('Please select both start date and end date.');
      return;
    }

    if (!this.mobileJobProjectName.trim()) {
      this.toastr.showError('Project name is required.');
      return;
    }

    const startDate = new Date(this.mobileJobStartDate);
    const endDate = new Date(this.mobileJobEndDate);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      this.toastr.showError('Please select valid start and end dates.');
      return;
    }
    if (endDate < startDate) {
      this.toastr.showError('End date cannot be earlier than start date.');
      return;
    }

    const row = this._activeMobileRow;
    const recordId = this.getRowRecordId(row);
    if (!recordId) {
      this.toastr.showError('Unable to create mobile job: record ID is missing.');
      return;
    }

    const body = {
      FormName: this.dataSaveTableName || this.formCode,
      ProjectName: this.mobileJobProjectName.trim(),
      FormCode: this.formCode,
      RecordId: recordId,
      JobInformation: this.jobInformation,
      JobNote: this.jobNote,
      JobLink: this.qrCodeUrl,
      JobAssignedUser: this.sendMobileJobUsingEmail,
      CreatedBy: localStorage.getItem('userEmail') || '',
      FromDate: this.mobileJobStartDate,
      ToDate: this.mobileJobEndDate,
      JobSubmissionStartDate: this.mobileJobStartDate,
      JobSubmissionEndDate: this.mobileJobEndDate
    };

    return new Promise<void>((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/MobileUsers/InsertNewMobileJob`;
      this.http.post<any>(url, body, { headers }).subscribe({
        next: (data: any) => {
          if (data?.apiData?.[0]?.Result?.toLowerCase() === 'success') {
            this.toastr.showSuccess(data.apiData[0].ResultMessage);
            this.sendToMobileButton = false;
            this.isReportFormVisible = false;
            this.cdr.detectChanges();
            resolve();
          } else {
            this.toastr.showError(data?.apiData?.[0]?.ResultMessage || 'Failed to send job.');
            reject(data);
          }
        },
        error: (err) => {
          console.error('Error sending message', err);
          this.toastr.showError('Failed to send job to mobile.');
          reject(err);
        }
      });
    });
  }

  private resolveMobileJobDate(row: any): string {
    const candidates = [
      row?.CreatedDate,
      row?.createdDate,
      row?.created_date,
      row?.['Created Date'],
      row?.CreatedOn,
      row?.createdOn,
      row?.created_on,
      row?.['Created On']
    ];

    const raw = candidates.find((v) => v !== null && v !== undefined && String(v).trim() !== '');
    const parsed = raw ? new Date(raw) : null;
    if (parsed && !Number.isNaN(parsed.getTime())) {
      return this.datePipe.transform(parsed, 'yyyy-MM-dd') || '';
    }

    const fallback = this.datePipe.transform(new Date(), 'yyyy-MM-dd');
    return fallback || '';
  }

  private addDaysToDateString(baseDate: string, days: number): string {
    const parsed = new Date(baseDate);
    if (Number.isNaN(parsed.getTime())) {
      return this.datePipe.transform(new Date(), 'yyyy-MM-dd') || '';
    }
    parsed.setDate(parsed.getDate() + days);
    return this.datePipe.transform(parsed, 'yyyy-MM-dd') || '';
  }

  onMobileJobStartDateChange(): void {
    if (!this.mobileJobStartDate) return;
    this.mobileJobEndDate = this.addDaysToDateString(this.mobileJobStartDate, 7);
  }

  private resolveLockFieldValueForRow(row: any): string {
    const lockFieldName = this.findFirstLockFieldName(this.schema);
    if (!lockFieldName) return '';

    const value = this.getRecordValueCaseInsensitive(row, lockFieldName);
    return value === null || value === undefined ? '' : String(value).trim();
  }

  private findFirstLockFieldName(section: any): string {
    if (!section || typeof section !== 'object') return '';

    const fields = Array.isArray(section.fields) ? section.fields : [];
    for (const field of fields) {
      const isLocked = Boolean(field?.fieldLock ?? field?.fieldlock ?? field?.FieldLock ?? field?.isLocked ?? field?.islocked);
      if (isLocked) {
        const key = String(field?.name ?? field?.id ?? '').trim();
        if (key) return key;
      }

      const normalizedType = this.normalizeControlType(field?.type);
      if ((normalizedType === 'section' || normalizedType === 'repeater' || normalizedType === 'repeatable-section') && field?.fields?.length) {
        const nested = this.findFirstLockFieldName({ fields: field.fields });
        if (nested) return nested;
      }
    }

    const children = Array.isArray(section.children) ? section.children : [];
    for (const child of children) {
      const childLock = this.findFirstLockFieldName(child);
      if (childLock) return childLock;
    }

    return '';
  }

  copyQrLinkToClipboard() {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(this.qrCodeUrl).then(() => {
        this.toastr.showSuccess('Mobile job link copied to clipboard.');
      });
    } else {
      this.toastr.showInfo(`Link: ${this.qrCodeUrl}`);
    }
  }

  //                                                               
  // Delete Multiple Selected Rows
  //                                                               
  deleteSelectedRows() {
    if (!this.canDeletePermission) {
      this.denyOperation('You do not have permission to delete records.');
      return;
    }
    const rows = this.selectedRows;
    if (!rows.length) { this.toastr.showWarning('No rows selected.'); return; }
    this._resetPopupFlags();
    this.deleteMultiple = true;
    this.deleteButton = true;
    this.operationModeTitle = 'Delete Selected Records';
    this.isReportFormVisible = true;
  }

  deleteSelectedRecords() {
    if (!this.canDeletePermission) {
      this.denyOperation('You do not have permission to delete records.');
      return;
    }
    this.isReportFormVisible = false;
    this.confirmDeleteSelected();
  }

  confirmDeleteSelected() {
    if (!this.canDeletePermission) {
      this.denyOperation('You do not have permission to delete records.');
      return;
    }
    const rows = this.selectedRows;
    if (!rows.length) return;

    const total = rows.length;
    this.isProcessing = true;
    this.deleteTotalCount = 0;   // no per-record loop - hide progress bar
    this.deleteProgressCount = 0;
    this.exportProgressMessage = `Deleting ${total} record(s), please wait...`;

    const recordIds = rows.map(r => r[this.recordIdKey]).join(',');
    const payload = {
      TableName: this.dataSaveTableName,
      Action: 'DELETE',
      RecordId: recordIds,
      JsonData: null,
      ClientCode: null,
      FormCode: this.formCode,
      UserEmail: localStorage.getItem('userEmail') || '',
      FromDate: this.datePipe.transform(this.fromDate, 'yyyy-MM-dd'),
      ToDate: this.datePipe.transform(this.toDate, 'yyyy-MM-dd'),
    };
    const headers = this.authService.getJwtToken();
    const url = `${this.envService.siteUrl}/api/FormOperations/DeleteMultipleRecords`;

    this.http.post<any>(url, payload, { headers }).subscribe({
      next: (data) => {
        this.isProcessing = false;
        this.exportProgressMessage = '';
        const apiData = data?.[0]?.apiData;
        const msg = apiData?.ResultMessage || `${total} record(s) deleted.`;
        if (!String(apiData?.Result ?? '').toLowerCase().includes('success')) {
          this.toastr.showError(msg);
          return;
        }
        this.toastr.showSuccess(msg);
        this.showDeleteSelectedConfirm = false;
        this.selectAll = false;
        this.loadGridData();
      },
      error: (err) => {
        console.error('Bulk delete error:', err);
        this.isProcessing = false;
        this.exportProgressMessage = '';
        this.toastr.showError('Bulk delete failed. Please try again.');
      },
    });
  }

  cancelDeleteSelected() {
    this.showDeleteSelectedConfirm = false;
    this.isReportFormVisible = false;
  }

  generatePDF(row: any) {
    this._resetPopupFlags();
    this.pdfButton = true;
    this.operationModeTitle = this.formDesignCSS?.pdfButtonCaption || 'Generate PDF';
    this.closeMenu();
    this.isExportingPdf = true;
    this.exportProgressMessage = 'Generating PDF, please wait...';
    this.DownloadPDFReportFile(this.dataSaveTableName || this.formCode, row[this.recordIdKey])
      .then(() => { this.toastr.showSuccess('PDF generated successfully.'); })
      .catch(() => { this.toastr.showError('PDF generation failed.'); })
      .finally(() => { this.isExportingPdf = false; this.exportProgressMessage = ''; });
  }



  downloadFile(content: string, filename: string, mimeType: string) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  //                                                               
  // Pagination
  //                                                               
  goToPage(page: number) {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
      void this.loadWorkflowStatuses();
    }
  }

  onPageSizeChange() {
    this.currentPage = 1;
    void this.loadWorkflowStatuses();
  }

  minVal(a: number, b: number): number {
    return Math.min(a, b);
  }

  ngOnDestroy() {
    this.closeDocumentPreview();
    this.destroy$.next();
    this.destroy$.complete();
    this.pageTitle.clearTitle();
  }


  //--------------------------------------  Get Report Data API --------------------------------

  async DownloadPDFReportFile(formName: string, recordId: string): Promise<any> {    const payload = {
      formCode: this.formCode,
      tableName: formName,
      recordId: recordId,
      userEmail: localStorage.getItem('userEmail') || '',
      fromDate: this.datePipe.transform(this.fromDate, 'yyyy-MM-dd'),
      toDate: this.datePipe.transform(this.toDate, 'yyyy-MM-dd'),
    };

    return new Promise((response, error) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/Report/ExportToPDF`;
      this.http.post<any[]>(url, payload, { headers, responseType: 'blob' as 'json' }).subscribe({
        next: (data: any) => {
          const blob = new Blob([data], { type: 'application/pdf' });
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${formName + '_' + recordId}.pdf`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          window.URL.revokeObjectURL(url);
          response(data);
        },
        error: (err) => {
          console.error('Error fetching record data', err);
          error(err);
        }

      });
    });
  }


}
