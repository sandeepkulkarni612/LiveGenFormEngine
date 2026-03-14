import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [CommonModule],
  template: `
    <footer class="bg-gray-900 text-gray-300 border-t border-gray-800">
      <div class="w-full mx-auto px-2 py-2">
        <!-- Main Footer Content -->
        <!-- <div class="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8"> -->
          <!-- Company Info -->
          <!-- <div>
            <div class="flex items-center gap-2 mb-4">
              <div class="w-10 h-10 bg-linear-to-r from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
                <span class="text-white font-bold">DF</span>
              </div>
              <span class="text-lg font-bold text-white">Dynamic Forms</span>
            </div>
            <p class="text-sm text-gray-400">
              Building powerful, dynamic form solutions for modern applications.
            </p>
          </div> -->

          <!-- Quick Links -->
          <!-- <div>
            <h3 class="font-semibold text-white mb-4">Quick Links</h3>
            <ul class="space-y-2 text-sm">
              <li><a href="#" class="hover:text-blue-400 transition">Dashboard</a></li>
              <li><a href="#" class="hover:text-blue-400 transition">Forms</a></li>
              <li><a href="#" class="hover:text-blue-400 transition">Form Builder</a></li>
              <li><a href="#" class="hover:text-blue-400 transition">Settings</a></li>
            </ul>
          </div> -->

          <!-- Support -->
          <!-- <div>
            <h3 class="font-semibold text-white mb-4">Support</h3>
            <ul class="space-y-2 text-sm">
              <li><a href="#" class="hover:text-blue-400 transition">Documentation</a></li>
              <li><a href="#" class="hover:text-blue-400 transition">API Reference</a></li>
              <li><a href="#" class="hover:text-blue-400 transition">Support Ticket</a></li>
              <li><a href="#" class="hover:text-blue-400 transition">FAQs</a></li>
            </ul>
          </div> -->

          <!-- Contact Info -->
          <!-- <div>
            <h3 class="font-semibold text-white mb-4">Contact Us</h3>
            <ul class="space-y-2 text-sm">
              <li class="flex items-center gap-2">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path>
                </svg>
                <a href="mailto:support@dynamicforms.com" class="hover:text-blue-400 transition">support@dynamicforms.com</a>
              </li>
              <li class="flex items-center gap-2">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"></path>
                </svg>
                <a href="tel:+1-555-123-4567" class="hover:text-blue-400 transition">+1-555-123-4567</a>
              </li>
              <li class="flex items-center gap-2">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
                </svg>
                <span>123 Tech Street, San Francisco, CA</span>
              </li>
            </ul>
          </div> 
        </div> -->

        <!-- Social Links -->
        <!-- <div class="border-t border-gray-800 pt-8 mb-8">
          <div class="flex justify-center gap-6 mb-6">
            <a href="#" class="text-gray-400 hover:text-blue-400 transition">
              <svg class="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"></path>
              </svg>
            </a>
            <a href="#" class="text-gray-400 hover:text-blue-400 transition">
              <svg class="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                <path d="M23 3a10.9 10.9 0 01-3.14 1.53 4.48 4.48 0 00-7.86 3v1A10.66 10.66 0 013 4s-4 9 5 13a11.64 11.64 0 01-7 2s9 5 20 5a9.5 9.5 0 00-9-5.5c4.75 2.25 7-7 7-7a10.6 10.6 0 01-1-9z"></path>
              </svg>
            </a>
            <a href="#" class="text-gray-400 hover:text-blue-400 transition">
              <svg class="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"></path>
              </svg>
            </a>
            <a href="#" class="text-gray-400 hover:text-blue-400 transition">
              <svg class="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.475-2.236-1.986-2.236-1.081 0-1.722.722-2.004 1.418-.103.249-.129.597-.129.946v5.441h-3.554s.05-8.81 0-9.728h3.554v1.375c.427-.659 1.191-1.599 2.898-1.599 2.117 0 3.704 1.385 3.704 4.362v5.59zM5.337 9.433c-1.144 0-1.915-.759-1.915-1.71 0-.955.77-1.71 1.958-1.71 1.188 0 1.914.755 1.938 1.71 0 .951-.75 1.71-1.981 1.71zm1.946 10.019H3.39V9.724h3.893v9.728zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.225 0z"></path>
              </svg>
            </a>
          </div>
        </div> -->

        <!-- Bottom Footer -->
        <div class="border-t border-gray-800 pt-0 flex flex-col md:flex-row justify-between items-center text-sm text-gray-400">
          <div class="mb-2 md:mb-0">
            <p>&copy; {{ currentYear }} Dynamic Forms. All rights reserved.</p>
          </div>
          <div class="flex gap-6">
            <a href="#" class="hover:text-gray-200 transition">Privacy Policy</a>
            <a href="#" class="hover:text-gray-200 transition">Terms of Service</a>
            <a href="#" class="hover:text-gray-200 transition">Cookie Policy</a>
          </div>
        </div>
      </div>
    </footer>
  `,
  styles: []
})
export class FooterComponent {
  currentYear = new Date().getFullYear();
}
