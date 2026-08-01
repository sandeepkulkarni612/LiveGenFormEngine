// import { Component, OnInit, OnDestroy, ChangeDetectorRef, Input } from '@angular/core';
// import { FormGroup, FormBuilder, Validators, ReactiveFormsModule } from '@angular/forms';
// import { CommonModule, DatePipe } from '@angular/common';
// import { ActivatedRoute } from '@angular/router';
// import { DynamicSectionComponent } from '../dynamic-section/dynamic-section.component';
// import { inspectionFormSchema } from '../../../jsonforms/inispection';
// import { FormCSSService } from '../../../services/FormCSS.service';
// import { Subject } from 'rxjs';
// import { takeUntil } from 'rxjs/operators';
// import { HttpClient } from '@angular/common/http';
// import { AuthService } from '../../../services/AuthService';
// import { EnvService } from '../../../services/EnvService';
// import { ToastrNotificationService } from '../../../services/ToastrNotification.service';
// import { UtilityHelperService } from '../../../utils/UtilityHelper.service';

// @Component({
//   selector: 'app-dynamic-form',
//   standalone: true,
//   imports: [CommonModule, ReactiveFormsModule, DynamicSectionComponent],
//   templateUrl: './dynamic-form.component.html',
//   providers: [DatePipe]
// })
// export class DynamicFormComponent implements OnInit, OnDestroy {

//   @Input() schema: any;

//   form!: FormGroup;
//   formCode = '';
//   formTitle = 'Form Builder';
//   isLoading = false;
//   formCodeOfOperation = "";
//   dataSaveTableName = "";
//   operationRecordIdOnEdit = 'New';

//   private destroy$ = new Subject<void>();
//   WebApiResultMessage: any;
//   WebApiResultStatus: any;
//   WebApiResultGuid: any;

//   constructor(
//     private fb: FormBuilder,
//     private route: ActivatedRoute,
//     private formcss: FormCSSService,
//     private cdr: ChangeDetectorRef,
//     private http: HttpClient,
//     private authService: AuthService,
//     private envService: EnvService,
//     private datePipe: DatePipe,
//     private toastrNotificationService: ToastrNotificationService,
//     private utilityHelperService: UtilityHelperService
//   ) {
//     console.error('🔴 DynamicFormComponent CONSTRUCTOR CALLED - Component is loading!');
//     console.error('This is an error-level log so it appears prominently in console');
//     console.error('Check this before anything else to confirm component is instantiated');
//   }

//   ngOnInit() {
//     console.log('=== DynamicFormComponent INITIALIZED ===');
//     console.error('🔴 COMPONENT INIT - This proves the new code is running');
    
//     // Write to page so we can visually confirm new code is loaded
//     const indicator = document.createElement('div');
//     indicator.id = 'form-debug-indicator';
//     indicator.textContent = '✅ DYNAMIC FORM COMPONENT LOADED - New code is active';
//     indicator.style.cssText = 'position: fixed; top: 0; left: 0; background: #22c55e; color: black; padding: 10px 20px; z-index: 99999; font-weight: bold; font-size: 14px;';
//     document.body.appendChild(indicator);
    
//
//     this.route.params
//       .pipe(takeUntil(this.destroy$))
//       .subscribe(params => {

//         const formId = params['id'];

//         console.log('Route formId:', formId);

//         if (formId) {
//           this.loadFormById(formId);
//         } else {
//           this.initializeForm();
//         }

//       });
//   }

//   async loadFormById(formId: string) {

//     this.isLoading = true;

//     try {

//       const apiFormsData = await this.formcss.GetAllFormList();

//       if (!Array.isArray(apiFormsData)) {
//         this.loadDefaultForm();
//         return;
//       }

//       const foundForm = apiFormsData.find((x: any) => x.id === formId || x.formId === formId);

//       if (!foundForm || !foundForm.formJson) {
//         this.loadDefaultForm();
//         return;
//       }

//
//       const parsedJson = JSON.parse(foundForm.formJson);

//       this.schema = parsedJson;
//       this.formTitle = foundForm.clientFormName || 'Form Builder';
//       this.formCode = foundForm.formCode || formId;
//       this.formCodeOfOperation = this.formCode;
//       this.dataSaveTableName = foundForm.clientFormName || '';

