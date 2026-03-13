import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'regexPattern'
})
export class RegexPatternPipe implements PipeTransform {
  transform(value: any, mask: string): string {
    if (!value || !mask) return '';

    const strValue = value.toString();
    const chars = strValue.replace(/[^a-zA-Z0-9]/g, '').split('');

    let result = '';
    let charIndex = 0;

    for (let i = 0; i < mask.length; i++) {
      const m = mask[i];

      if (m === '#') {
        while (charIndex < chars.length && !/\d/.test(chars[charIndex])) {
          charIndex++;
        }
        if (charIndex < chars.length) {
          result += chars[charIndex++];
        } else {
          break;
        }
      } else if (m === 'A') {
        while (charIndex < chars.length && !/[a-zA-Z]/.test(chars[charIndex])) {
          charIndex++;
        }
        if (charIndex < chars.length) {
          result += chars[charIndex++];
        } else {
          break;
        }
      } else if (m === '*') {
        if (charIndex < chars.length) {
          result += chars[charIndex++];
        } else {
          break;
        }
      } else {
        result += m; // literal characters like "-" or " "
      }
    }

    return result;
  }


}

// ✅ PhoneMaskPipe
@Pipe({ name: 'phoneMask' })
export class PhoneMaskPipe implements PipeTransform {
  transform(value: string): string {
    if (!value) return '';
    const digits = value.replace(/\D/g, '');
    const part1 = digits.slice(0, 3);
    const part2 = digits.slice(3, 6);
    const part3 = digits.slice(6, 10);
    return `(${part1}) ${part2}${part3 ? '-' + part3 : ''}`;
  }
}

// ✅ CreditCardMaskPipe
@Pipe({ name: 'creditCardMask' })
export class CreditCardMaskPipe implements PipeTransform {
  transform(value: string): string {
    return value.replace(/\d(?=\d{4})/g, '*').replace(/(.{4})/g, '$1 ').trim();
  }
}

// ✅ SlugifyPipe
@Pipe({ name: 'slugify' })
export class SlugifyPipe implements PipeTransform {
  transform(value: string): string {
    if (!value) return '';
    return value.toLowerCase().trim().replace(/[\s\W-]+/g, '-').replace(/^-+|-+$/g, '');
  }
}

// ✅ TitleCasePipe
@Pipe({ name: 'titleCaseCustom' })
export class TitleCaseCustomPipe implements PipeTransform {
  transform(value: string): string {
    return value.replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.substring(1).toLowerCase());
  }
}

// ✅ StripHtmlPipe
@Pipe({ name: 'stripHtml' })
export class StripHtmlPipe implements PipeTransform {
  transform(value: string): string {
    return value.replace(/<[^>]*>/g, '');
  }
}

// ✅ JsonPrettyPipe
@Pipe({ name: 'jsonPretty' })
export class JsonPrettyPipe implements PipeTransform {
  transform(value: any): string {
    return JSON.stringify(value, null, 2);
  }
}

