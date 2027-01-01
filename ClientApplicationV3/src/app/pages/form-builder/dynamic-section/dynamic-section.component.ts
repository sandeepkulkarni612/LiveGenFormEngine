
import { Component, Input, forwardRef } from '@angular/core';
import { FormGroup, ReactiveFormsModule, AbstractControl, FormArray, FormControl } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { DynamicFieldComponent } from '../dynamic-field/dynamic-field.component';
import { MatIconModule } from '@angular/material/icon';
import { LanguageService } from '../../../services/Language.service';

@Component({
  selector: 'app-dynamic-section',
  standalone: true,
  host: { class: 'theme-light' },
  imports: [
    CommonModule,MatIconModule,
    ReactiveFormsModule,
    DynamicFieldComponent,
    forwardRef(() => DynamicSectionComponent)
  ],
  templateUrl: './dynamic-section.component.html'
})
export class DynamicSectionComponent {
  constructor(readonly languageService: LanguageService) {}

  translatedText(value: any, property: 'label' | 'title'): string {
    const translations = value?.[`${property}Translations`];
    return translations?.[this.languageService.currentLanguage()] || value?.[property] || '';
  }
  @Input() section!: any;
  @Input() group!: AbstractControl;
  @Input() formCode!: string;
  @Input() operationRecordId: string = '';
  @Input() depth: number = 0;
  @Input() isRepeaterRow: boolean = false;

  get isRepeaterSection(): boolean {
    const t = this.normalizedContainerType(this.section?.type);
    return t === 'repeater' || t === 'repeatable-section';
  }

  isContainerField(field: any): boolean {
    const type = this.normalizedContainerType(field?.type);
    return type === 'section' || type === 'repeater' || type === 'repeatable-section';
  }

  private normalizedContainerType(type: any): string {
    return String(type || '').replace(/\s+/g, '').toLowerCase();
  }

  get formGroupContext(): FormGroup {
    return this.group instanceof FormGroup ? this.group : new FormGroup({});
  }

  get repeaterArray(): FormArray<any> {
    return this.group instanceof FormArray
      ? (this.group as FormArray<any>)
      : new FormArray<any>([]);
  }

  /** Returns Tailwind border + background classes based on nesting depth */
  get depthClasses(): string {
    const styles = [
      'border-violet-400 bg-violet-50/40',      // 0
      'border-blue-400 bg-blue-50/40',          // 1
      'border-emerald-400 bg-emerald-50/40',    // 2
      'border-amber-400 bg-amber-50/40',        // 3
      'border-rose-400 bg-rose-50/40',          // 4
      'border-cyan-400 bg-cyan-50/40',          // 5
      'border-indigo-400 bg-indigo-50/40',      // 6
      'border-teal-400 bg-teal-50/40',          // 7
      'border-orange-400 bg-orange-50/40',      // 8
      'border-pink-400 bg-pink-50/40',          // 9
      'border-lime-400 bg-lime-50/40',          // 10
      'border-sky-400 bg-sky-50/40',            // 11
      'border-fuchsia-400 bg-fuchsia-50/40',    // 12
      'border-purple-400 bg-purple-50/40',      // 13
      'border-red-400 bg-red-50/40',            // 14
      'border-green-400 bg-green-50/40',        // 15
      'border-yellow-400 bg-yellow-50/40',      // 16
      'border-stone-400 bg-stone-50/40',        // 17
      'border-neutral-400 bg-neutral-50/40',    // 18
      'border-slate-400 bg-slate-50/40',        // 19
      'border-zinc-400 bg-zinc-50/40',          // 20
      'border-gray-400 bg-gray-50/40',          // 21
      'border-red-300 bg-red-100/40',           // 22
      'border-blue-300 bg-blue-100/40',         // 23
      'border-emerald-300 bg-emerald-100/40'    // 24
    ];

    return styles[this.depth % styles.length];
  }

  /** Returns Tailwind text color class for the section heading based on depth */
  get depthHeadingClass(): string {
    const colors = [
      'text-violet-700',     // 0
      'text-blue-700',       // 1
      'text-emerald-700',    // 2
      'text-amber-700',      // 3
      'text-rose-700',       // 4
      'text-cyan-700',       // 5
      'text-indigo-700',     // 6
      'text-teal-700',       // 7
      'text-orange-700',     // 8
      'text-pink-700',       // 9
      'text-lime-700',       // 10
      'text-sky-700',        // 11
      'text-fuchsia-700',    // 12
      'text-purple-700',     // 13
      'text-red-700',        // 14
      'text-green-700',      // 15
      'text-yellow-700',     // 16
      'text-stone-700',      // 17
      'text-neutral-700',    // 18
      'text-slate-700',      // 19
      'text-zinc-700',       // 20
      'text-gray-700',       // 21
      'text-red-600',        // 22
      'text-blue-600',       // 23
      'text-emerald-600'     // 24
    ];

    return colors[this.depth % colors.length];
  }

  getChildControl(childId: string): AbstractControl {
    const parent = this.formGroupContext;
    const control = parent?.get(childId);
    if (control) return control;
    return new FormGroup({});
  }

  addRepeaterRow(): void {
    const array = this.repeaterArray;
    if (!(array instanceof FormArray) || array.length === 0) return;

    const firstRow = array.at(0);
    if (!(firstRow instanceof FormGroup)) return;

    array.push(this.cloneFormGroup(firstRow));
  }

  removeRepeaterRow(index: number): void {
    const array = this.repeaterArray;
    if (!(array instanceof FormArray)) return;
    if (array.length <= 1) return;
    array.removeAt(index);
  }

  private cloneFormGroup(source: FormGroup): FormGroup {
    const cloned = new FormGroup({});

    Object.keys(source.controls).forEach((key) => {
      const ctrl = source.get(key);

      if (ctrl instanceof FormControl) {
        cloned.addControl(
          key,
          new FormControl(this.getBlankValue(ctrl.value), ctrl.validator, ctrl.asyncValidator)
        );
        return;
      }

      if (ctrl instanceof FormGroup) {
        cloned.addControl(key, this.cloneFormGroup(ctrl));
        return;
      }

      if (ctrl instanceof FormArray) {
        const newArray = new FormArray<any>([]);

        // For nested arrays, keep only template structure and reset values.
        const templateChild = ctrl.at(0);
        if (templateChild instanceof FormControl) {
          newArray.push(
            new FormControl(
              this.getBlankValue(templateChild.value),
              templateChild.validator,
              templateChild.asyncValidator
            )
          );
        } else if (templateChild instanceof FormGroup) {
          newArray.push(this.cloneFormGroup(templateChild));
        }

        cloned.addControl(key, newArray);
      }
    });

    return cloned;
  }

  private getBlankValue(currentValue: any): any {
    if (typeof currentValue === 'boolean') return false;
    if (Array.isArray(currentValue)) return [];
    return '';
  }
}