//       this.initializeForm();

//     } catch (err) {

//       console.error('Form loading error:', err);
//       this.loadDefaultForm();

//     } finally {

//       this.isLoading = false;
//       this.cdr.detectChanges();

//     }

//   }

//   loadDefaultForm() {

//     this.schema = inspectionFormSchema;
//     this.formTitle = 'Form Builder';
//     this.initializeForm();
//   }

//   initializeForm() {

//     if (!this.schema) {
//       this.schema = inspectionFormSchema;
//     }

//     this.form = this.buildGroup(this.schema);

//   }

//   buildValidators(field: any) {

//     const v: any[] = [];
//     const validations = field.validations || {};

//     if (field.isRequired || validations.required)
//       v.push(Validators.required);

//     if (field.type === 'email' || validations.email)
//       v.push(Validators.email);

//     if (validations.minLength)
//       v.push(Validators.minLength(validations.minLength));

//     if (validations.maxLength)
//       v.push(Validators.maxLength(validations.maxLength));

//     if (validations.min)
//       v.push(Validators.min(validations.min));

//     if (validations.max)
//       v.push(Validators.max(validations.max));

//     if (field.regexPattern || validations.pattern)
//       v.push(Validators.pattern(field.regexPattern || validations.pattern));

//     return v;

//   }

//   buildGroup(section: any): FormGroup {

//     const group: any = {};

//     section.fields?.forEach((field: any) => {

//       // Skip section/repeater containers — they get their own nested group below
//       if (field.type === 'section' || field.type === 'repeater') {
//         if (field.fields?.length) {
//           group[field.name || field.id] = this.buildGroup({ fields: field.fields });
//         }
//         return;
//       }

//       group[field.name] = [
//         field.value ?? '',
//         this.buildValidators(field)
//       ];

//     });

//     // Legacy support: schema.children (old format)
//     section.children?.forEach((child: any) => {
//       group[child.id] = this.buildGroup(child);
//     });

//     return this.fb.group(group);

//   }

//   // Walks the schema and collapses `fieldName_optionValue` boolean controls
//   // back into `fieldName: [selectedValue, ...]` for multiselect fields.
//   collectMultiSelectValues(section: any, data: any) {
//     section.fields?.forEach((field: any) => {
//       if (field.type === 'multiselect' && field.optionItems?.length) {
//         const selected: any[] = [];
//         field.optionItems.forEach((opt: any) => {
//           const key = `${field.name}_${String(opt.value).replace(/\s+/g, '_')}`;
//           if (data[key]) selected.push(opt.value);
//           delete data[key];
//         });
//         data[field.name] = selected;
//       } else if ((field.type === 'section' || field.type === 'repeater') && field.fields?.length) {
//         const nestedKey = field.name || field.id;
//         if (data[nestedKey] && typeof data[nestedKey] === 'object') {
//           this.collectMultiSelectValues({ fields: field.fields }, data[nestedKey]);
//         }
//       }
//     });
//     section.children?.forEach((child: any) => {
//       if (data[child.id] && typeof data[child.id] === 'object') {
//         this.collectMultiSelectValues(child, data[child.id]);
//       }
//     });
//   }

//   collectFormData(): any {
//     const data = JSON.parse(JSON.stringify(this.form.value));
//     this.collectMultiSelectValues(this.schema, data);
//     return data;
//   }

//   async submit() {
//     console.log('=== SUBMIT METHOD CALLED ===');
//     console.error('🔴 SUBMIT CALLED - If you see this, the method is definitely executing');
    
//     // Log to prove we're here
//     const submitProof = '%c🛑 SUBMIT METHOD IS EXECUTING - This is definitive proof';
//     console.error(submitProof, 'color: red; font-weight: bold; font-size: 16px;');
    
//
//     try {
//       console.log('Checking form validity. Form invalid:', this.form.invalid);
//       if (this.form.invalid) {
//         console.error('🔴 FORM INVALID - Marking as touched');
////         this.form.markAllAsTouched();
//         return;
//       }

