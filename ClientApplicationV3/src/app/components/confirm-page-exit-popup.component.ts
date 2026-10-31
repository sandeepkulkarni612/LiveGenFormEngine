import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-confirm-page-exit-popup',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
      (click)="stay.emit()">
      <section role="alertdialog" aria-modal="true" aria-labelledby="page-exit-title"
        class="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl"
        (click)="$event.stopPropagation()">
        <h2 id="page-exit-title" class="text-lg font-semibold text-slate-900">Leave this page?</h2>
        <p class="mt-2 text-sm text-slate-600">{{ message }}</p>
        <div class="mt-6 flex justify-end gap-3">
          <button type="button" (click)="stay.emit()"
            class="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            Stay
          </button>
          <button type="button" (click)="leave.emit()"
            class="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700">
            Leave
          </button>
        </div>
      </section>
    </div>
  `
})
export class ConfirmPageExitPopupComponent {
  @Input() message = '';
  @Output() stay = new EventEmitter<void>();
  @Output() leave = new EventEmitter<void>();
}
