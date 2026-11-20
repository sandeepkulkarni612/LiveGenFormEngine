import { ChangeDetectorRef, Component, OnInit, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, FormsModule, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { PageTitleService } from '../../../services/PageTitle.service';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../../services/AuthService';
import { EnvService } from '../../../services/EnvService';
import { ToastrNotificationService } from '../../../services/ToastrNotification.service';
import { FormCSSService } from '../../../services/FormCSS.service';
import { CommonDataUpdateService } from '../../../services/CommonDataUpdate.service';
import { FormFieldSettingService } from '../../../services/FormFieldSetting.service';
import { MobileUsersService } from '../../../services/MobileUsers.service';
import { AddSpaceAfterCapitalPipe } from '../../../pipe/add-space-after-capital.pipe';
import { RoleService } from '../../../services/Role.service';

const formControlList: any = {
  FirstName: { value: '', required: true, regexPattern: '^[a-zA-Z\\s]+$' },
  LastName:  { value: '', required: true, regexPattern: '^[a-zA-Z\\s]+$' },
  Email:     { value: '', required: true, regexPattern: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$' },
  MobileNumber: { value: '', regexPattern: '^\\+?[\\d\\s\\-()]{7,15}$' },
  //Password:  { value: '', required: true, regexPattern: '^.{6,}$' },
  UserActive: { value: true, options: [{ value: true, label: 'Active' }, { value: false, label: 'Inactive' }] },
  LicenseCode: { value: '' },
  QrSecrateKey: { value: '' },
  LicenseRegisterDate: { value: '', minDate: '2020-01-01' },
  LicenseExpiryDate:   { value: '', minDate: '2020-01-01' },
};

@Component({
  selector: 'app-mobile-user-registration',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, MatIconModule, AddSpaceAfterCapitalPipe],
  template: `
<div class="w-full px-2" *ngIf="!showModel">
    <div class="flex justify-between items-center mb-4 mr-4">
        <!-- Email Filter -->
        <div class="flex items-center space-x-2 ml-4 mt-3">
            <label for="emailFilter" class="text-gray-700 font-medium">Filter by Email:</label>
            <input id="emailFilter" type="text" [(ngModel)]="emailFilter" (ngModelChange)="applyEmailFilter()"
                placeholder="Enter email to filter..."
                class="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm" />
            <button *ngIf="emailFilter" (click)="clearEmailFilter()"
                class="px-3 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition"
                title="Clear filter">
                Clear
            </button>
        </div>

        <div class="flex items-center gap-2 mt-4">
          <button (click)="loadMobileUsersList()"
            class="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-full">
            Refresh
          </button>
          <button *ngIf="canInsertPermission" (click)="openPopup('New', null)"
            class="bg-green-500 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-full">
            {{titleHeader}}
          </button>
        </div>
    </div>
    <div class="bg-white shadow-md overflow-hidden rounded-md">
        <div class="overflow-y-auto max-h-[76vh]" style="scrollbar-width: thin;">
            <table class="min-w-full bg-white text-start overflow-y-auto text-nowrap">
                <thead class="bg-[#3f4d67] text-white sticky top-0 z-10">
                    <tr>
                        <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">
                            Sr No.
                        </th>
                        <ng-container *ngFor="let column of displayedColumns; let i = index">
                          <th *ngIf="column !== 'RecordId' && column !== 'CreatedBy' && column !== 'CreatedDate' && column !== 'createdBy' && column !== 'createdDate' && column !== 'created_by' && column !== 'created_date'"
                                class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">
                                {{ column | addSpaceAfterCapital }}
                            </th>
                        </ng-container>
                        <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">
                          Created By
                        </th>
                        <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">
                          Created Date
                        </th>
                        <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">
                            Actions
                        </th>
                    </tr>
                </thead>
                <tbody>
                    <tr *ngFor="let row of mergedTableData;let i = index" class="hover:bg-gray-200 text-nowrap">
                        <td class="px-4 py-2 border-b border-gray-300 nowrap w-48">
                            {{ i+1 }}
                        </td>
                        <ng-container *ngFor="let column of displayedColumns">
                            <!-- Email column with rowspan -->
                            <td *ngIf="column !== 'RecordId' && column !== 'CreatedBy' && column !== 'CreatedDate' && column !== 'createdBy' && column !== 'createdDate' && column !== 'created_by' && column !== 'created_date' && (column === 'UserEmail' || column === 'Email' || column === 'email')"
                                [attr.rowspan]="row._isFirstInGroup ? row._groupSize : null"
                                [class.hidden]="!row._isFirstInGroup"
                                class="px-4 py-2 border-b border-gray-300 nowrap bg-blue-50 font-semibold">
                                {{ row[column] }}
                            </td>

                            <!-- Other columns without rowspan -->
                            <td *ngIf="column !== 'RecordId' && column !== 'CreatedBy' && column !== 'CreatedDate' && column !== 'createdBy' && column !== 'createdDate' && column !== 'created_by' && column !== 'created_date' && column !== 'UserEmail' && column !== 'Email' && column !== 'email'"
                                class="px-4 py-2 border-b border-gray-300 nowrap">

                                @if (isFieldBoolean(column)) {
                                <div class="flex justify-start items-center space-x-1">
                                    @if (row[column]) {
                                    <mat-icon class="text-green-600">check_circle</mat-icon>
                                    } @else {
                                    <mat-icon class="text-red-600">cancel</mat-icon>
                                    }
                                </div>
                                } @else if (isFieldDate(column)) {
                                <!-- Date field -->
                                {{ row[column] | date:'MM/dd/yyyy hh:mm a' }}
                                } @else if (isDropdownField(column)) {
                                <!-- Dropdown field -->
                                <!-- {{ getOptionLabel(column, row[column]) }} -->
                                } @else {
                                <!-- Text / Number field -->
                                {{ row[column] }}
                                }

                            </td>

                        </ng-container>
            <td class="px-4 py-2 border-b border-gray-300 nowrap">
              {{ row.CreatedBy || '-' }}
            </td>
            <td class="px-4 py-2 border-b border-gray-300 nowrap">
              {{ row.CreatedDate ? (row.CreatedDate | date:'MM/dd/yyyy hh:mm a') : '-' }}
            </td>
                        <td class="px-4 py-2 border-b border-gray-300 nowrap">
                            <!-- <button (click)="openPopup('NewLicense',row)"
                                class="bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white px-3 py-1 rounded-lg shadow-md transform hover:scale-105 transition">
                                New License
                            </button> &nbsp;&nbsp; -->
                            <div class="flex items-center gap-2">
                              <button *ngIf="canUpdatePermission" type="button" (click)="openPopup('Edit', row)"
                                  [attr.aria-label]="'Edit mobile user ' + (row.Email || row.UserEmail)"
                                  [title]="'Edit ' + (row.Email || row.UserEmail)"
                                  class="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50">
                                  <mat-icon aria-hidden="true">edit</mat-icon>
                              </button>
                              <button *ngIf="canDeletePermission" type="button" (click)="openPopup('Delete', row)"
                                  [attr.aria-label]="'Delete mobile user ' + (row.Email || row.UserEmail)"
                                  [title]="'Delete ' + (row.Email || row.UserEmail)"
                                  class="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50">
                                  <mat-icon aria-hidden="true">delete</mat-icon>
                              </button>
                            </div>
                        </td>
                    </tr>
                    @if(mergedTableData.length === 0) {
                    <tr>
                        <td [attr.colspan]="displayedColumns.length + 2"
                            class="px-4 py-8 text-center text-gray-500 border-b border-gray-300">
                            <div class="flex flex-col items-center justify-center space-y-2">
                                <mat-icon class="text-gray-400 text-4xl">search_off</mat-icon>
                                <span class="text-lg">No records found matching "{{ emailFilter }}"</span>
                            </div>
                        </td>
                    </tr>
                    }
                </tbody>
            </table>
        </div>
    </div>
</div>

@if(showModel === true) {
<div class="max-w-6xl mx-auto p-6">
    <div class="bg-white shadow-md rounded-lg overflow-hidden">
        <div class="bg-white text-black p-4">
            <div class="flex ...">
                <div class="w-5/6">
                    <!-- <h1 class="text-3xl ml-8 font-semibold">{{getCurrentSelectedClientFormName}}</h1> -->
                    <!-- {{selectedComponent}} -->
                    <h1 class="text-3xl ml-8 font-semibold">{{ titleHeader }}</h1>
                </div>
                <div class="w-2/6">
                    <div class="flex justify-end space-x-4">
                        <button type="button" (click)="closePopup()"
                            class="py-2 px-4 bg-gray-200 text-black rounded-md hover:bg-red-400 hover:text-white focus:outline-none focus:ring focus:ring-blue-300">
                            X
                        </button>
                    </div>
                </div>
            </div>
        </div>
        <form class="p-6 space-y-6 justify-center" [formGroup]="userForm">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-6 overflow-y-auto pr-9"
                style="max-height: calc(100vh - 250px); scrollbar-width: thin;">

                <!--  Angular 19 version -->
                @for (field of objectKeys(params); track field) {

                @if(onlyEditableFields(field)) {

                <!--  Textbox -->
                @if (!params[field].options && params[field].regexPattern) {
                <div>
                    <label class="block text-md font-medium text-gray-700">
                        {{ field | addSpaceAfterCapital }}
                    </label>

                    <input type="text" [formControlName]="field"
                        class="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" />

                    <!--  Regex error -->
                    @if (userForm.get(field)?.touched && userForm.get(field)?.errors?.['pattern']) {
                    <p class="text-red-500 text-sm mt-1">
                        Invalid {{ field | addSpaceAfterCapital }} format.
                    </p>
                    }
                </div>
                }

                <!--  Dropdown -->
                @if (params[field].options) {
                <div>
                    <label class="block text-md font-medium text-gray-700">
                        {{ field | addSpaceAfterCapital }}
                    </label>

                    <select [formControlName]="field"
                        class="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm">
                        @for (opt of params[field].options; track opt.value) {
                        <option [value]="opt.value">
                            {{ opt.label }}
                        </option>
                        }
                    </select>
                </div>
                }

                <!--  Date Field -->
                @if (params[field].minDate) {
                <div>
                    <label class="block text-md font-medium text-gray-700">
                        {{ field | addSpaceAfterCapital }}
                    </label>

                    <input type="date" [formControlName]="field"
                        class="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" />
                </div>
                }

                <!--  Numeric Field -->
                @if (params[field].min !== undefined && !params[field].options) {
                <div>
                    <label class="block text-md font-medium text-gray-700">
                        {{ field | addSpaceAfterCapital }}
                    </label>

                    <input type="number" [formControlName]="field"
                        class="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm" />
                </div>
                }
                }
                }
            </div>

            <div class="flex justify-end space-x-4 mb-10 mr-10">
                <button *ngIf="newUser && canInsertPermission"
                    class="bg-green-500 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-full"
                    type="button" (click)="SaveUser()" [disabled]="userForm.invalid">
                    Create User and Generate License
                </button>

                <button *ngIf="newLicense && canInsertPermission"
                    class="bg-purple-500 hover:bg-purple-700 text-white font-bold py-2 px-4 rounded-full"
                    type="button" (click)="SaveUser()" [disabled]="userForm.invalid">
                    Add New License
                </button>

                <button *ngIf="editUser && canUpdatePermission"
                    class="bg-green-500 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-full"
                    type="button" (click)="UpdateUser()">
                    Update User
                </button>

                <button *ngIf="deleteUser && canDeletePermission"
                    class="bg-red-500 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-full"
                    type="button" (click)="DeleteUser()">
                    Delete User
                </button>


            </div>

        </form>

    </div>
</div>
}



<!-- <div class="fixed inset-0 flex items-center justify-center bg-gray-800 bg-opacity-50" *ngIf="isPopupVisible">
    <div class="bg-white rounded-lg overflow-hidden shadow-lg max-w-sm w-full">
        <div class="p-4 pb-2 border-b flex items-center">
            <div *ngIf="popupMessage.includes('Success')" class="text-green-500">
              <mat-icon style="font-size:22px;width:22px;height:22px;line-height:22px;">check_circle</mat-icon>
            </div>
            <div *ngIf="popupMessage.includes('Error')" class="text-red-500">
              <mat-icon style="font-size:22px;width:22px;height:22px;line-height:22px;">cancel</mat-icon>
            </div>
            <h3 class="text-lg font-semibold ml-2 pl-2">{{ popupMessage.substring(0, popupMessage.lastIndexOf(':') - 1)
                }}
            </h3>
        </div>
        <div class="p-4">
            <p>{{ popupMessage.substring(popupMessage.lastIndexOf(':') + 1, popupMessage.length) }}</p>
        </div>
        <div class="p-4 border-t text-right">
            <button class="bg-red-500 text-white px-4 py-2 rounded" (click)="closePopup2()">Close</button>
        </div>
    </div>
</div> -->

<!-- <div class="w-full" *ngIf="showModel">
    <div class="bg-white shadow-md rounded-lg overflow-hidden">
        <div class="p-6">
            <div class="bg-blue-500 text-white p-4 pb-2">
                <h2 class="text-lg font-semibold">{{selectedComponent}}</h2>
            </div>
            <form>

                <button type="submit" class="bg-blue-500 text-white px-4 py-2 rounded">Save</button>
                <button type="button" (click)="closePopup()"
                    class="ml-2 bg-gray-500 text-white px-4 py-2 rounded">Cancel</button>
            </form>
        </div>
    </div>
</div> -->


<!-- 
<div class="max-w-4xl mx-auto p-6" *ngIf="showModel">
    <div class="bg-white shadow-md rounded-lg overflow-hidden">
        <div class="bg-blue-500 text-white p-4 pb-2">
            <h2 class="text-lg font-semibold">{{selectedComponent}}</h2>
        </div>
        <form [formGroup]="form" class="p-6 space-y-6">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                <ng-container *ngFor="let field of jsonSchema">
                    <ng-container *ngIf="field.isVisible;">
                        <div class="space-y-2 visible-field">
                            <div class="w-full mb-4">
                                <label class="block text-sm font-medium text-gray-700">{{ field.label }}</label>
                                <input type="text" [formControlName]="field.columnName"
                                    [placeholder]="field.errorMessage" [disabled]="!field.isEnabled"
                                    [ngClass]="field.controlCSS" />
                                <div *ngIf="!form.get(field.columnName)?.valid && form.get(field.columnName)?.touched"
                                    class="text-red-600 text-sm mt-1">
                                    {{ field.errorMessage }}
                                </div>
                            </div>

                        </div>
                    </ng-container>
                </ng-container> -->

<!-- <ng-template #hiddenFields>
                    <div class="space-y-2 hidden-field">
                        <mat-form-field class="flex-auto w-full mr-4">
                            <mat-label>{{ field.label }}</mat-label>
                            <input matInput [pattern]="field.RegxPattern" [formControlName]="field.columnName"
                                [type]="getFieldType(field.dataType)" [placeholder]="field.placeholder"
                                [disabled]="!field.isEnabled" (focus)="removeFocusBorder($event)" />
                            <mat-error *ngIf="!form.get(field.columnName)?.valid && form.get(field.columnName)?.touched">
                                {{ field.errorMessage }}
                            </mat-error>
                        </mat-form-field>
                    </div>
                </ng-template> -->
<!-- </div>


            <div class="flex justify-end space-x-4">
                <button
                    class="py-2 px-4 bg-gray-500 text-white rounded-md hover:bg-gray-700 focus:outline-none focus:ring focus:ring-gray-300"
                    type="button" (click)="closePopup()">
                    Cancel
                </button>
                <button
                    class="py-2 px-4 bg-blue-500 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring focus:ring-blue-300"
                    type="button" (click)="onSubmit()">
                    Save
                </button>
            </div>
        </form>
    </div>
</div> -->
  `,
  styles: []
})
export class MobileUserRegistrationComponent implements OnInit {
  

  showModel: boolean = false;
  form: FormGroup;
  selectFormName: FormGroup;
  tableData: any;
  filteredTableData: any[] = [];
  mergedTableData: any[] = [];
  emailFilter: string = '';
  displayedColumns: any[] = [];
  counter : number  = 0
  editingRow: any = null;

  currentSelectedValue: string = '';
  isPopupVisible: boolean = false;
  popupMessage: string = '';

  formsList: any = [];
  getCurrentSelectedClientFormName: string = '';
  getCurrentSelectedFormCode: string = '';


  @Input() selectedComponent: any; //= string | undefined = null;
  @Input() loggedInUser: any;
  @Output() labelClicked: EventEmitter<string> = new EventEmitter<string>();
  updateRowID: any;

  userForm!: FormGroup;

  params: any = formControlList;
  objectKeys = Object.keys;
  canInsertPermission = false;
  canUpdatePermission = false;
  canDeletePermission = false;

  constructor(private fb: FormBuilder,
    private http: HttpClient, private authService: AuthService,
    private toastrNotificationService: ToastrNotificationService, private envService: EnvService,
    private formCssService: FormCSSService,
    private commonDataUpdateService: CommonDataUpdateService,
    private formFieldSettingService: FormFieldSettingService, private mobileUsersService: MobileUsersService,
    private roleService: RoleService,
    private pageTitleService: PageTitleService,
    private cdr: ChangeDetectorRef
  ) {
    this.form = this.fb.group({}); // Initialize the form group here
    this.selectFormName = this.fb.group({
      selectedForm: ['']  // Initialize the form control
    });
  }

  async ngOnInit(): Promise<void> {
    this.pageTitleService.setTitle('Mobile User Registration');
    await this.loadPermissions();
    this.loadMobileUsersList();
  }

  private async loadPermissions(): Promise<void> {
    try {
      const permissions = await this.roleService.getMyFormPermissions('MOBILE-USER-CREATION-001');
      this.canInsertPermission = permissions.canInsert;
      this.canUpdatePermission = permissions.canUpdate;
      this.canDeletePermission = permissions.canDelete;
    } catch {
      this.canInsertPermission = false;
      this.canUpdatePermission = false;
      this.canDeletePermission = false;
    }
    this.cdr.detectChanges();
  }

  onLabelClicked(label: string) {
    this.labelClicked.emit(label);
    this.handleLabelClick(label);
  }

  handleLabelClick(label: string) {
    console.log('Label clicked:', label);
    // Perform additional actions if needed
  }

  hideFields: any = ['UserActive', 'LicenseCode', 'LicenseRegisterDate', 'LicenseExpiryDate' ];

  booleanGridFields: any = ['UserActive'];
  dateGridFields: any = ['LicenseRegisterDate', 'LicenseExpiryDate'];
  dropdownGridFields: any = ['UserActive'];

  onlyEditableFields(fieldName: string): boolean {
    return !this.hideFields.includes(fieldName);
  }

  isFieldBoolean(value: any): boolean {
    return this.booleanGridFields.includes(value);
  }

  isFieldDate(value: any): boolean {
    return this.dateGridFields.includes(value);
  }

  isDropdownField(value: any): boolean {
    return this.dropdownGridFields.includes(value);
  }

  generateForm() {
    this.userForm = this.fb.group({});
    this.params = formControlList;
    const formControls: any = {};

    Object.keys(this.params).forEach(field => {
      const config = this.params[field];
      const validatorsArr = [];

      if (config.required) validatorsArr.push(Validators.required);
      if (config.minLength) validatorsArr.push(Validators.minLength(config.minLength));
      if (config.maxLength) validatorsArr.push(Validators.maxLength(config.maxLength));
      if (config.regexPattern) validatorsArr.push(Validators.pattern(config.regexPattern));
      if (config.min !== undefined) validatorsArr.push(Validators.min(config.min));
      if (config.max !== undefined) validatorsArr.push(Validators.max(config.max));
      if (config.regexPattern) { validatorsArr.push(Validators.pattern(config.regexPattern)); }

      formControls[field] = [config.value, validatorsArr];
    });

    this.userForm = this.fb.group(formControls);
  }

  getInputType(field: string): string {
    const config = this.params[field];
    if (!config) return 'text';
    if (config.min !== undefined || config.max !== undefined) return 'number';
    if (config.minDate || config.maxDate) return 'date';
    return 'text';
  }

  titleHeader: string = 'Add New Mobile User';
  newUser: boolean = false;
  editUser: boolean = false;
  deleteUser: boolean = false;
  newLicense: boolean = false;

  openPopup(action: string, row: any) {
    if ((action === 'New' || action === 'NewLicense') && !this.canInsertPermission
      || action === 'Edit' && !this.canUpdatePermission
      || action === 'Delete' && !this.canDeletePermission) {
      this.toastrNotificationService.showError('You do not have permission to perform this action.');
      return;
    }

    this.newUser = false;
    this.deleteUser = false;
    this.editUser = false;
    this.newLicense = false;
    if (action === 'New') {
      this.showModel = true;
      this.newUser = true;
      this.titleHeader = 'Add New Mobile User';
      this.generateForm();
    } else if (action === 'NewLicense') {
      this.showModel = true;
      this.newLicense = true;
      this.titleHeader = 'Add New License for User';
      this.generateForm();
      // Patch the form with existing user data but clear RecordId and license fields
      const newLicenseData = { ...row };
      delete newLicenseData.RecordId;
      delete newLicenseData._isFirstInGroup;
      delete newLicenseData._groupSize;
      delete newLicenseData._email;
      // Clear license-related fields for new entry
      newLicenseData.LicenseCode = '';
      newLicenseData.LicenseRegisterDate = '';
      newLicenseData.LicenseExpiryDate = '';
      this.userForm.patchValue(newLicenseData);
    } else if (action === 'Edit') {
      this.showModel = true;
      this.editUser = true;
      this.titleHeader = 'Edit Mobile User';
      this.editingRow = row.RecordId;
      this.generateForm();
      this.userForm.patchValue(row);
    } else if (action === 'Delete') {
      this.showModel = true;
      this.deleteUser = true;
      this.popupMessage = 'Delete Mobile User';
      this.editingRow = row;
      this.generateForm();
      this.userForm.patchValue(row);
    }

    this.cdr.detectChanges();
  }

  async closePopup() {
    this.isPopupVisible = false;
    this.showModel = false;
    this.titleHeader = 'Add New Mobile User';
    this.selectFormName.controls['selectedForm'].setValue(this.getCurrentSelectedClientFormName);
    await this.loadMobileUsersList();
    this.applyEmailFilter(); // Reapply the email filter after reloading data
    this.cdr.detectChanges();
  }

  async loadMobileUsersList() {
    var result: any = await this.mobileUsersService.getAllMobileUsersList();
    this.tableData = [];
    this.tableData = result.apiData;

    this.tableData = (this.tableData || []).map((row: any) => ({
      ...row,
      CreatedBy: row?.CreatedBy ?? row?.createdBy ?? row?.created_by ?? '',
      CreatedDate: row?.CreatedDate ?? row?.createdDate ?? row?.created_date ?? ''
    }));

    this.filteredTableData = [...this.tableData];
    this.mergeRowsByEmail();
    console.log(this.tableData);
    if (this.tableData.length > 0) {
      this.displayedColumns = Object.keys(this.tableData[0]);
    }
    console.log('Table Data:', this.tableData);
    this.cdr.detectChanges();
  }

  mergeRowsByEmail() {
    if (!this.filteredTableData || this.filteredTableData.length === 0) {
      this.mergedTableData = [];
      return;
    }

    // Group rows by email
    const emailGroups = new Map<string, any[]>();
    
    this.filteredTableData.forEach((row: any) => {
      const email = row.UserEmail || row.Email || row.email || '';
      if (!emailGroups.has(email)) {
        emailGroups.set(email, []);
      }
      emailGroups.get(email)!.push(row);
    });

    // Create merged data structure
    this.mergedTableData = [];
    emailGroups.forEach((rows, email) => {
      rows.forEach((row, index) => {
        this.mergedTableData.push({
          ...row,
          _isFirstInGroup: index === 0,
          _groupSize: rows.length,
          _email: email
        });
      });
    });
  }

  applyEmailFilter() {
    if (!this.emailFilter || this.emailFilter.trim() === '') {
      this.filteredTableData = [...this.tableData];
      this.mergeRowsByEmail();
      this.cdr.detectChanges();
      return;
    }

    const filterValue = this.emailFilter.toLowerCase().trim();
    this.filteredTableData = this.tableData.filter((row: any) => {
      const email = row.UserEmail || row.Email || row.email || '';
      return email.toLowerCase().includes(filterValue);
    });
    this.mergeRowsByEmail();
    this.cdr.detectChanges();
  }

  clearEmailFilter() {
    this.emailFilter = '';
    this.applyEmailFilter();
  }

  async SaveUser() {
    if (!this.canInsertPermission) {
      this.toastrNotificationService.showError('You do not have permission to create mobile users.');
      return;
    }

    const formControls: any = this.userForm.controls;

    // Build key-value pairs directly from form controls
    const formValues = Object.keys(formControls).reduce((acc: any, key) => {
      acc[key] = formControls[key].value;
      return acc;
    }, {});

    // Final payload with keys merged at root level
    const payload = {
      ...formValues
    };

    console.log(payload);
    try {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/MobileUsers/InsertNewMobileUser`;

      this.http.post<any>(url, payload, { headers }).subscribe(
        async (data: any) => {
          try {
            if (data.apiData[0].Result.toString().includes('Success')) {
              this.toastrNotificationService.showSuccess(data.apiData[0].ResultMessage.toString());
              this.closePopup();
            } else {
              this.toastrNotificationService.showError(data.apiData[0].ResultMessage.toString());
            }

          } catch (e) {
            console.log('Error processing response:', e);
          }
        },
        (error) => {
          console.log('HTTP Error:', error);
        }
      );
    } catch (e) {
      console.log('Unexpected Error:', e);
    }
  }

  UpdateUser() {
    if (!this.canUpdatePermission) {
      this.toastrNotificationService.showError('You do not have permission to update mobile users.');
      return;
    }

    const formControls: any = this.userForm.controls;

    const formValues = Object.keys(formControls).reduce((acc: any, key) => {
      acc[key] = formControls[key].value;
      return acc;
    }, {});

    // Final payload with keys merged at root level
    const payload = {
      ...formValues,
      RecordId: this.editingRow
    };
    console.log(payload);

    const headers = this.authService.getJwtToken();
    const url = `${this.envService.siteUrl}/api/MobileUsers/UpdateMobileUserByRecordId`;

    this.http.put<any>(url, payload, { headers }).subscribe(
      async (data: any) => {
        try {
          if (data.apiData[0].Result.toString().includes('Success')) {
            this.toastrNotificationService.showSuccess(data.apiData[0].ResultMessage.toString());
            this.closePopup();
          } else {
            this.toastrNotificationService.showError(data.apiData[0].ResultMessage.toString());
          }

        } catch (e) {
          console.log('Error processing response:', e);
        }
      },
      (error) => {
        console.log('HTTP Error:', error);
      }
    );
  }

  DeleteUser() {
    if (!this.canDeletePermission) {
      this.toastrNotificationService.showError('You do not have permission to delete mobile users.');
      return;
    }

    const headers = this.authService.getJwtToken();
    const url = `${this.envService.siteUrl}/api/MobileUsers/DeleteMobileUserByRecordId/${this.editingRow.RecordId}/${this.editingRow.Email}`;
    this.http.delete<any>(url, { headers }).subscribe(
      async (data: any) => {
        try {
          if (data.apiData[0].Result.toString().includes('Success')) {
            this.toastrNotificationService.showSuccess(data.apiData[0].ResultMessage.toString());
            this.closePopup();
          } else {
            this.toastrNotificationService.showError(data.apiData[0].ResultMessage.toString());
          }
        } catch (e) {
          console.log('Error processing response:', e);
        }
      },
      (error) => {
        console.log('HTTP Error:', error);
      }
    );
  }
}

