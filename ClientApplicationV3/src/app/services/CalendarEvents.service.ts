import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AuthService } from './AuthService';
import { EnvService } from './EnvService';
import { UtilityHelperService } from '../utils/UtilityHelper.service';

export interface CalendarEventPayload {
  eventTitle: string;
  eventDescription: string;
  eventLocation: string;
  eventEmail?: string;
  eventMobileNumber?: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  eventColor: string;
  isAllDay: boolean;
  recurrenceType?: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY' | null;
  isRecurringYearly: boolean;
  recurringMonth?: number | null;
  recurringDay?: number | null;
}

export interface PublicBookingRequest {
  ownerUserEmail: string;
  guestName: string;
  guestEmail: string;
  guestMobileNumber: string;
  guestNotes: string;
  selectedDate: string;
  selectedSlotLabel: string;
  selectedSlotStartTime: string;
  selectedSlotEndTime: string;
  durationMinutes: number;
}

@Injectable({
  providedIn: 'root'
})
export class CalendarEventsService {
  constructor(
    private http: HttpClient,
    private authService: AuthService,
    private envService: EnvService,
    private utilityHelperService: UtilityHelperService
  ) {}

  listEvents(): Promise<any[]> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/CalendarEvents/ListEvents`;

      this.http.get<any>(url, { headers }).subscribe({
        next: (data: any) => {
          const camelData = this.utilityHelperService.toCamelCaseKeys(data);
          const events = Array.isArray(camelData?.apiData) ? camelData.apiData : [];
          resolve(events);
        },
        error: (error: unknown) => reject(error)
      });
    });
  }

  listPublicEvents(ownerUserEmail?: string): Promise<any[]> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const ownerParam = ownerUserEmail?.trim()
        ? `?userEmail=${encodeURIComponent(ownerUserEmail.trim())}`
        : '';
      const url = `${this.envService.siteUrl}/api/CalendarEvents/ListEvents${ownerParam}`;

      this.http.get<any>(url, { headers }).subscribe({
        next: (data: any) => {
          const camelData = this.utilityHelperService.toCamelCaseKeys(data);
          const events = Array.isArray(camelData?.apiData) ? camelData.apiData : [];
          resolve(events);
        },
        error: (error: unknown) => reject(error)
      });
    });
  }

  listUpcomingEvents(daysAhead: number = 60): Promise<any[]> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/CalendarEvents/ListUpcomingEvents?daysAhead=${daysAhead}`;

      this.http.get<any>(url, { headers }).subscribe({
        next: (data: any) => {
          const camelData = this.utilityHelperService.toCamelCaseKeys(data);
          const events = Array.isArray(camelData?.apiData) ? camelData.apiData : [];
          resolve(events);
        },
        error: (error: unknown) => reject(error)
      });
    });
  }

  addEvent(payload: CalendarEventPayload): Promise<any> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/CalendarEvents/AddEvent`;

      this.http.post<any>(url, payload, { headers }).subscribe({
        next: (data: any) => resolve(this.utilityHelperService.toCamelCaseKeys(data)),
        error: (error: unknown) => reject(error)
      });
    });
  }

  updateEvent(recordId: string, payload: CalendarEventPayload): Promise<any> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/CalendarEvents/UpdateEvent/${recordId}`;

      this.http.put<any>(url, payload, { headers }).subscribe({
        next: (data: any) => resolve(this.utilityHelperService.toCamelCaseKeys(data)),
        error: (error: unknown) => reject(error)
      });
    });
  }

  deleteEvent(recordId: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/CalendarEvents/DeleteEvent/${recordId}`;

      this.http.delete<any>(url, { headers }).subscribe({
        next: (data: any) => resolve(this.utilityHelperService.toCamelCaseKeys(data)),
        error: (error: unknown) => reject(error)
      });
    });
  }

  submitBooking(payload: PublicBookingRequest): Promise<any> {
    return new Promise((resolve, reject) => {
      const headers = this.authService.getJwtToken();
      const url = `${this.envService.siteUrl}/api/CalendarEvents/SubmitBooking`;

      this.http.post<any>(url, payload, { headers }).subscribe({
        next: (data: any) => resolve(this.utilityHelperService.toCamelCaseKeys(data)),
        error: (error: unknown) => reject(error)
      });
    });
  }
}


