import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-company-info',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="px-6 py-4 border-b border-gray-700">
      <div class="flex items-center gap-2 mb-3">
        <div class="w-8 h-8 bg-linear-to-r from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
          <span class="text-white font-bold text-xs">DF</span>
        </div>
        <span class="text-sm font-bold text-white">Dynamic Forms</span>
      </div>
      <p class="text-xs text-gray-400 leading-relaxed">
        Building powerful, dynamic form solutions for modern applications.
      </p>
    </div>
  `,
  styles: []
})
export class CompanyInfoComponent {}
