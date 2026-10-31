import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-contact-info',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="px-6 py-4 border-b border-gray-700">
      <h3 class="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Contact Us</h3>
      <ul class="space-y-2">
        <li class="flex items-center gap-2">
          <svg class="w-3 h-3 text-blue-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path>
          </svg>
          <a href="mailto:support@livegentechnologies.com, support@livegentechnologies.com" class="text-xs text-gray-300 hover:text-blue-400 transition truncate">support&#64;livegentechnologies.com, support&#64;livegentechnologies.com</a>
        </li>
        <li class="flex items-center gap-2">
          <svg class="w-3 h-3 text-green-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"></path>
          </svg>
          <a href="tel:+1-555-123-4567" class="text-xs text-gray-300 hover:text-blue-400 transition">+1-555-123-4567</a>
        </li>
        <li class="flex items-center gap-2">
          <svg class="w-3 h-3 text-red-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
          </svg>
          <span class="text-xs text-gray-300 truncate">123 Tech Street, CA</span>
        </li>
      </ul>
    </div>
  `,
  styles: []
})
export class ContactInfoComponent {}
