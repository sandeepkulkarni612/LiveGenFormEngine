import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="p-8">
      <!-- Welcome Section -->
      <div class="mb-8">
        <h1 class="text-4xl font-bold text-gray-800 mb-2">Dashboard</h1>
        <p class="text-gray-600">Welcome back! Here's your form activity overview.</p>
      </div>

      <!-- Stats Cards -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <!-- Card 1: Total Forms -->
        <div class="bg-white rounded-lg shadow p-6 hover:shadow-lg transition">
          <div class="flex items-center justify-between mb-4">
            <div class="text-3xl">📊</div>
            <span class="text-sm text-gray-500">+5% from last week</span>
          </div>
          <h3 class="text-gray-600 text-sm font-medium mb-1">Total Forms</h3>
          <p class="text-3xl font-bold text-gray-800">24</p>
        </div>

        <!-- Card 2: Form Responses -->
        <div class="bg-white rounded-lg shadow p-6 hover:shadow-lg transition">
          <div class="flex items-center justify-between mb-4">
            <div class="text-3xl">📝</div>
            <span class="text-sm text-gray-500">+12% from last week</span>
          </div>
          <h3 class="text-gray-600 text-sm font-medium mb-1">Form Responses</h3>
          <p class="text-3xl font-bold text-gray-800">156</p>
        </div>

        <!-- Card 3: Active Users -->
        <div class="bg-white rounded-lg shadow p-6 hover:shadow-lg transition">
          <div class="flex items-center justify-between mb-4">
            <div class="text-3xl">👥</div>
            <span class="text-sm text-gray-500">+8% from last week</span>
          </div>
          <h3 class="text-gray-600 text-sm font-medium mb-1">Active Users</h3>
          <p class="text-3xl font-bold text-gray-800">342</p>
        </div>

        <!-- Card 4: Completion Rate -->
        <div class="bg-white rounded-lg shadow p-6 hover:shadow-lg transition">
          <div class="flex items-center justify-between mb-4">
            <div class="text-3xl">✅</div>
            <span class="text-sm text-gray-500">+2% from last week</span>
          </div>
          <h3 class="text-gray-600 text-sm font-medium mb-1">Completion Rate</h3>
          <p class="text-3xl font-bold text-gray-800">87%</p>
        </div>
      </div>

      <!-- Main Content -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <!-- Charts Section -->
        <div class="lg:col-span-2">
          <div class="bg-white rounded-lg shadow p-6">
            <h2 class="text-lg font-semibold text-gray-800 mb-4">Form Submissions Trend</h2>
            <div class="h-64 bg-linear-to-b from-gray-50 to-gray-100 rounded flex items-center justify-center text-gray-400">
              <p>Chart visualization coming soon...</p>
            </div>
          </div>
        </div>

        <!-- Recent Activity -->
        <div class="bg-white rounded-lg shadow p-6">
          <h2 class="text-lg font-semibold text-gray-800 mb-4">Recent Activity</h2>
          <div class="space-y-4">
            <div class="flex items-center gap-3 pb-4 border-b">
              <div class="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center text-blue-600">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path>
                </svg>
              </div>
              <div class="flex-1">
                <p class="text-sm font-medium text-gray-800">New form created</p>
                <p class="text-xs text-gray-500">2 hours ago</p>
              </div>
            </div>
            <div class="flex items-center gap-3 pb-4 border-b">
              <div class="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center text-green-600">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
                </svg>
              </div>
              <div class="flex-1">
                <p class="text-sm font-medium text-gray-800">Response submitted</p>
                <p class="text-xs text-gray-500">4 hours ago</p>
              </div>
            </div>
            <div class="flex items-center gap-3 pb-4 border-b">
              <div class="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center text-purple-600">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path>
                </svg>
              </div>
              <div class="flex-1">
                <p class="text-sm font-medium text-gray-800">Report generated</p>
                <p class="text-xs text-gray-500">1 day ago</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Quick Actions -->
      <div class="mt-8 bg-linear-to-r from-blue-500 to-purple-600 rounded-lg shadow-lg p-8 text-white">
        <h2 class="text-2xl font-bold mb-4">Quick Actions</h2>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button class="bg-white bg-opacity-20 hover:bg-opacity-30 transition px-6 py-3 rounded font-medium flex items-center justify-center gap-2">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path>
            </svg>
            Create New Form
          </button>
          <button class="bg-white bg-opacity-20 hover:bg-opacity-30 transition px-6 py-3 rounded font-medium flex items-center justify-center gap-2">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
            </svg>
            View Templates
          </button>
          <button class="bg-white bg-opacity-20 hover:bg-opacity-30 transition px-6 py-3 rounded font-medium flex items-center justify-center gap-2">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
            </svg>
            View Analytics
          </button>
        </div>
      </div>
    </div>
  `,
  styles: []
})
export class DashboardComponent {}
