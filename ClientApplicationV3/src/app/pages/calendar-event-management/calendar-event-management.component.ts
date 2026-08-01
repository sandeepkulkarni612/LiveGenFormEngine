import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, HostListener, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { CalendarEventsService, CalendarEventPayload } from '../../services/CalendarEvents.service';
import { PageTitleService } from '../../services/PageTitle.service';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';

interface CalendarEventItem {
  recordId: string;
  eventTitle: string;
  eventDescription: string;
  eventLocation: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  eventColor: string;
  isAllDay: boolean;
  recurrenceType: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY' | null;
  isRecurringYearly: boolean;
  recurringMonth: number | null;
  recurringDay: number | null;
}

interface CalendarDayCell {
  date: Date;
  dateKey: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
}

@Component({
  selector: 'app-calendar-event-management',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  template: `
    <div class="h-[calc(90vh-25px)] overflow-hidden bg-linear-to-br from-slate-100 via-white to-sky-50 p-3 md:p-4 rounded-xl border border-slate-200 shadow">
      <div class="h-full grid grid-cols-1 xl:grid-cols-12 gap-4">
        <section class="xl:col-span-9 bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col min-h-0 overflow-hidden">
          <div class="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h1 class="text-lg md:text-xl font-bold text-slate-800"> Organize Your Schedule Manager</h1>
              <p class="text-xs text-slate-500 mt-0.5">Click any date to add an event</p>
            </div>

            <div class="flex items-center gap-2">
              <button
                type="button"
                (click)="openBookingQrPopup($event)"
                class="px-3 py-1 rounded-lg border border-slate-300 bg-white text-sm text-slate-700 hover:bg-slate-50 transition">
                Show QR for Booking
              </button>

              <button
                type="button"
                (click)="openAddPopupForToday($event)"
                class="px-3 py-1 rounded-lg bg-sky-600 text-white text-sm font-semibold hover:bg-sky-500 transition">
                Add Event
              </button>

              <button
                type="button"
                [disabled]="isLoading"
                (click)="loadEvents(true)"
                class="px-3 py-1 rounded-lg border border-slate-300 bg-white text-sm text-slate-700 hover:bg-slate-50 transition disabled:opacity-60 disabled:cursor-not-allowed">
                {{ isLoading ? 'Refreshing...' : 'Refresh' }}
              </button>

              <button
                type="button"
                (click)="goToPreviousMonth()"
                class="px-3 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition flex items-center justify-center">
                <mat-icon style="font-size:18px;width:18px;height:18px;line-height:18px;">chevron_left</mat-icon>
              </button>

              <button
                type="button"
                (click)="goToToday()"
                class="px-3 py-1 rounded-lg border border-slate-300 bg-white text-sm text-slate-700 hover:bg-slate-50 transition">
                Today
              </button>

              <button
                type="button"
                (click)="goToNextMonth()"
                class="px-3 py-1 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition flex items-center justify-center">
                <mat-icon style="font-size:18px;width:18px;height:18px;line-height:18px;">chevron_right</mat-icon>
              </button>

              <div class="px-3 py-1 w-44 rounded-lg bg-slate-100 text-slate-700 text-sm font-semibold flex items-center justify-center whitespace-nowrap">
                {{ monthYearLabel }}
              </div>
            </div>
          </div>

          <div class="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
            <div *ngFor="let wd of weekDays" class="py-2 text-center border-r border-slate-200 last:border-r-0">{{ wd }}</div>
          </div>

          <div class="grid grid-cols-7 flex-1 min-h-0 overflow-y-auto">
            <button
              *ngFor="let day of calendarDays"
              type="button"
              (click)="openAddPopup(day, $event)"
              class="relative p-2 border-r border-b border-slate-200 align-top min-h-100px hover:bg-sky-50/60 transition text-center justify-center text-lg">

              <span
                class="inline-flex items-center justify-center w-7 h-7 rounded-full text-lg font-semibold"
                [ngClass]="day.isToday ? 'bg-sky-500 text-white' : (day.inCurrentMonth ? 'text-slate-700' : 'text-slate-400')">
                {{ day.dayNumber }}
              </span>

              <div class="mt-2 space-y-1">
                <div
                  *ngFor="let event of getVisibleEvents(day.dateKey)"
                  class="w-full px-2 py-1 rounded-md border text-[11px] font-semibold"
                  [style.border-color]="event.eventColor"
                  [style.color]="event.eventColor"
                  [title]="event.eventTitle + ' ' + formatTimeRange(event)">
                  <div class="flex items-center justify-between gap-1">
                    <span class="truncate">{{ event.eventTitle }} {{ formatTimeRange(event) }}</span>
                    <span class="flex items-center gap-0.5 shrink-0">
                      <span
                        class="inline-flex items-center justify-center w-4 h-4 rounded-md hover:bg-slate-100/80"
                        (click)="openEditPopup(event, $event)">
                        <mat-icon  style="font-size: 18px; width: 18px; height: 18px; line-height: 18px;">edit</mat-icon>
                      </span>
                      <span
                        class="inline-flex items-center justify-center w-4 h-4 rounded-md hover:bg-slate-100/80"
                        (click)="openPublicBookingLink(event, $event)">
                        <mat-icon style="font-size: 18px; width: 18px; height: 18px; line-height: 18px;">open_in_new</mat-icon>
                      </span>
                      <span
                        class="inline-flex items-center justify-center w-4 h-4 rounded-md hover:bg-slate-100/80"
                        (click)="deleteEvent(event, $event)">
                        <mat-icon style="font-size: 18px; width: 18px; height: 18px; line-height: 18px;">delete</mat-icon>
                      </span>
                    </span>
                  </div>
                </div>

                <div *ngIf="getHiddenEventsCount(day.dateKey) > 0" class="text-[12px] text-slate-500 font-medium">
                  +{{ getHiddenEventsCount(day.dateKey) }} more
                </div>
              </div>
            </button>
          </div>
        </section>

        <aside class="xl:col-span-3 bg-white rounded-xl border border-slate-200 shadow-sm flex flex-col min-h-0 overflow-hidden">
          <div class="px-4 py-3 border-b border-slate-200">
            <div class="flex items-center justify-between gap-2">
              <h2 class="text-base font-bold text-slate-800">Upcoming Events</h2>
              <select
                [(ngModel)]="upcomingDaysFilter"
                (ngModelChange)="onUpcomingDaysFilterChange()"
                class="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-700 focus:outline-none focus:border-sky-400">
                <option *ngFor="let days of upcomingFilterOptions" [ngValue]="days">{{ days }} days</option>
              </select>
            </div>
            <p class="text-xs text-slate-500">Next {{ upcomingDaysFilter }} days</p>
          </div>

          <div class="flex-1 overflow-y-auto p-3 space-y-2">
            <div
              *ngFor="let event of upcomingEvents"
              class="rounded-lg border border-slate-200 p-3 bg-white hover:shadow-sm transition">
              <div class="flex items-start justify-between gap-2">
                <h3 class="text-sm font-semibold text-slate-800 line-clamp-2">{{ event.eventTitle }}</h3>
                <span class="w-3 h-3 rounded-full border border-slate-300" [style.background]="event.eventColor"></span>
              </div>

              <div class="mt-1 text-xs text-slate-500">{{ formatDate(event.eventDate) }}</div>
              <div class="mt-1 text-xs text-slate-600">{{ event.isAllDay ? 'All day' : formatTimeRange(event, true) }}</div>

              <div *ngIf="event.eventLocation" class="mt-1 text-xs text-slate-600 truncate">{{ event.eventLocation }}</div>
              <div *ngIf="event.eventDescription" class="mt-1 text-xs text-slate-500 line-clamp-2">{{ event.eventDescription }}</div>

              <div class="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  title="Edit event"
                  (click)="openEditPopup(event, $event)"
                  class="h-7 w-7 rounded-md border border-slate-300 text-blue-500 hover:bg-blue-50 transition inline-flex items-center justify-center">
                  <mat-icon style="font-size: 18px; width: 18px; height: 18px; line-height: 18px;">edit</mat-icon>
                </button>
                <button
                  type="button"
                  title="Open booking page"
                  (click)="openPublicBookingLink(event, $event)"
                  class="h-7 w-7 rounded-md border border-emerald-300 text-emerald-600 hover:bg-emerald-50 transition inline-flex items-center justify-center">
                  <mat-icon style="font-size: 18px; width: 18px; height: 18px; line-height: 18px;">open_in_new</mat-icon>
                </button>
                <button
                  type="button"
                  title="Delete event"
                  (click)="deleteEvent(event, $event)"
                  class="h-7 w-7 rounded-md border border-rose-300 text-rose-600 hover:bg-rose-50 transition inline-flex items-center justify-center">
                  <mat-icon style="font-size: 18px; width: 18px; height: 18px; line-height: 18px;">delete</mat-icon>
                </button>
              </div>
            </div>

            <div *ngIf="!isLoading && upcomingEvents.length === 0" class="text-sm text-slate-500 text-center py-6">
              No upcoming events.
            </div>

            <div *ngIf="isLoading" class="text-sm text-slate-500 text-center py-6">
              Loading events...
            </div>
          </div>
        </aside>
      </div>

      <div *ngIf="showPopup" class="fixed inset-0 z-50" (click)="closePopup()">
        <div
          class="absolute w-115 max-w-[95vw] rounded-xl border border-slate-300 bg-white shadow-2xl"
          [style.left.px]="popupLeft"
          [style.top.px]="popupTop"
          (click)="$event.stopPropagation()">

          <div
            class="px-4 py-3 border-b border-slate-200 bg-slate-50 rounded-t-xl cursor-move flex items-center justify-between"
            (mousedown)="startDrag($event)">
            <div>
              <h3 class="text-sm font-bold text-slate-800">{{ editingRecordId ? 'Edit Event' : 'Add Event' }}</h3>
              <p class="text-xs text-slate-500">{{ selectedDateDisplay }}</p>
            </div>
            <button type="button" (click)="closePopup()" class="text-slate-500 hover:text-slate-700">
              <mat-icon style="font-size:18px;width:18px;height:18px;line-height:18px;">close</mat-icon>
            </button>
          </div>

          <div class="p-4 space-y-3">
            <div>
              <label class="text-xs font-medium text-slate-600">Title</label>
              <input
                [(ngModel)]="eventForm.eventTitle"
                type="text"
                maxlength="120"
                placeholder="Event title"
                class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-sky-400" />
            </div>

            <div>
              <label class="text-xs font-medium text-slate-600">Description</label>
              <textarea
                [(ngModel)]="eventForm.eventDescription"
                rows="2"
                placeholder="Event details"
                class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm resize-none focus:outline-none focus:border-sky-400"></textarea>
            </div>

            <div>
              <label class="text-xs font-medium text-slate-600">Location</label>
              <input
                [(ngModel)]="eventForm.eventLocation"
                type="text"
                placeholder="Meeting room / link"
                class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-sky-400" />
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="text-xs font-medium text-slate-600">Start</label>
                <input
                  [(ngModel)]="eventForm.startTime"
                  [disabled]="eventForm.isAllDay"
                  type="time"
                  class="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm focus:outline-none focus:border-sky-400 disabled:bg-slate-100" />
              </div>
              <div>
                <label class="text-xs font-medium text-slate-600">End</label>
                <input
                  [(ngModel)]="eventForm.endTime"
                  [disabled]="eventForm.isAllDay"
                  type="time"
                  class="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm focus:outline-none focus:border-sky-400 disabled:bg-slate-100" />
              </div>
            </div>

            <div class="flex items-center justify-between gap-3">
              <label class="inline-flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" [(ngModel)]="eventForm.isAllDay" (ngModelChange)="onAllDayChange()" />
                All day
              </label>

              <div class="inline-flex items-center gap-2 text-sm text-slate-700">
                <label class="text-xs font-medium text-slate-600">Repeat</label>
                <select
                  [(ngModel)]="eventForm.recurrenceType"
                  class="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-700 focus:outline-none focus:border-sky-400">
                  <option *ngFor="let opt of recurrenceOptions" [ngValue]="opt.value">{{ opt.label }}</option>
                </select>
              </div>

              <div class="flex items-center gap-2">
                <label class="text-xs font-medium text-slate-600">Color</label>
                <input [(ngModel)]="eventForm.eventColor" type="color" class="h-9 w-12 rounded border border-slate-300" />
              </div>
            </div>

            <div class="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                (click)="closePopup()"
                class="px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-700 hover:bg-slate-50 transition">
                Cancel
              </button>
              <button
                type="button"
                [disabled]="isSaving"
                (click)="saveEvent()"
                class="px-3 py-2 rounded-lg bg-sky-600 text-white text-sm hover:bg-sky-500 transition disabled:opacity-60">
                {{ isSaving ? 'Saving...' : (editingRecordId ? 'Update Event' : 'Save Event') }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div *ngIf="showBookingQrPopup" class="fixed inset-0 z-60 bg-slate-900/30 flex items-center justify-center p-4" (click)="closeBookingQrPopup()">
        <div class="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl" (click)="$event.stopPropagation()">
          <div class="px-4 py-3 border-b border-slate-200 bg-slate-50 rounded-t-xl flex items-center justify-between">
            <div>
              <h3 class="text-sm font-bold text-slate-800">Booking QR</h3>
              <p class="text-xs text-slate-500">Scan this QR to open the public booking form</p>
            </div>
            <button type="button" (click)="closeBookingQrPopup()" class="text-slate-500 hover:text-slate-700">
              <mat-icon style="font-size:18px;width:18px;height:18px;line-height:18px;">close</mat-icon>
            </button>
          </div>

          <div class="p-4 space-y-4">
            <div class="flex flex-col items-center gap-3">
              <img *ngIf="bookingQrImageUrl" [src]="bookingQrImageUrl" alt="Booking QR" class="rounded-xl border border-slate-200 bg-white p-2" width="220" height="220" />
              <div *ngIf="!bookingQrImageUrl" class="flex h-55 w-55 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-sm text-slate-500">
                Generating QR...
              </div>
            </div>

            <div class="rounded-lg border border-slate-200 bg-white p-3">
              <label class="text-xs font-medium text-slate-600">Booking link</label>
              <input [(ngModel)]="bookingQrUrl" readonly type="text" class="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:border-sky-400" />
            </div>

            <div class="flex items-center justify-end gap-2">
              <button type="button" (click)="copyBookingLink()" class="px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-700 hover:bg-slate-50 transition">Copy link</button>
              <button type="button" (click)="closeBookingQrPopup()" class="px-3 py-2 rounded-lg bg-sky-600 text-white text-sm hover:bg-sky-500 transition">Close</button>
            </div>
          </div>
        </div>
      </div>

      <div *ngIf="showDeletePopup" class="fixed inset-0 z-60 bg-slate-900/30 flex items-center justify-center p-4" (click)="cancelDelete()">
        <div
          class="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl"
          (click)="$event.stopPropagation()">
          <div class="px-4 py-3 border-b border-slate-200 bg-slate-50 rounded-t-xl">
            <h3 class="text-sm font-bold text-slate-800">Delete Event</h3>
          </div>

          <div class="p-4">
            <p class="text-sm text-slate-700">
              Are you sure you want to delete
              <span class="font-semibold">{{ pendingDeleteEvent?.eventTitle || 'this event' }}</span>?
            </p>

            <div class="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                (click)="cancelDelete()"
                class="px-3 py-2 rounded-lg border border-slate-300 text-sm text-slate-700 hover:bg-slate-50 transition">
                Cancel
              </button>
              <button
                type="button"
                [disabled]="isDeleting"
                (click)="confirmDelete()"
                class="px-3 py-2 rounded-lg bg-rose-600 text-white text-sm hover:bg-rose-500 transition disabled:opacity-60">
                {{ isDeleting ? 'Deleting...' : 'Delete' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
})
export class CalendarEventManagementComponent implements OnInit {
  weekDays: string[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  recurrenceOptions: Array<{ label: string; value: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY' | null }> = [
    { label: 'Does not repeat', value: null },
    { label: 'Daily', value: 'DAILY' },
    { label: 'Weekly', value: 'WEEKLY' },
    { label: 'Monthly', value: 'MONTHLY' },
    { label: 'Yearly', value: 'YEARLY' }
  ];
  currentMonth: Date = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  calendarDays: CalendarDayCell[] = [];

  events: CalendarEventItem[] = [];
  upcomingEvents: CalendarEventItem[] = [];
  eventsByDate: Record<string, CalendarEventItem[]> = {};
  upcomingFilterOptions: number[] = [7, 15, 30, 60];
  upcomingDaysFilter = 60;

  isLoading = false;
  isSaving = false;
  isDeleting = false;

  showPopup = false;
  showDeletePopup = false;
  showBookingQrPopup = false;
  popupLeft = 180;
  popupTop = 120;
  selectedDateKey = '';
  editingRecordId = '';
  pendingDeleteEvent: CalendarEventItem | null = null;
  bookingQrUrl = '';
  bookingQrImageUrl = '';

  isDragging = false;
  dragOffsetX = 0;
  dragOffsetY = 0;
  popupWidth = 460;
  popupHeight = 460;

  eventForm: CalendarEventPayload = {
    eventTitle: '',
    eventDescription: '',
    eventLocation: '',
    eventDate: '',
    startTime: '09:00',
    endTime: '10:00',
    eventColor: '#3b82f6',
    isAllDay: false,
    recurrenceType: null,
    isRecurringYearly: false,
    recurringMonth: null,
    recurringDay: null
  };

  constructor(
    private pageTitleService: PageTitleService,
    private calendarEventsService: CalendarEventsService,
    private toastr: ToastrNotificationService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.pageTitleService.setTitle('Schedule Manager');
    this.buildCalendar();

    // Defer first load to the next microtask so template bindings stabilize first.
    Promise.resolve().then(() => {
      this.loadEvents();
    });
  }

  get monthYearLabel(): string {
    return this.currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }

  async loadEvents(showSuccessToast = false): Promise<void> {
    this.isLoading = true;
    try {
      const allEvents = await this.calendarEventsService.listEvents();

      this.events = this.normalizeEvents(allEvents);
      this.rebuildEventsByDate();
      this.rebuildUpcomingEvents();

      if (showSuccessToast) {
        this.toastr.showSuccess('Events refreshed successfully.');
      }
    } catch {
      this.toastr.showError('Failed to load calendar events.');
    } finally {
      this.isLoading = false;
      this.cdr.detectChanges();
    }
  }

  goToPreviousMonth(): void {
    this.currentMonth = new Date(this.currentMonth.getFullYear(), this.currentMonth.getMonth() - 1, 1);
    this.buildCalendar();
  }

  goToNextMonth(): void {
    this.currentMonth = new Date(this.currentMonth.getFullYear(), this.currentMonth.getMonth() + 1, 1);
    this.buildCalendar();
  }

  goToToday(): void {
    const now = new Date();
    this.currentMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    this.buildCalendar();
  }

  onUpcomingDaysFilterChange(): void {
    // ngModelChange can fire during a check cycle; defer recalculation to avoid NG0100.
    Promise.resolve().then(() => {
      this.rebuildUpcomingEvents();
    });
  }

  onAllDayChange(): void {
    // Keep previously entered start/end time values unchanged.
  }

  openAddPopupForToday(event: MouseEvent): void {
    const now = new Date();
    const isCurrentMonth =
      now.getFullYear() === this.currentMonth.getFullYear() &&
      now.getMonth() === this.currentMonth.getMonth();
    this.openAddPopup(this.createDayCell(now, isCurrentMonth), event);
  }

  buildCalendar(): void {
    const year = this.currentMonth.getFullYear();
    const month = this.currentMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    const mondayBasedStart = (firstDay.getDay() + 6) % 7;
    const totalDaysCurrentMonth = lastDay.getDate();

    const cells: CalendarDayCell[] = [];

    for (let i = 0; i < mondayBasedStart; i++) {
      const date = new Date(year, month, -(mondayBasedStart - i - 1));
      cells.push(this.createDayCell(date, false));
    }

    for (let day = 1; day <= totalDaysCurrentMonth; day++) {
      const date = new Date(year, month, day);
      cells.push(this.createDayCell(date, true));
    }

    while (cells.length % 7 !== 0) {
      const nextDay = cells.length - (mondayBasedStart + totalDaysCurrentMonth) + 1;
      const date = new Date(year, month + 1, nextDay);
      cells.push(this.createDayCell(date, false));
    }

    this.calendarDays = cells;
  }

  openAddPopup(day: CalendarDayCell, event: MouseEvent): void {
    this.editingRecordId = '';
    this.selectedDateKey = day.dateKey;
    this.eventForm = {
      eventTitle: '',
      eventDescription: '',
      eventLocation: '',
      eventDate: day.dateKey,
      startTime: '09:00',
      endTime: '10:00',
      eventColor: '#3b82f6',
      isAllDay: false,
      recurrenceType: null,
      isRecurringYearly: false,
      recurringMonth: null,
      recurringDay: null
    };

    this.openPopupAtPosition(event);
  }

  openEditPopup(eventItem: CalendarEventItem, event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();

    this.editingRecordId = eventItem.recordId;
    this.selectedDateKey = eventItem.eventDate;
    this.eventForm = {
      eventTitle: eventItem.eventTitle,
      eventDescription: eventItem.eventDescription,
      eventLocation: eventItem.eventLocation,
      eventDate: eventItem.eventDate,
      startTime: eventItem.startTime || '09:00',
      endTime: eventItem.endTime || '10:00',
      eventColor: eventItem.eventColor || '#3b82f6',
      isAllDay: eventItem.isAllDay,
      recurrenceType: this.resolveRecurrenceType(eventItem),
      isRecurringYearly: this.resolveRecurrenceType(eventItem) === 'YEARLY',
      recurringMonth: eventItem.recurringMonth,
      recurringDay: eventItem.recurringDay
    };

    this.openPopupAtPosition(event);
  }

  async deleteEvent(eventItem: CalendarEventItem, event: MouseEvent): Promise<void> {
    event.preventDefault();
    event.stopPropagation();

    this.pendingDeleteEvent = eventItem;
    this.showDeletePopup = true;
  }

  cancelDelete(): void {
    if (this.isDeleting) {
      return;
    }

    this.showDeletePopup = false;
    this.pendingDeleteEvent = null;
  }

  openBookingQrPopup(event?: MouseEvent): void {
    event?.preventDefault();
    event?.stopPropagation();

    const bookingUrl = this.buildBookingQrUrl();
    this.bookingQrUrl = bookingUrl;
    this.bookingQrImageUrl = this.buildQrImageUrl(bookingUrl);
    this.showBookingQrPopup = true;
  }

  closeBookingQrPopup(): void {
    this.showBookingQrPopup = false;
    this.bookingQrUrl = '';
    this.bookingQrImageUrl = '';
  }

  copyBookingLink(): void {
    if (!this.bookingQrUrl) {
      return;
    }

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(this.bookingQrUrl).then(() => {
        this.toastr.showSuccess('Booking link copied to clipboard.');
      }).catch(() => {
        this.toastr.showWarning('Unable to copy automatically. Please copy the link manually.');
      });
      return;
    }

    this.toastr.showWarning('Clipboard access is not available in this browser.');
  }

  openPublicBookingLink(eventItem: CalendarEventItem, event?: MouseEvent): void {
    event?.preventDefault();
    event?.stopPropagation();

    const ownerUserEmail = (localStorage.getItem('userEmail') || '').trim();
    const ownerParam = ownerUserEmail ? `&userEmail=${encodeURIComponent(ownerUserEmail)}` : '';
    const url = `${window.location.origin}/public-booking?eventId=${encodeURIComponent(eventItem.recordId)}&date=${encodeURIComponent(eventItem.eventDate)}${ownerParam}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  async confirmDelete(): Promise<void> {
    if (!this.pendingDeleteEvent?.recordId) {
      this.cancelDelete();
      return;
    }

    const eventItem = this.pendingDeleteEvent;
    this.isDeleting = true;

    try {
      await this.calendarEventsService.deleteEvent(eventItem.recordId);
      this.toastr.showSuccess('Event deleted successfully.');

      if (this.editingRecordId === eventItem.recordId) {
        this.closePopup();
      }

      this.showDeletePopup = false;
      this.pendingDeleteEvent = null;
      await this.loadEvents();
    } catch {
      this.toastr.showError('Failed to delete event.');
    } finally {
      this.isDeleting = false;
    }
  }

  private buildBookingQrUrl(): string {
    const ownerUserEmail = (localStorage.getItem('userEmail') || '').trim();
    const ownerParam = ownerUserEmail ? `?userEmail=${encodeURIComponent(ownerUserEmail)}` : '';
    return `${window.location.origin}/public-booking${ownerParam}`;
  }

  private buildQrImageUrl(value: string): string {
    if (!value) {
      return '';
    }

    return `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(value)}`;
  }

  private openPopupAtPosition(event: MouseEvent): void {
    event.stopPropagation();

    this.showPopup = true;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    this.popupLeft = Math.max(12, Math.min(event.clientX + 10, viewportWidth - this.popupWidth - 12));
    this.popupTop = Math.max(12, Math.min(event.clientY + 10, viewportHeight - this.popupHeight - 12));
  }

  closePopup(): void {
    this.showPopup = false;
    this.isDragging = false;
    this.editingRecordId = '';
  }

  async saveEvent(): Promise<void> {
    if (!this.eventForm.eventTitle?.trim()) {
      this.toastr.showWarning('Please enter event title.');
      return;
    }

    if (!this.selectedDateKey) {
      this.toastr.showError('No date selected.');
      return;
    }

    if (!this.eventForm.isAllDay) {
      if (!this.eventForm.startTime || !this.eventForm.endTime) {
        this.toastr.showWarning('Please select start and end time or mark as All day.');
        return;
      }

      if (this.eventForm.endTime <= this.eventForm.startTime) {
        this.toastr.showWarning('End time should be later than start time.');
        return;
      }
    }

    this.isSaving = true;
    try {
      const payload: CalendarEventPayload = {
        ...this.eventForm,
        eventDate: this.selectedDateKey,
        recurrenceType: this.eventForm.recurrenceType || null,
        isRecurringYearly: (this.eventForm.recurrenceType || null) === 'YEARLY',
        startTime: this.eventForm.startTime,
        endTime: this.eventForm.endTime,
        recurringMonth: (this.eventForm.recurrenceType || null) === 'YEARLY' ? this.getDateMonth(this.selectedDateKey) : null,
        recurringDay: (this.eventForm.recurrenceType || null) === 'YEARLY' || (this.eventForm.recurrenceType || null) === 'MONTHLY'
          ? this.getDateDay(this.selectedDateKey)
          : null
      };

      if (this.editingRecordId) {
        await this.calendarEventsService.updateEvent(this.editingRecordId, payload);
        this.toastr.showSuccess('Event updated successfully.');
      } else {
        await this.calendarEventsService.addEvent(payload);
        this.toastr.showSuccess('Event added successfully.');
      }

      this.closePopup();
      await this.loadEvents();
    } catch {
      this.toastr.showError(this.editingRecordId ? 'Failed to update event.' : 'Failed to add event.');
    } finally {
      this.isSaving = false;
    }
  }

  getVisibleEvents(dateKey: string): CalendarEventItem[] {
    return this.getEventsForDate(dateKey).slice(0, 3);
  }

  getHiddenEventsCount(dateKey: string): number {
    const all = this.getEventsForDate(dateKey);
    return Math.max(0, all.length - 3);
  }

  get selectedDateDisplay(): string {
    return this.toDisplayDate(this.selectedDateKey);
  }

  formatDate(dateValue: string): string {
    const date = new Date(dateValue);
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  }

  formatTimeRange(event: CalendarEventItem, longFormat = false): string {
    if (event.isAllDay) {
      return 'All day';
    }

    const start = this.formatSingleTime(event.startTime);
    const end = this.formatSingleTime(event.endTime);

    if (start && end) {
      return longFormat ? `${start} - ${end}` : start;
    }

    return start || end;
  }

  startDrag(event: MouseEvent): void {
    this.isDragging = true;
    this.dragOffsetX = event.clientX - this.popupLeft;
    this.dragOffsetY = event.clientY - this.popupTop;
    event.preventDefault();
  }

  @HostListener('document:mousemove', ['$event'])
  onDocumentMouseMove(event: MouseEvent): void {
    if (!this.isDragging || !this.showPopup) {
      return;
    }

    this.popupLeft = Math.max(8, Math.min(event.clientX - this.dragOffsetX, window.innerWidth - this.popupWidth - 8));
    this.popupTop = Math.max(8, Math.min(event.clientY - this.dragOffsetY, window.innerHeight - 120));
  }

  @HostListener('document:mouseup')
  onDocumentMouseUp(): void {
    this.isDragging = false;
  }

  private createDayCell(date: Date, inCurrentMonth: boolean): CalendarDayCell {
    const now = new Date();
    return {
      date,
      dateKey: this.toDateKey(date),
      dayNumber: date.getDate(),
      inCurrentMonth,
      isToday:
        date.getFullYear() === now.getFullYear() &&
        date.getMonth() === now.getMonth() &&
        date.getDate() === now.getDate()
    };
  }

  private rebuildEventsByDate(): void {
    const grouped: Record<string, CalendarEventItem[]> = {};

    for (const event of this.events) {
      if (this.isRecurringEvent(event)) {
        continue;
      }

      if (!grouped[event.eventDate]) {
        grouped[event.eventDate] = [];
      }
      grouped[event.eventDate].push(event);
    }

    for (const key of Object.keys(grouped)) {
      grouped[key].sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
    }

    this.eventsByDate = grouped;
  }

  private normalizeEvents(rawEvents: any[]): CalendarEventItem[] {
    return rawEvents.map((item: any) => ({
      recordId: String(item.recordId ?? ''),
      eventTitle: String(item.eventTitle ?? 'Untitled Event'),
      eventDescription: String(item.eventDescription ?? ''),
      eventLocation: String(item.eventLocation ?? ''),
      eventDate: this.normalizeDateValue(item.eventDate),
      startTime: this.normalizeTimeValue(item.startTime),
      endTime: this.normalizeTimeValue(item.endTime),
      eventColor: String(item.eventColor ?? '#3b82f6'),
      isAllDay: Boolean(item.isAllDay),
      recurrenceType: this.normalizeRecurrenceType(item.recurrenceType, Boolean(item.isRecurringYearly)),
      isRecurringYearly: Boolean(item.isRecurringYearly),
      recurringMonth: this.normalizeOptionalNumber(item.recurringMonth),
      recurringDay: this.normalizeOptionalNumber(item.recurringDay)
    }));
  }

  private getEventsForDate(dateKey: string): CalendarEventItem[] {
    const exactEvents = this.eventsByDate[dateKey] ?? [];
    const recurringMatches = this.events.filter((event) => this.matchesRecurringOnDate(event, dateKey));

    return [...exactEvents, ...recurringMatches].sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));
  }

  private rebuildUpcomingEvents(): void {
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const end = new Date(start);
    end.setDate(end.getDate() + this.upcomingDaysFilter);

    const generated: CalendarEventItem[] = [];

    for (const event of this.events) {
      if (!this.isRecurringEvent(event)) {
        const eventDate = this.parseDateKey(event.eventDate);
        if (eventDate && eventDate >= start && eventDate <= end) {
          generated.push({ ...event });
        }
        continue;
      }

      for (let cursor = new Date(start); cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
        const dateKey = this.toDateKey(cursor);
        if (!this.matchesRecurringOnDate(event, dateKey)) {
          continue;
        }

        generated.push({
          ...event,
          eventDate: dateKey
        });
      }
    }

    this.upcomingEvents = generated.sort((a, b) => {
      const byDate = (a.eventDate || '').localeCompare(b.eventDate || '');
      if (byDate !== 0) {
        return byDate;
      }

      return (a.startTime || '').localeCompare(b.startTime || '');
    });
  }

  private matchesRecurringOnDate(event: CalendarEventItem, dateKey: string): boolean {
    const recurrenceType = this.resolveRecurrenceType(event);
    if (!recurrenceType) {
      return false;
    }

    const target = this.parseDateKey(dateKey);
    const anchor = this.parseDateKey(event.eventDate);
    if (!target || !anchor || target < anchor) {
      return false;
    }

    if (recurrenceType === 'DAILY') {
      return true;
    }

    if (recurrenceType === 'WEEKLY') {
      return target.getDay() === anchor.getDay();
    }

    if (recurrenceType === 'MONTHLY') {
      const monthlyDay = event.recurringDay ?? anchor.getDate();
      return target.getDate() === monthlyDay;
    }

    if (recurrenceType === 'YEARLY') {
      const yearlyMonth = event.recurringMonth ?? (anchor.getMonth() + 1);
      const yearlyDay = event.recurringDay ?? anchor.getDate();
      return (target.getMonth() + 1) === yearlyMonth && target.getDate() === yearlyDay;
    }

    return false;
  }

  private isRecurringEvent(event: CalendarEventItem): boolean {
    return this.resolveRecurrenceType(event) !== null;
  }

  private resolveRecurrenceType(event: CalendarEventItem): 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY' | null {
    return this.normalizeRecurrenceType(event.recurrenceType, event.isRecurringYearly);
  }

  private normalizeRecurrenceType(rawType: any, fallbackYearly: boolean): 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY' | null {
    const value = String(rawType ?? '').trim().toUpperCase();
    if (value === 'DAILY' || value === 'WEEKLY' || value === 'MONTHLY' || value === 'YEARLY') {
      return value;
    }

    return fallbackYearly ? 'YEARLY' : null;
  }

  private parseDateKey(dateKey: string): Date | null {
    if (!dateKey) {
      return null;
    }

    const parsed = new Date(`${dateKey}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) {
      return null;
    }

    return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
  }

  private normalizeDateValue(dateValue: any): string {
    if (!dateValue) {
      return '';
    }

    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) {
      return String(dateValue).slice(0, 10);
    }

    return this.toDateKey(date);
  }

  private normalizeTimeValue(timeValue: any): string {
    if (!timeValue) {
      return '';
    }

    const value = String(timeValue);
    if (/^\d{2}:\d{2}/.test(value)) {
      return value.slice(0, 5);
    }

    const parsed = new Date(`1970-01-01T${value}`);
    if (!Number.isNaN(parsed.getTime())) {
      const hh = String(parsed.getHours()).padStart(2, '0');
      const mm = String(parsed.getMinutes()).padStart(2, '0');
      return `${hh}:${mm}`;
    }

    return '';
  }

  private normalizeOptionalNumber(value: any): number | null {
    if (value === null || value === undefined || value === '') {
      return null;
    }

    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  private getDateMonth(dateKey: string): number {
    const parts = dateKey.split('-');
    if (parts.length !== 3) {
      return 0;
    }

    return Number(parts[1]) || 0;
  }

  private getDateDay(dateKey: string): number {
    const parts = dateKey.split('-');
    if (parts.length !== 3) {
      return 0;
    }

    return Number(parts[2]) || 0;
  }

  private formatSingleTime(timeValue: string): string {
    if (!timeValue) {
      return '';
    }

    const [h, m] = timeValue.split(':');
    const hour = Number(h);
    const minute = Number(m);
    if (Number.isNaN(hour) || Number.isNaN(minute)) {
      return '';
    }

    const date = new Date();
    date.setHours(hour, minute, 0, 0);
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  }

  private toDateKey(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  private toDisplayDate(dateKey: string): string {
    if (!dateKey) {
      return '';
    }

    const parsed = new Date(`${dateKey}T00:00:00`);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
    }

    return dateKey;
  }
}
