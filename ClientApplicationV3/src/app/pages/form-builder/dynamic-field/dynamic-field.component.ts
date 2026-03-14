
import { Component, Input } from '@angular/core';
import { FormGroup, ReactiveFormsModule, FormControl } from '@angular/forms';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-dynamic-field',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './dynamic-field.component.html'
})
export class DynamicFieldComponent {

  @Input() field!: any;
  @Input() group!: FormGroup;

  getErrorMessage(): string {
    const control = this.group.get(this.field.name);
    if (!control || !control.errors || !control.touched) return '';

    const errors = control.errors;

    if (errors['required']) return this.field.label + ' is required';
    if (errors['email']) return 'Invalid email format';
    if (errors['minlength']) return 'Minimum length not met';
    if (errors['maxlength']) return 'Maximum length exceeded';
    if (errors['pattern']) return 'Invalid format';

    return 'Invalid field';
  }

  // Handle multi-select checkboxes
  getMultiSelectControl(fieldName: string, option: string): FormControl {
    const controlName = `${fieldName}_${option.replace(/\s+/g, '_')}`;
    let control = this.group.get(controlName) as FormControl;
    
    if (!control) {
      control = new FormControl(false);
      this.group.addControl(controlName, control);
    }
    
    return control;
  }

  // Handle file selection
  onFileSelected(event: any, fieldName: string) {
    const files: FileList = event.target.files;
    if (files && files.length > 0) {
      const control = this.group.get(fieldName);
      if (control) {
        // Store file names as array in form control
        const fileNames = Array.from(files).map((f: any) => f.name);
        control.setValue(this.field.multiple ? fileNames : fileNames[0]);
      }
    }
  }
}
