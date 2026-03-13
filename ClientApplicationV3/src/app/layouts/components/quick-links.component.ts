import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-quick-links',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="px-6 py-4 border-b border-gray-700">
      <h3 class="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Quick Links</h3>
      <ul class="space-y-2">
        <li><a href="/" class="text-xs text-gray-300 hover:text-blue-400 transition">📊 Dashboard</a></li>
        <li><a href="/forms" class="text-xs text-gray-300 hover:text-blue-400 transition">📋 Forms</a></li>
        <li><a href="/builder" class="text-xs text-gray-300 hover:text-blue-400 transition">⚙️ Form Builder</a></li>
        <li><a href="#" class="text-xs text-gray-300 hover:text-blue-400 transition">⚡ Settings</a></li>
      </ul>
    </div>
  `,
  styles: []
})
export class QuickLinksComponent {}
