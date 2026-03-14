import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'addSpaceAfterCapital',
  standalone: true
})
export class AddSpaceAfterCapitalPipe implements PipeTransform {
  transform(value: string): string {
    if (!value) {
      return value;
    }
    value = value.charAt(0).toUpperCase() + value.slice(1);
    return value.replace(/([A-Z])(?!\s)/g, ' $1').trim();
  }
}
