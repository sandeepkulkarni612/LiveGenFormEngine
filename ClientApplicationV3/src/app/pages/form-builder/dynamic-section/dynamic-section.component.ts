
import { Component, Input, forwardRef } from '@angular/core';
import { FormGroup, ReactiveFormsModule, AbstractControl } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { DynamicFieldComponent } from '../dynamic-field/dynamic-field.component';

@Component({
  selector: 'app-dynamic-section',
  standalone: true,
  imports: [
    CommonModule, 
    ReactiveFormsModule, 
    DynamicFieldComponent,
    forwardRef(() => DynamicSectionComponent)
  ],
  templateUrl: './dynamic-section.component.html'
})
export class DynamicSectionComponent {
  @Input() section!: any;
  @Input() group!: FormGroup;

  getChildGroup(childId: string): FormGroup {
    const control = this.group.get(childId);
    return control as FormGroup;
  }
}