// ✅ FileSizePipe
@Pipe({ name: 'fileSize' })
export class FileSizePipe implements PipeTransform {
  transform(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
}

// ✅ DurationPipe
@Pipe({ name: 'duration' })
export class DurationPipe implements PipeTransform {
  transform(value: number): string {
    const h = Math.floor(value / 3600);
    const m = Math.floor((value % 3600) / 60);
    const s = value % 60;
    return [h, m, s].map(v => v.toString().padStart(2, '0')).join(':');
  }
}

// ✅ TruncateMiddlePipe
@Pipe({ name: 'truncateMiddle' })
export class TruncateMiddlePipe implements PipeTransform {
  transform(value: string, visibleStart = 3, visibleEnd = 3): string {
    if (!value || value.length <= visibleStart + visibleEnd) return value;
    return value.slice(0, visibleStart) + '...' + value.slice(-visibleEnd);
  }
}

// ✅ UppercaseFirstPipe
@Pipe({ name: 'uppercaseFirst' })
export class UppercaseFirstPipe implements PipeTransform {
  transform(value: string): string {
    return value ? value.charAt(0).toUpperCase() + value.slice(1) : '';
  }
}

// ✅ LowercaseFirstPipe
@Pipe({ name: 'lowercaseFirst' })
export class LowercaseFirstPipe implements PipeTransform {
  transform(value: string): string {
    return value ? value.charAt(0).toLowerCase() + value.slice(1) : '';
  }
}

// ✅ SafeHtmlPipe
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
@Pipe({ name: 'safeHtml' })
export class SafeHtmlPipe implements PipeTransform {
  constructor(private sanitizer: DomSanitizer) { }
  transform(value: string): SafeHtml {
    return this.sanitizer.bypassSecurityTrustHtml(value);
  }
}

// ✅ MaskIpAddressPipe
@Pipe({ name: 'maskIp' })
export class MaskIpAddressPipe implements PipeTransform {
  transform(value: string): string {
    return value.replace(/(\d+)(\.\d+)(\.\d+)(\.\d+)/, '$1.***.***$4');
  }
}

// ✅ CreditCardTypePipe
@Pipe({ name: 'cardType' })
export class CreditCardTypePipe implements PipeTransform {
  transform(cardNumber: string): string {
    if (/^4/.test(cardNumber)) return 'Visa';
    if (/^5[1-5]/.test(cardNumber)) return 'MasterCard';
    if (/^3[47]/.test(cardNumber)) return 'American Express';
    return 'Unknown';
  }
}

// ✅ CurrencySymbolPipe
@Pipe({ name: 'currencySymbol' })
export class CurrencySymbolPipe implements PipeTransform {
  transform(code: string): string {
    const symbols: any = { USD: '$', EUR: '€', GBP: '£', INR: '₹' };
    return symbols[code.toUpperCase()] || code;
  }
}

// ✅ EscapeSpecialCharsPipe
@Pipe({ name: 'escapeRegex' })
export class EscapeSpecialCharsPipe implements PipeTransform {
  transform(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
}

// ✅ HexToRgbPipe
@Pipe({ name: 'hexToRgb' })
export class HexToRgbPipe implements PipeTransform {
  transform(hex: string): string {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? `rgb(${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)})` : hex;
  }
}

// ✅ RgbToHexPipe
@Pipe({ name: 'rgbToHex' })
export class RgbToHexPipe implements PipeTransform {
  transform(rgb: string): string {
    const result = rgb.match(/\d+/g);
    return result ? `#${result.map(x => (+x).toString(16).padStart(2, '0')).join('')}` : rgb;
  }
}

// ✅ RemoveWhitespacePipe
@Pipe({ name: 'removeWhitespace' })
export class RemoveWhitespacePipe implements PipeTransform {
  transform(value: string): string {
    return value.replace(/\s+/g, '');
  }
}

// ✅ MaskDatePipe
@Pipe({ name: 'maskDate' })
export class MaskDatePipe implements PipeTransform {
  transform(value: string): string {
    return value.replace(/(\d{4})-(\d{2})-(\d{2})/, '$1-**-**');
  }
}



/*

<!-- Only letters, works -->
<p>{{ 'dssdfsdfdfssdfsdfdsfsfdsfdf' | mask:'AAAAA-AAAAA' }}</p>
<!-- Output: dssdf-sdfdf -->

<!-- Mixed alphanumerics -->
<p>{{ 'abc1234xyz' | mask:'AAA-####-AAA' }}</p>
<!-- Output: abc-1234-xyz -->

<!-- Only digits -->
<p>{{ '1234567890' | mask:'#####-#####' }}</p>
<!-- Output: 12345-67890 -->

<!-- More characters than mask → ignored -->
<p>{{ 'ABCDEFG123456789' | mask:'AA-##-AA' }}</p>
<!-- Output: AB-12-CD -->

<p>{{ '1234567890' | mask: '#####-#####' }}</p>
<!-- Output: 12345-67890 -->

<p>{{ 'AB1234CD' | mask: 'AA-####-AA' }}</p>
<!-- Output: AB-1234-CD -->

<p>{{ 'XYZ123' | mask: '*** ***' }}</p>
<!-- Output: XYZ 123 -->

<p>{{ 'A1B2C3' | mask: 'A#A#A#' }}</p>
<!-- Output: A1B2C3 -->



{{ '9876543210' | phoneMask }}
<!-- Output: (987) 654-3210 -->

{{ '1234567812345678' | creditCardMask }}
<!-- Output: **** **** **** 5678 -->

{{ 'Hello Angular Pipes!' | slugify }}
<!-- Output: hello-angular-pipes -->

{{ 'angular custom pipe demo' | titleCaseCustom }}
<!-- Output: Angular Custom Pipe Demo -->

{{ '<h1>Hello</h1><b>World</b>' | stripHtml }}
<!-- Output: HelloWorld -->

<pre>{{ { name: 'John', age: 30 } | jsonPretty }}</pre>
<!-- Output:
{
  "name": "John",
  "age": 30
}
-->

{{ 1048576 | fileSize }}
<!-- Output: 1 MB -->

{{ 3661 | duration }}
<!-- Output: 01:01:01 -->

{{ 'abcdefghijklm' | truncateMiddle:3:3 }}
<!-- Output: abc...klm -->

{{ 'angular' | uppercaseFirst }}
<!-- Output: Angular -->

{{ 'Angular' | lowercaseFirst }}
<!-- Output: angular -->

<div [innerHTML]="'<b>Safe Content</b>' | safeHtml"></div>
<!-- Output: renders bold Safe Content safely -->

{{ '192.168.1.1' | maskIp }}
<!-- Output: 192.***.***.1 -->

{{ '4111111111111111' | cardType }}
<!-- Output: Visa -->

{{ 'inr' | currencySymbol }}
<!-- Output: ₹ -->

{{ 'abc.*?' | escapeRegex }}
<!-- Output: abc\\.\\*\\? -->

{{ '#FF5733' | hexToRgb }}
<!-- Output: rgb(255,87,51) -->

{{ 'rgb(255,87,51)' | rgbToHex }}
<!-- Output: #ff5733 -->

{{ '  hello world  ' | removeWhitespace }}
<!-- Output: helloworld -->

{{ '2025-06-05' | maskDate }}
<!-- Output: 2025-**-** -->

*/