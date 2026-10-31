import { ChangeDetectorRef, Component, OnInit, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, FormsModule, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { PageTitleService } from '../../../services/PageTitle.service';
import { ToastrNotificationService } from '../../../services/ToastrNotification.service';
import { AuthService } from '../../../services/AuthService';
import { EnvService } from '../../../services/EnvService';
import { FormCSSService } from '../../../services/FormCSS.service';
import { FormGridSettingService } from '../../../services/FormGridSetting.service';
import { CommonDataUpdateService } from '../../../services/CommonDataUpdate.service';
import { UtilityHelperService } from '../../../utils/UtilityHelper.service';
import { AddSpaceAfterCapitalPipe } from '../../../pipe/add-space-after-capital.pipe';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-grid-setting',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, FormsModule, AddSpaceAfterCapitalPipe, MatIconModule],
  template: `
 @if(!showModel) {
<div class="w-full">
    <div class="bg-white shadow-md rounded-lg overflow-hidden">
        <div class="bg-white text-white p-4 pb-4">
            <div class="flex ...">
                <!-- <div class="w-/6">
                    <h2 class="text-lg font-semibold">{{selectedComponent}}</h2>
                </div> -->
                <div class="w-3/6">
                    <form [formGroup]="selectFormName">
                        <div class="flex justify-end space-x-2">
                            <div class="w-2/6 mt-4 text-end mr-4">
                                <label class="block text-gray-700">Select Form</label>
                            </div>
                            <div class="w-2/6 py-2">
                                <select formControlName="selectedForm" [(ngModel)]="getCurrentSelectedFormCode"
                                    class="w-full px-3 py-2 border border-gray-300 text-black rounded-md focus:outline-none"
                                    (change)="onSelectChange($event)">
                                    <option *ngFor="let item of formsList" [value]="item.formCode">{{
                                        item.clientFormName }}
                                    </option>
                                </select>
                            </div>
                        </div>
                    </form>
                </div>
            </div>
        </div>

        <div class="overflow-y-auto max-h-[76vh]" style="scrollbar-width: thin;">
            <table class="min-w-full bg-white text-start text-nowrap">
                <thead class="bg-[#3f4d67] text-white sticky top-0 z-10">
                    <tr>
                        @for (column of displayedColumns; track column) {
                             @if (column !== 'recordId') {
                             <th class="px-4 py-2 border-b-2 border-gray-300 text-start font-medium">
                                 {{ column | addSpaceAfterCapital }}
                             </th>
                             }
                        }
                    </tr>
                </thead>

                <tbody>
                    @for (row of tableData; track row.id ?? $index) {
                    <tr class="hover:bg-gray-200 text-nowrap">
                        @for (column of displayedColumns; track column) {
                            @if (column !== 'recordId') {
                            <td class="px-4 py-2 border-b border-gray-300 whitespace-nowrap" (click)="rowEdit(row)">
                                {{ ConvertValue(row[column]) }}
                            </td>
                            }
                        }
                    </tr>
                    }
                </tbody>
            </table>
        </div>
    </div>
</div>
} @else {
<div class="max-w-6xl mx-auto p-6">
    <div class="bg-white shadow-md rounded-lg overflow-hidden">
        <div class="bg-white text-black p-4">
            <div class="flex ...">
                <div class="w-5/6">
                    <h1 class="text-3xl ml-8 font-semibold">{{getCurrentSelectedClientFormName}}</h1>
                    <!-- {{selectedComponent}} -->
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
        <form class="p-6 space-y-6" [formGroup]="form">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-6 overflow-y-auto pr-6"
                style="max-height: calc(100vh - 250px); scrollbar-width: thin;">
                @for (field of form.controls | keyvalue; track field.key) {
                        @if (DropdownOrTextBoxCheck(field.key)) {
                        <div>
                            <label class="block text-md font-medium text-gray-700">
                                {{ field.key | addSpaceAfterCapital }}
                            </label>
                            <select class="form-select block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                                [formControlName]="field.key" (change)="UpdateValue(field.key, form.get(field.key)?.value)"
                                (keyup.enter)="UpdateValue(field.key, form.get(field.key)?.value)">
                                <option value="true">Yes</option>
                                <option value="false">No</option>
                            </select>
                        </div>
                            } @else if (isPipePatternField(field.key)) {
                            <div>
                              <label class="block text-md font-medium text-gray-700">
                                {{ field.key | addSpaceAfterCapital }}
                              </label>
                              <select class="form-select block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                                [formControlName]="field.key"
                                (change)="UpdateValue(field.key, form.get(field.key)?.value)">
                                <option value="">-- Select pattern --</option>
                                @for (pattern of getPipePatternsForField(field.key); track pattern) {
                                <option [value]="pattern">{{ pattern }}</option>
                                }
                              </select>
                              <p class="text-xs text-gray-500 mt-1">
                                Suggested by data type: {{ getCurrentFieldTypeLabel() || 'text' }}
                              </p>
                            </div>
                        } @else {
                        <div>
                            <label class="block text-md font-medium text-gray-700">
                                {{ field.key | addSpaceAfterCapital }}
                            </label>
                            <input class="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                                [formControlName]="field.key"
                                (keyup.enter)="UpdateValue(field.key, form.get(field.key)?.value)" />
                        </div>
                        }
                }

            </div>
        </form>

        <!-- <div class="flex justify-end space-x-4">
            (blur)="UpdateValue(column, editingRow[column])"
            (keyup.enter)="UpdateValue(column, editingRow[column])"
                <button
                    class="py-2 px-4 bg-gray-500 text-white rounded-md hover:bg-gray-700 focus:outline-none focus:ring focus:ring-gray-300"
                    type="button" (click)="closePopup()">
                    Cancel
                </button>
                <button
                    class="py-2 px-4 bg-blue-500 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring focus:ring-blue-300"
                    type="button" (click)="onSubmit()">
                    Update Settings
                </button>
            </div> -->
    </div>
</div>
}



<div class="fixed inset-0 flex items-center justify-center bg-gray-800 bg-opacity-50" *ngIf="isPopupVisible">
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
</div>


  `,
  styles: []
})
export class GridSettingComponent {
 
