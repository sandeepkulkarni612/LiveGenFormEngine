import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'formatedText',
  standalone: true
})

export class FormatedTextPipe implements PipeTransform {

  transform(value: string, format: any): string {
    var result = '';
    if (value !== '' || value.length != 0) {
      if (format === '*') {
        var len = value.length;
        for (var i = 0; i < len; i++) {
          result += '*'
        }
      }
      else if (format === '#') {
        var len = value.length;
        for (var i = 0; i < len; i++) {
          result += '#'
        }
      }
      else
        if (format !== null) {
          if (format.includes('@')) {
            return maskEmail(format, value);
          }
          else if (format.includes('*')) {
            return maskMobile(format, value);
          }
          // var temp2 = format.split('-');
          // var str1 = value.substring(0, temp2[0])
          //  var str2 = value.substring(0, temp2[0])
          //  var str3 = value.substring(, temp2[2])
          // var formatReplacement = format.split(':');
          // const regExp = new RegExp(formatReplacement[0], formatReplacement[1] || '');
          //return value.replace(regExp, formatReplacement[2]);

        }
        else if (format === null || format === '') {
          result = value;
        }
    }
    else {
      result = ''
    }
    return result;
  }

}

function maskMobile(format: string, mobile: string): string {
  let temp2 = format.split('-');
  let number1 = Number.parseInt(temp2[0], 10);
  let number2 = Number.parseInt(temp2[2], 10);
  let temp4 = format.split('*');
  const maskedUser = mobile.substring(0, number1) + '***' + mobile.substring(mobile.length - number2);
  return `${maskedUser}`;
}


function maskEmail(format: string, email: string): string {
  let temp2 = format.split('-');
  let number1 = Number.parseInt(temp2[0], 10)
  let number2 = Number.parseInt(temp2[2], 10)
  const [user, domain] = email.split('@');
  const maskedUser = user.substring(0, number1) + '***' + user.substring(user.length - number2);
  return `${maskedUser}@${domain}`;
}


//\d: g:*

