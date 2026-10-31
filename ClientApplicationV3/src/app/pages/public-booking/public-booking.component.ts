import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { CalendarEventsService, PublicBookingRequest } from '../../services/CalendarEvents.service';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';

interface PublicBookingEvent {
  recordId: string;
  eventTitle: string;
  eventDescription: string;
  eventLocation: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  eventColor: string;
  isAllDay: boolean;
}

interface PublicBookingSlot {
  label: string;
  startTime: string;
  endTime: string;
  recordId: string;
  isBooked?: boolean;
}

@Component({
  selector: 'app-public-booking',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="min-h-screen bg-linear-to-br from-slate-100 via-white to-sky-50 p-4 md:p-8">
      <div class="w-full rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div class="border-b border-slate-200 px-6 py-5">
          <h1 class="text-2xl font-bold text-slate-800">Book an Appointment</h1>
          <p class="mt-1 text-sm text-slate-500">Choose a date, select a duration, and pick an open time slot. Existing bookings are hidden automatically.</p>
        </div>

        <div class="grid gap-6 p-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div *ngIf="!bookingSubmitted" class="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div *ngIf="!bookingSubmitted" class="grid grid-cols-1 md:grid-cols-2 gap-4">

              <!-- Select Date -->
              <div>
                <label class="block text-sm font-semibold text-slate-700">
                  Select Date
                </label>

                <input
                  [(ngModel)]="selectedDate"
                  (ngModelChange)="onDateChange($event)"
                  type="date"
                  class="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-400 focus:outline-none"
                />
                <div class="mt-2 text-xs font-medium text-slate-500">Selected date: {{ selectedDateDisplay }}</div>
              </div>

              <!-- Duration -->
              <div>
                <label class="block text-sm font-semibold text-slate-700">
                  Duration
                </label>

                <select
                  [(ngModel)]="durationMinutes"
                  (ngModelChange)="onDurationChange($event)"
                  class="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-400 focus:outline-none"
                >
                  <option [ngValue]="15">15 minutes</option>
                  <option [ngValue]="30">30 minutes</option>
                  <option [ngValue]="60">1 hour</option>
                  <option [ngValue]="120">2 hours</option>
                  <option [ngValue]="180">3 hours</option>
                  <option [ngValue]="240">4 hours</option>
                  <option [ngValue]="360">6 hours</option>
                  <option [ngValue]="720">Full day (8:00 AM - 8:00 PM)</option>
                </select>
              </div>

            </div>

           <div *ngIf="!bookingSubmitted" class="mt-4">
              <label class="text-sm font-semibold text-slate-700">
                Available Slots
              </label>

              <div class="mt-2">

                <!-- Loading -->
                <div *ngIf="isLoading"
                     class="rounded-lg border border-dashed border-slate-300 bg-white p-3 text-sm text-slate-500">
                  Loading slots...
                </div>

                <!-- No Slots -->
                <div *ngIf="!isLoading && availableSlots.length === 0"
                     class="rounded-lg border border-dashed border-slate-300 bg-white p-3 text-sm text-slate-500">
                  No available slots for the selected date and duration.
                </div>

                <!-- <div *ngIf="!isLoading && bookedSlots.length > 0" class="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <div class="text-sm font-semibold text-amber-700">Booked times</div>
                  <div class="mt-2 flex flex-wrap gap-2">
                    <span *ngFor="let slot of bookedSlots" class="rounded-full border border-amber-200 bg-white px-2.5 py-1 text-xs font-medium text-amber-700">
                      {{ slot.label }}
                    </span>
                  </div>
                </div> -->

                <!-- Slot Grid -->
                <div
                  *ngIf="!isLoading && availableSlots.length > 0"
                  class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">

                  <button
                    *ngFor="let slot of availableSlots"
                    type="button"
                    (click)="selectSlot(slot)"
                    class="rounded-lg border border-slate-200 bg-white p-3 text-center shadow-sm transition-all
                           hover:border-sky-500 hover:bg-sky-50 hover:shadow-md">

                    <div class="font-semibold text-slate-800">
                      {{ slot.label }}
                    </div>

                    <!-- <div class="mt-1 text-xs text-slate-500">
                      {{ slot.startTime }} - {{ slot.endTime }}
                    </div> -->

                  </button>

                </div>

              </div>
            </div>
          </div>

          <div class="rounded-xl border border-slate-200 bg-white p-4">
            <h2 class="text-lg font-semibold text-slate-800">Booking details</h2>
            <div *ngIf="bookingSubmitted" class="mt-4 space-y-4">
              <div class="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                Your booking request was submitted successfully.
              </div>
              <button type="button" (click)="startNewBooking()" class="w-full rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500">
                New booking
              </button>
              <button type="button" (click)="closeBookingWindow()" class="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
                Close window
              </button>
            </div>
            <div *ngIf="!bookingSubmitted && (selectedSlot || isNewBookingMode)" class="mt-4 space-y-3 text-sm text-slate-600">
              <div *ngIf="selectedSlot" class="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                <div class="text-sm font-semibold text-emerald-700">Selected slot</div>
                <div class="mt-1 text-slate-800">{{ selectedSlot.label }}</div>
              </div>
              <div *ngIf="!selectedSlot" class="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3 text-slate-500">
                Select an available slot to continue.
              </div>
              <div>
                <label class="text-sm font-semibold text-slate-700">Your name</label>
                <input [(ngModel)]="guestName" type="text" class="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-sky-400" placeholder="Enter your name" />
              </div>
              <div>
                <label class="text-sm font-semibold text-slate-700">Your email</label>
                <input [(ngModel)]="guestEmail" type="email" class="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-sky-400" placeholder="Enter your email" />
              </div>
              <div>
                <label class="text-sm font-semibold text-slate-700">Your mobile number</label>
                <input [(ngModel)]="guestMobileNumber" type="tel" autocomplete="tel" class="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-sky-400" placeholder="Enter your mobile number" />
              </div>
              <div>
                <label class="text-sm font-semibold text-slate-700">Notes</label>
                <textarea [(ngModel)]="guestNotes" rows="3" class="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-sky-400" placeholder="Any details for the appointment"></textarea>
              </div>
              <button type="button" (click)="submitBooking()" [disabled]="!selectedSlot" class="w-full rounded-lg bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-500 disabled:cursor-not-allowed disabled:opacity-50">
                Confirm booking
              </button>
            </div>
            <div *ngIf="!bookingSubmitted && !selectedSlot && !isNewBookingMode" class="mt-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-500">
              Pick an open slot from the list to continue.
            </div>
          </div>
        </div>
      </div>
    </div>
  `
})
export class PublicBookingComponent implements OnInit {
  events: PublicBookingEvent[] = [];
  availableSlots: PublicBookingSlot[] = [];
  bookedSlots: PublicBookingSlot[] = [];
  ownerUserEmail = '';
  selectedDate = this.toDateInputValue(new Date());
  selectedSlot: PublicBookingSlot | null = null;
  bookingSubmitted = false;
  isNewBookingMode = false;
  guestName = '';
  guestEmail = '';
  guestMobileNumber = '';
  guestNotes = '';
  isLoading = false;
  durationMinutes = 30;

  constructor(
    private calendarEventsService: CalendarEventsService,
    private toastr: ToastrNotificationService,
    private route: ActivatedRoute,
    private cdr: ChangeDetectorRef
  ) {}

  async ngOnInit(): Promise<void> {
    this.route.queryParamMap.subscribe(async (params) => {
      const date = params.get('date');
      this.ownerUserEmail = (params.get('userEmail') || '').trim();
      if (date) {
        this.selectedDate = date;
      }
      await this.onDateChange(this.selectedDate);
    });
  }

  async loadEvents(): Promise<void> {
    this.isLoading = true;
    try {
      const allEvents = await this.calendarEventsService.listPublicEvents(this.ownerUserEmail);
      this.events = this.normalizeEvents(allEvents);
    } catch {
      this.toastr.showError('Unable to load booking slots right now.');
    } finally {
      this.isLoading = false;
    }
  }

  async onDateChange(newDate: string): Promise<void> {
    this.selectedDate = newDate;
    await this.loadEvents();
    this.calculateSlots();
  }

  private calculateSlots(): void {
    const normalizedSelectedDate = this.normalizeDateValue(this.selectedDate);

    const bookedRanges = this.events
      .filter((event) => this.normalizeDateValue(event.eventDate) === normalizedSelectedDate && !event.isAllDay && event.startTime && event.endTime)
      .map((event) => ({
        startMinutes: this.timeToMinutes(event.startTime),
        endMinutes: this.timeToMinutes(event.endTime)
      }));

    this.bookedSlots = bookedRanges.map((range) => ({
      label: this.formatSlotLabel(range.startMinutes, range.endMinutes),
      startTime: this.minutesToTime(range.startMinutes),
      endTime: this.minutesToTime(range.endMinutes),
      recordId: `${range.startMinutes}-${range.endMinutes}`,
      isBooked: true
    }));

    const slots: PublicBookingSlot[] = [];
    const dayStartMinutes = 8 * 60;
    const dayEndMinutes = 20 * 60;

    for (let startMinutes = dayStartMinutes; startMinutes + this.durationMinutes <= dayEndMinutes; startMinutes += 15) {
      const endMinutes = startMinutes + this.durationMinutes;
      const overlaps = bookedRanges.some((range) => startMinutes < range.endMinutes && endMinutes > range.startMinutes);
      if (!overlaps) {
        slots.push({
          label: this.formatSlotLabel(startMinutes, endMinutes),
          startTime: this.minutesToTime(startMinutes),
          endTime: this.minutesToTime(endMinutes),
          recordId: `${startMinutes}-${endMinutes}`
        });
      }
    }

    this.availableSlots = slots;
    this.selectedSlot = null;
    this.cdr.detectChanges();
  }

  async onDurationChange(newDuration: number): Promise<void> {
    this.durationMinutes = newDuration;
    await this.onDateChange(this.selectedDate);
  }

  selectSlot(slot: PublicBookingSlot): void {
    this.selectedSlot = slot;
    this.isNewBookingMode = false;
  }

  async submitBooking(): Promise<void> {
    if (!this.selectedSlot) {
      this.toastr.showWarning('Please select a slot first.');
      return;
    }
    if (!this.guestName.trim()) {
      this.toastr.showWarning('Please enter your name.');
      return;
    }
    if (!this.guestEmail.trim()) {
      this.toastr.showWarning('Please enter your email.');
      return;
    }
    if (!this.guestMobileNumber.trim()) {
      this.toastr.showWarning('Please enter your mobile number.');
      return;
    }

    const payload: PublicBookingRequest = {
      ownerUserEmail: this.ownerUserEmail,
      guestName: this.guestName.trim(),
      guestEmail: this.guestEmail.trim(),
      guestMobileNumber: this.guestMobileNumber.trim(),
      guestNotes: this.guestNotes.trim(),
      selectedDate: this.selectedDate,
      selectedSlotLabel: this.selectedSlot.label,
      selectedSlotStartTime: this.selectedSlot.startTime,
      selectedSlotEndTime: this.selectedSlot.endTime,
      durationMinutes: this.durationMinutes
    };

    try {
      const response = await this.calendarEventsService.submitBooking(payload);
      const isSuccess = response?.success !== false && response?.Success !== false;

      if (!isSuccess) {
        throw new Error('Booking request failed.');
      }

      await this.loadEvents();
      this.calculateSlots();
      this.resetBookingForm();
      this.bookingSubmitted = true;
      this.isNewBookingMode = false;
      this.cdr.detectChanges();
      this.toastr.showSuccess(`Booking request received for ${payload.selectedSlotLabel} on ${this.formatDateForDisplay(this.selectedDate)}.`);
    } catch {
      this.toastr.showError('Unable to send your booking request right now.');
    }
  }

  private resetBookingForm(): void {
    this.selectedSlot = null;
    this.guestName = '';
    this.guestEmail = '';
    this.guestMobileNumber = '';
    this.guestNotes = '';
    this.cdr.detectChanges();
  }

  startNewBooking(): void {
    this.bookingSubmitted = false;
    this.isNewBookingMode = true;
    this.resetBookingForm();
  }

  closeBookingWindow(): void {
    window.close();
  }

  private formatDateForDisplay(dateValue: string): string {
    if (!dateValue) {
      return '';
    }

    const parsed = new Date(dateValue);
    if (Number.isNaN(parsed.getTime())) {
      return dateValue;
    }

    return parsed.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  }

  get selectedDateDisplay(): string {
    return this.formatDateForDisplay(this.selectedDate);
  }

  private normalizeEvents(rawEvents: any[]): PublicBookingEvent[] {
    return rawEvents.map((item: any) => ({
      recordId: String(item.recordId ?? ''),
      eventTitle: String(item.eventTitle ?? 'Untitled Event'),
      eventDescription: String(item.eventDescription ?? ''),
      eventLocation: String(item.eventLocation ?? ''),
      eventDate: this.normalizeDateValue(item.eventDate),
      startTime: this.normalizeTimeValue(item.startTime),
      endTime: this.normalizeTimeValue(item.endTime),
      eventColor: String(item.eventColor ?? '#3b82f6'),
      isAllDay: Boolean(item.isAllDay)
    }));
  }

  private normalizeDateValue(dateValue: any): string {
    if (!dateValue) { return ''; }

    if (typeof dateValue === 'string') {
      const trimmed = dateValue.trim();
      const dateMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (dateMatch) {
        return `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}`;
      }

      const date = new Date(trimmed);
      if (!Number.isNaN(date.getTime())) {
        return this.toDateInputValue(date);
      }

      return trimmed.slice(0, 10);
    }

    if (dateValue instanceof Date) {
      return this.toDateInputValueUtc(dateValue);
    }

    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) {
      return String(dateValue).slice(0, 10);
    }

    return this.toDateInputValueUtc(date);
  }

  private normalizeTimeValue(timeValue: any): string {
    if (!timeValue) { return ''; }
    const value = String(timeValue);
    if (/^\d{2}:\d{2}/.test(value)) { return value.slice(0, 5); }
    const parsed = new Date(`1970-01-01T${value}`);
    if (!Number.isNaN(parsed.getTime())) {
      return `${String(parsed.getHours()).padStart(2, '0')}:${String(parsed.getMinutes()).padStart(2, '0')}`;
    }
    return '';
  }

  private formatSlotLabel(startMinutes: number, endMinutes: number): string {
    return `${this.minutesToTime(startMinutes)} - ${this.minutesToTime(endMinutes)}`;
  }

  private timeToMinutes(timeValue: string): number {
    const [hours, minutes] = (timeValue || '00:00').split(':').map(Number);
    return (hours || 0) * 60 + (minutes || 0);
  }

  private minutesToTime(totalMinutes: number): string {
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  }

  private toDateInputValue(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  private toDateInputValueUtc(date: Date): string {
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, '0');
    const d = String(date.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}
