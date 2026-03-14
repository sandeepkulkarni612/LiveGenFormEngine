import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-support-section',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="px-6 py-4 border-b border-gray-700">
      <h3 class="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Support</h3>
      <ul class="space-y-2">
        <li><a href="#" class="text-xs text-gray-300 hover:text-blue-400 transition">📚 Documentation</a></li>
        <li><a href="#" class="text-xs text-gray-300 hover:text-blue-400 transition">🔌 API Reference</a></li>
        <li><a href="#" class="text-xs text-gray-300 hover:text-blue-400 transition">🎫 Support Ticket</a></li>
        <li><a href="#" class="text-xs text-gray-300 hover:text-blue-400 transition">❓ FAQs</a></li>
      </ul>
    </div>
  `,
  styles: []
})
export class SupportSectionComponent {}
