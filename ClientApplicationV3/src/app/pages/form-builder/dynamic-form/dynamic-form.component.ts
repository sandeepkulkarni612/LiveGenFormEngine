
import { Component, OnInit, OnDestroy, ChangeDetectorRef, Input } from '@angular/core';
import { FormGroup, FormBuilder, Validators, ReactiveFormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { DynamicSectionComponent } from '../dynamic-section/dynamic-section.component';
import { inspectionFormSchema } from '../../../jsonforms/inispection';
import { FormCSSService } from '../../../services/FormCSS.service';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

@Component({
  selector: 'app-dynamic-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, DynamicSectionComponent],
  template: `
    <div class="form-builder-container p-6">
      <!-- Form Title -->
      <h2 class="text-2xl font-bold mb-6">{{ formTitle }}</h2>
      
      <!-- Loading State -->
      <div *ngIf="isLoading" class="p-4 text-center text-gray-600">
        <div class="inline-block animate-spin">⌛</div>
        <p class="mt-2">Loading form...</p>
      </div>

      <!-- Form -->
      <form *ngIf="!isLoading && form" [formGroup]="form" (ngSubmit)="submit()" class="space-y-6">
        <app-dynamic-section [section]="schema" [group]="form"></app-dynamic-section>
        <button type="submit" class="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition">
          Submit
        </button>
      </form>
    </div>
  `
})
export class DynamicFormComponent implements OnInit, OnDestroy {
  
  @Input() schema: any;
  form!: FormGroup;
  formCode = '';
  formTitle = 'Form Builder';
  isLoading = false;
  private destroy$ = new Subject<void>();

  constructor(
    private fb: FormBuilder,
    private cdr: ChangeDetectorRef,
    private formcss: FormCSSService,
    private route: ActivatedRoute
  ) {}

  ngOnInit() {
    // Subscribe to route params directly
    this.route.params
      .pipe(takeUntil(this.destroy$))
      .subscribe(params => {
        this.formCode = params['code'];
        console.log('DynamicForm: Route param changed - formCode:', this.formCode);
        
        // if (formCode) {
        //   this.loadFormByCode(formCode);
        // } else {
        //   this.initializeForm();
        // }
      });
  }

    ngOnChanges() {
      debugger;
    // Subscribe to route params directly
    // this.route.params
    //   .pipe(takeUntil(this.destroy$))
    //   .subscribe(params => {
    //     const formCode = params['code'];
    //     console.log('DynamicForm: Route param changed - formCode:', formCode);
        
       // if (formCode) {
          this.loadFormByCode(this.formCode);
        // } else {
        //   this.initializeForm();
        // }
    //  });
  }
  

  private async loadFormByCode(formCode: string) {
    this.isLoading = true;
    try {
      console.log('DynamicForm: Loading form with code:', formCode);
      
      const apiFormsData = await this.formcss.GetAllFormList();
      console.log('DynamicForm: API response received:', apiFormsData);
      
      if (!Array.isArray(apiFormsData) || apiFormsData.length === 0) {
        console.warn('DynamicForm: No forms data from API');
        this.schema = inspectionFormSchema;
        this.formTitle = 'Form Builder';
        this.initializeForm();
        this.isLoading = false;
        return;
      }
      
      // Filter and find the form matching the formCode
      const foundForm = apiFormsData.find((form: any) => form.formCode === formCode);
      
      if (!foundForm) {
        console.warn(`DynamicForm: Form not found for code: ${formCode}`);
        this.schema = inspectionFormSchema;
        this.formTitle = 'Form Not Found';
        this.initializeForm();
        this.isLoading = false;
        return;
      }
      
      if (!foundForm.formJson) {
        console.warn(`DynamicForm: No formJson found for code: ${formCode}`);
        this.schema = inspectionFormSchema;
        this.formTitle = 'Form Builder';
        this.initializeForm();
        this.isLoading = false;
        return;
      }
      
      // Parse the JSON and load into schema
      const parsedJson = JSON.parse(foundForm.formJson);
      this.schema = parsedJson.fields || parsedJson;
      this.formTitle = foundForm.title || 'Form Builder';
      
      console.log('DynamicForm: Form loaded successfully:', {
        title: this.formTitle,
        schema: this.schema
      });
      
      this.initializeForm();
      this.isLoading = false;
      this.cdr.detectChanges();
    } catch (error) {
      console.error('DynamicForm: Error loading form from API:', error);
      this.schema = inspectionFormSchema;
      this.formTitle = 'Form Builder';
      this.initializeForm();
      this.isLoading = false;
    }
  }

  initializeForm() {
    // Use provided schema or fallback to inspection form
    if (!this.schema) {
      this.schema = inspectionFormSchema;
    }
    this.form = this.buildGroup(this.schema);
  }

  buildValidators(field: any) {
    const v: any[] = [];
    if (!field) return v;

    // Check both validations object and isRequired property
    const validations = field.validations || {};
    const isRequired = field.isRequired || validations.required;
    
    if (isRequired) v.push(Validators.required);
    if (validations.email || field.type === 'email') v.push(Validators.email);
    if (validations.minLength) v.push(Validators.minLength(validations.minLength));
    if (validations.maxLength) v.push(Validators.maxLength(validations.maxLength));
    if (validations.min) v.push(Validators.min(validations.min));
    if (validations.max) v.push(Validators.max(validations.max));
    if (validations.pattern || field.regexPattern) v.push(Validators.pattern(validations.pattern || field.regexPattern));

    return v;
  }

  buildGroup(section: any): FormGroup {
    const group: any = {};

    section.fields?.forEach((field: any) => {
      group[field.name] = ['', this.buildValidators(field)];
    });

    section.children?.forEach((child: any) => {
      group[child.id] = this.buildGroup(child);
    });

    return this.fb.group(group);
  }

  submit() {
    console.log(this.form.value);
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