//       console.log('✅ Form is valid - collecting form data');
//       const formData = this.collectFormData();
//       console.error('🔴 FORM DATA COLLECTED:', formData);
//
//       console.error('🔴 CALLING InsertData now...');
//       await this.InsertData(formData);
//       console.error('🔴 InsertData completed');

//     } catch (error) {
//       console.error('🔴 ERROR IN SUBMIT:', error);
////       throw error;
//     }

//   }

//   // Helper method to find a field in the schema by name
//   findFieldInSchema(fieldName: string, section?: any): any {
//     if (!section) {
//       section = this.schema;
//     }

//     if (section.fields) {
//       const foundField = section.fields.find((f: any) => f.name === fieldName || f.id === fieldName);
//       if (foundField) return foundField;

//       // Search in nested sections/repeaters
//       for (const field of section.fields) {
//         if ((field.type === 'section' || field.type === 'repeater') && field.fields?.length) {
//           const nestedField = this.findFieldInSchema(fieldName, { fields: field.fields });
//           if (nestedField) return nestedField;
//         }
//       }
//     }

//     // Legacy support: schema.children
//     if (section.children) {
//       for (const child of section.children) {
//         const nestedField = this.findFieldInSchema(fieldName, child);
//         if (nestedField) return nestedField;
//       }
//     }

//     return null;
//   }

//   // Helper method to format value based on field type
//   formatFieldValue(value: any, field: any, operationRecordIdOnEdit: string = 'New'): any {
////     if (value === null || value === undefined) {
//       return value;
//     }

//     const fieldType = field.type?.toLowerCase() || '';
    
//     // Handle date formatting
//     if (fieldType === 'date' && value) {
//       try {
//         const date = new Date(value);
//         return this.datePipe.transform(date, 'yyyy-MM-dd') || '';
//       } catch {
//         return value;
//       }
//     }

//     // Handle time formatting
//     if (fieldType === 'time' && value) {
//       // Time input already returns HH:mm format
//       return value;
//     }

//     // Handle dateTime - combines date and time
//     if (fieldType === 'dateTime' && value) {
//       try {
//         const date = new Date(value);
//         return this.datePipe.transform(date, 'yyyy-MM-dd HH:mm:ss') || '';
//       } catch {
//         return value;
//       }
//     }

//     // Handle number type
//     if (fieldType === 'number' && value !== '') {
//       return Number(value);
//     }

//     // Handle range
//     if (fieldType === 'range' && value !== '') {
//       return Number(value);
//     }

//     // Handle boolean types (checkbox, toggle)
//     if ((fieldType === 'checkbox' || fieldType === 'toggle') && typeof value === 'boolean') {
//       return value;
//     }

//     // Handle multiselect (already converted to array by collectMultiSelectValues)
//     if (fieldType === 'multiselect' && Array.isArray(value)) {
//       return value.join(', ');
//     }

//     // Handle radio buttons
//     if (fieldType === 'radio') {
//       return value;
//     }

//     // Handle select dropdown
//     if (fieldType === 'select') {
//       return value;
//     }

//     // Handle GPS location
//     if (fieldType === 'gps' && value) {
//       // GPS returns "lat, lng" format - keep as-is
//       return value;
//     }

//     // Handle file type fields (stored as file GUID or filename)
//     if (fieldType === 'file' || fieldType === 'photoWithComment' || 
//         fieldType === 'documentWithExpiration' || fieldType === 'documentWithExpirationAndRemarkNote') {
//       // Return object with file value and record ID for server processing
//       return {
//         fileName: value,
//         recordId: operationRecordIdOnEdit,
//         fieldType: fieldType
//       };
//     }

//     // Handle text, email, password, url, tel, textarea (all string-like)
//     if (fieldType === 'text' || fieldType === 'email' || fieldType === 'password' || 
//         fieldType === 'url' || fieldType === 'tel' || fieldType === 'textarea') {
//       return value?.toString() || '';
//     }

//     // Return value as-is for unknown/other types
//     return value;
//   }

//   // Helper method to check if a field name is a sub-field of a complex control
//   isSubField(fieldName: string, formDataKeys: string[]): boolean {
//     // Sub-field patterns for complex controls
//     const subFieldPatterns = [
//       /_time$/,          // for dateTime fields
//       /_comment$/,       // for photoWithComment
//       /_guid$/,          // for file upload fields
//       /_from_date$/,     // for expiration/document fields
//       /_to_date$/,       // for expiration/document fields
//       /_remark$/         // for documentWithExpirationAndRemarkNote
//     ];

