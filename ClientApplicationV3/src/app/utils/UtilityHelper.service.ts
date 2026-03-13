import { Injectable } from '@angular/core';



@Injectable({
  providedIn: 'root'
})
export class UtilityHelperService {

  toCamelCaseKeys(obj: any): any {
    if (Array.isArray(obj)) {
      return obj.map(v => this.toCamelCaseKeys(v));
    }
    else if (obj !== null && typeof obj === 'object') {
      return Object.fromEntries(
        Object.entries(obj).map(([key, value]) => [
          key
            .replace(/[_\s]+(.)?/g, (_, c) => c ? c.toUpperCase() : '')
            .replace(/^(.)/, m => m.toLowerCase()),
          this.toCamelCaseKeys(value)
        ])
      );
    }
    return obj;
  }

}