  showModel: boolean = false;
  form: FormGroup;
  selectFormName: FormGroup;
  tableData: any[] = [];
  displayedColumns: any[] = [];

  editingRow: any = null;
  formsList: any = [];
  getCurrentSelectedClientFormName: string = '';
  getCurrentSelectedFormCode: string = '';
  isPopupVisible: boolean = false;
  popupMessage: string = '';

  @Input() selectedComponent: any; //= string | undefined = null;
  @Output() labelClicked: EventEmitter<string> = new EventEmitter<string>();
  updateRowID: any;


  dateFormats: string[] = [
    'MM/dd/yyyy',
    'dd/MM/yyyy',
    'yyyy-MM-dd',
    'dd MMMM yyyy'
  ];

  private readonly pipeFieldKeys = new Set(['pipe', 'pipe_name', 'pipename', 'pipeformat', 'format']);
  private readonly datePipePatterns = ['MM/dd/yyyy', 'dd/MM/yyyy', 'yyyy-MM-dd', 'dd MMM yyyy', 'dd MMMM yyyy'];
  private readonly timePipePatterns = ['HH:mm', 'HH:mm:ss', 'hh:mm a', 'hh:mm:ss a'];
  private readonly dateTimePipePatterns = ['yyyy-MM-dd HH:mm:ss', 'dd/MM/yyyy hh:mm a', 'MM/dd/yyyy hh:mm a'];
  private readonly emailMaskPatterns = ['1-@-1', '2-@-1', '2-@-2', '3-@-2'];
  private readonly phoneMaskPatterns = ['2-*-2', '3-*-2', '3-*-3'];
  private readonly textMaskPatterns = ['*', '#'];

  constructor(private fb: FormBuilder, private http: HttpClient,
    private authService: AuthService, private toastrNotificationService: ToastrNotificationService,
    private envService: EnvService,
    private formCssService: FormCSSService,
    private formGridSettingService: FormGridSettingService,
    private commonDataUpdateService: CommonDataUpdateService,
    private utilityHelperService: UtilityHelperService,
    private pageTitleService: PageTitleService,
    private cdr: ChangeDetectorRef
  ) {
    this.form = this.fb.group({}); // Initialize the form group here
    this.selectFormName = this.fb.group({
      selectedForm: ['']  // Initialize the form control
    });
  }

  onLabelClicked(label: string) {
    this.labelClicked.emit(label);
    this.handleLabelClick(label);
  }

  handleLabelClick(label: string) {
    console.log('Label clicked:', label);
    // Perform additional actions if needed
  }

  async ngOnInit(): Promise<void> {
    this.pageTitleService.setTitle('Grid Setting');
    this.formsList = await this.formCssService.GetAllFormList();
    this.cdr.detectChanges();
  }

  formName: string = '';
  SelectedClientFormName: string = '';
  async onSelectChange(event: any) {    console.log(event.target.value);
    this.getCurrentSelectedFormCode = event.target.value;
    this.getCurrentSelectedClientFormName = this.formsList.filter((item: any) => {
      if (item.formCode === event.target.value) {
        return item.clientFormName;
      }
    })[0].clientFormName;
    await this.loadGridData(this.getCurrentSelectedFormCode);
  }

  // hideFields: string[] = [
  //   'recordId', 'fieldName', 'updatedDate', 'updatedBy', 'clientName', 'clientFormName', 'createdAt','id',
  //   'createdBy', 'isDeleted', 'isActive', 'formName', 'formCode', 'fieldDataType', 'controlType',
  //   'clientCode', 'clientId', 'tableName', 'fieldNumber', 'field8', 'field9', 'field10', 'attachedTable',
  //   'attachedColumn', 'attachedColumnNamesForValues', 'inGridView', 'field5', 'loadDataInDropdown', 'fieldLock', 'formFieldUniqueName',
  //   'formFieldControlNo', 'formFieldGuid', 'gridLabel', 'gridPosition', 'updatedAt', 'controlCss'];

