import { FormBuilderDragDropComponent2 } from './form-builder-drag-drop2.component';

describe('AI form import', () => {
  it('preserves unrelated empty containers when moving nested currency fields', () => {
    const component: FormBuilderDragDropComponent2 = Object.create(FormBuilderDragDropComponent2.prototype);
    const field = (type: string, name: string, fields?: typeof component.designedFields) => ({
      id: name, type, name, label: name, fields,
      isRequired: false, isEnable: true, isVisible: true, fieldLock: false,
      regexPattern: '', controlCss: '', errorMessage: ''
    });
    const result = component['hoistNestedCurrencyFields']([
      field('section', 'empty', []),
      field('section', 'amounts', [field('currency', 'cost')]),
      field('section', 'details', [field('text', 'description'), field('currency', 'price')]),
      field('repeater', 'empty_repeater', [])
    ]);

    expect(result.hoistedCount).toBe(2);
    expect(result.fields.map(item => item.name)).toEqual(['empty', 'details', 'empty_repeater', 'cost', 'price']);
    expect(result.fields[1].fields?.map(item => item.name)).toEqual(['description']);
  });
});
