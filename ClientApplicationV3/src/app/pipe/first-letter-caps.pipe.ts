import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'firstLetterCaps',
  standalone: true
})
export class FirstLetterCapsPipe implements PipeTransform {

  transform(value: string): any {
    var sub = value.substring(1, value.length);
    return value.charAt(0).toString().toUpperCase().concat(sub.toLowerCase());
  }
}