  // onlyEditableFields(fieldName: string): boolean {
  //   return !this.hideFields.includes(fieldName);
  // }

  DropDownFields: string[] = ['IsRequired', 'IsEnable', 'IsVisible', 'InGridView', 'FieldLock'];

  DropdownOrTextBoxCheck(fieldName: string) {
    return this.DropDownFields.includes(fieldName);
  }

  isPipePatternField(fieldName: string): boolean {
    return this.pipeFieldKeys.has(String(fieldName || '').toLowerCase());
  }

  private getCurrentRowControlType(): string {
    const row = this.currentRow || {};
    const controlType = String(row.controlType ?? row.control_type ?? '').trim().toLowerCase();
    return controlType.replace(/\s+/g, '');
  }

  getCurrentFieldTypeLabel(): string {
    return this.getCurrentRowControlType();
  }

  getPipePatternsForCurrentRow(): string[] {
    const type = this.getCurrentRowControlType();
    if (!type) return [...this.textMaskPatterns];

    switch (type) {
      case 'date':
        return [...this.datePipePatterns];
      case 'time':
        return [...this.timePipePatterns];
      case 'datetime':
        return [...this.dateTimePipePatterns];
      case 'email':
        return [...this.emailMaskPatterns];
      case 'tel':
      case 'phone':
      case 'mobile':
        return [...this.phoneMaskPatterns];
      case 'text':
      case 'textarea':
      case 'password':
        return [...this.textMaskPatterns];
      default:
        return [...this.textMaskPatterns];
    }
  }

  getPipePatternsForField(fieldKey: string): string[] {
    const suggestions = this.getPipePatternsForCurrentRow();
    const current = String(this.form?.get(fieldKey)?.value ?? this.currentRow?.[fieldKey] ?? '').trim();
    if (!current) return suggestions;
    return suggestions.includes(current) ? suggestions : [current, ...suggestions];
  }

  ConvertValue(value: any): string {
    const valueType = typeof value;
    console.log('The value type:', valueType);
    console.log('The value :', value);
    switch (valueType) {
      case 'boolean':
        return value == '1' || value == 'true' ? 'Yes' : 'No';
      case 'number':
        return value;
      case 'string':
        return value;
      default:
        console.log('The value is of an unknown type:', valueType);
        return value;
    }
  }


  currentRow: any = [];

  async rowEdit(data: any) {    console.log(data);
    this.updateRowID = data.recordId;
    this.currentRow = data;

    try {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/FormGridSettings/GetFormGridInformationByRecordId/${this.updateRowID}`;

      const data: any = await firstValueFrom(
        this.http.get(url, { headers })
      );

      this.currentRow = data?.[0];
      this.showModel = true;

    } catch (error) {
      console.error(error);
    }

    this.form.reset();
    this.form = this.fb.group({}); // Initialize the form group here
    for (let key in this.currentRow) {
      if (this.currentRow.hasOwnProperty(key)) {
        if (key)
          this.form.addControl(key, this.fb.control(this.currentRow[key]));
      }
    }

    this.cdr.detectChanges();
  }

  async closePopup() {
    this.selectFormName.controls['selectedForm'].setValue(this.getCurrentSelectedClientFormName);
    await this.loadGridData(this.getCurrentSelectedFormCode);
    this.isPopupVisible = false;
    this.showModel = false;
    this.cdr.detectChanges();

  }

  closePopup2() {
    this.isPopupVisible = false;
    // this.showModel = false;
  }

  async loadGridData(formCode: string) {    if (formCode !== 'FORM-SETTINGS') {
      this.tableData = await this.formGridSettingService.GetFormGridInformationForGridSettingView(formCode);      console.log(this.tableData);
      if (Array.isArray(this.tableData) && this.tableData.length != null) {
        this.displayedColumns = Object.keys(this.tableData[0]).filter(column => column !== 'recordId');
      } else {
        this.displayedColumns = [];
      }    }
    this.cdr.detectChanges();
  }

  updateData: any;
  async UpdateValue(columnName: any, value: any,) {    console.log(this.editingRow);
    //this.updateRowID = this.editingRow.RecordID;
    const jsonDataString = JSON.stringify(this.editingRow);
    this.updateData = { "columnName": columnName, "UpdatedData": value };
    const payload = {
      TableName: "FormGridTableInfo",
      Action: "UPDATE",
      RecordId: this.updateRowID,
      JsonData: JSON.stringify(this.updateData)
    };

    var result = await this.commonDataUpdateService.updateApplicationFormFieldSetting(payload);
    if (result != null && result.apiData.toString().startsWith('Success')) {
      this.toastrNotificationService.singleLineToasterMessage(result.apiData.toString());
      this.selectFormName.controls['selectedForm'].setValue(this.getCurrentSelectedClientFormName);
      await this.loadGridData(this.getCurrentSelectedFormCode);
    } else {
      this.toastrNotificationService.singleLineToasterMessage(result.apiData.toString());
    }

    this.cdr.detectChanges();
  }

}


