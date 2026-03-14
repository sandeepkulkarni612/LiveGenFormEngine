
import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'timeFormat', standalone: true })
export class TimeFormatPipe implements PipeTransform {
  transform(value: string, format: string): string {
    const time = value.split(':').map(Number);

    switch (format) {
      case 'HH:mm':
        return addZero(time[0]) + ':' + addZero(time[1]);
      case 'HH:mm:ss':
        return addZero(time[0]) + ':' + addZero(time[1]) + ':' + addZero(time[2]);
      case 'hh:mm a': {
        const hours = time[0] % 12 || 12;
        const period = time[0] >= 12 ? 'PM' : 'AM';
        return addZero(hours) + ':' + addZero(time[1]) + ' ' + period;
      }
      case 'hh:mm:ss a': {
        const hours = time[0] % 12 || 12;
        const period = time[0] >= 12 ? 'PM' : 'AM';
        return addZero(hours) + ':' + addZero(time[1]) + ':' + addZero(time[2]) + ' ' + period;
      }
      // case 'HH:mm:ss.SSS':
      //   return addZero(time[0]) + ':' + addZero(time[1]) + ':' + addZero(time[2]) + '.' + addZero(time[3] || 0, 3);
      // case 'HH:mm:ss,SSS':
      //   return addZero(time[0]) + ':' + addZero(time[1]) + ':' + addZero(time[2]) + ',' + addZero(time[3] || 0, 3);
      default:
        return 'Invalid Format'
    }
  }
}
function addZero(num: number, length: number = 2): string {
  return num.toString().padStart(length, '0');
}

