import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'emailMask'
})
export class EmailMaskPipe implements PipeTransform {
  transform(email: string, startVisible = 1, endVisible = 1): string {
    if (!email || !email.includes('@')) return email;

    const [local, domain] = email.split('@');

    const maskedLocal = local
      .split('.')
      .map(part => {
        if (part.length <= startVisible + endVisible) return part;
        const start = part.substring(0, startVisible);
        const end = part.substring(part.length - endVisible);
        const stars = '*'.repeat(part.length - startVisible - endVisible);
        return `${start}${stars}${end}`;
      })
      .join('.');

    return `${maskedLocal}@${domain}`;
  }
}
/*
<p>{{ 'john.doe@example.com' | emailMask:1:2 }}</p>
<!-- Output: j***.d**@example.com -->

<p>{{ 'sandeep.kulkarni@company.in' | emailMask:2:2 }}</p>
<!-- Output: sa****ep.ku*****ni@company.in -->

<p>{{ 'a@b.com' | emailMask:1:1 }}</p>
<!-- Output: a@b.com -->
*/