//     for (const pattern of subFieldPatterns) {
//       if (pattern.test(fieldName)) {
//         return true;
//       }
//     }
//     return false;
//   }

//   async InsertData(formData: any) {
//     console.log('[InsertData] Started - debugger should hit now');
//    
//     var insertJson: any = [];
//     const formDataKeys = Object.keys(formData);
//     console.log('[InsertData] Form data keys:', formDataKeys);
    
//     Object.keys(formData).forEach((element: any) => {
//       console.log('[InsertData Processing] Field:', element, 'Value:', formData[element]);
//      
//       // Skip sub-fields of complex controls (they're handled as part of the parent field)
//       if (this.isSubField(element, formDataKeys)) {
//         console.log('[InsertData] Skipping sub-field:', element);
//         return;
//       }

//       // Find the corresponding field definition to get its type
//       const fieldDef = this.findFieldInSchema(element);
      
//       // Format the value based on field type, passing operationRecordIdOnEdit for file fields
//       const formattedValue = fieldDef 
//         ? this.formatFieldValue(formData[element], fieldDef, this.operationRecordIdOnEdit)
//         : formData[element];
      
//       console.log('[InsertData] Formatted - Field:', element, 'Type:', fieldDef?.type, 'Formatted Value:', formattedValue);
      
//       // Skip empty values for optional fields
//       if (formattedValue === '' || formattedValue === null || formattedValue === undefined) {
//         if (fieldDef && !fieldDef.isRequired) {
//           console.log('[InsertData] Skipping optional empty field:', element);
//           return;
//         }
//       }

//       var keyValue = { key: element, value: formattedValue };
//       insertJson.push(keyValue);
//     });

//     const jsonDataString = JSON.stringify(insertJson);
//     console.log('[InsertData] JSON String prepared:', jsonDataString);
//    
//     const payload = {
//       TableName: this.dataSaveTableName,
//       Action: "INSERT",
//       RecordId: null,
//       JsonData: jsonDataString,
//       ClientCode: null,
//       FormCode: this.formCodeOfOperation,
//       UserEmail: localStorage.getItem("userEmail") || '',
//       FromDate: this.datePipe.transform("2025-01-01", 'yyyy-MM-dd'),
//       ToDate: this.datePipe.transform("2026-12-31", 'yyyy-MM-dd'),
//     };
    
//     console.log('[InsertData] Payload prepared:', payload);
//     console.log('[InsertData] operationRecordIdOnEdit:', this.operationRecordIdOnEdit);
//    
//     try {
//       const headers = this.authService.getJwtToken();
//       const url = `${this.envService.siteUrl}/api/FormOperations/ExecuteOperation`;
      
//       console.log('[InsertData] Calling API:', url);
//      
//       this.http.post<any>(url, payload, { headers }).subscribe(
//         async (data: any) => {
//           console.log('[InsertData - API Response] Data received:', data);
//          
//           try {
//             //const apiResult = await this.utilityHelperService.webApiResultParser(data);
//             if (data.apiResult.Result.includes('Success')) {

//               this.WebApiResultStatus = data.apiResult.Result;
//               this.WebApiResultMessage = data.apiResult.ResultMessage;
//               this.WebApiResultGuid = data.apiResult.ResultGuid;

//               console.log('[InsertData - Success] Status:', this.WebApiResultStatus, 'Message:', this.WebApiResultMessage);
//               this.toastrNotificationService.showSuccess(data.apiResult.ResultMessage);
//             } else {
//               console.log('[InsertData - Not Success] Result:', data.apiResult.Result);
//             }
//           } catch (e) {
//             console.log('[InsertData - Response Error] Error processing response:', e);
////           }
//         },
//         (error) => {
//           console.log('[InsertData - HTTP Error] Error:', error);
////         }
//       );
//     } catch (error) {
//       console.error('[InsertData - Outer Error] Error fetching record data', error);
////     }
//   }

//   ngOnDestroy() {

//     this.destroy$.next();
//     this.destroy$.complete();

//   }

// }