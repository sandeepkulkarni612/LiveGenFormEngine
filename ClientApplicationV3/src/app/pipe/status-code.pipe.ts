import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'statusCode',
  standalone: true
})
export class StatusCodePipe implements PipeTransform {

  transform(value: string, format: any): string {
    var flag = format.split(':');
    var code = flag[0].split('/');
    var status = flag[1].split('/');
    const index = code.findIndex((v: any) => v === value);
    return status[index];
  }

}
