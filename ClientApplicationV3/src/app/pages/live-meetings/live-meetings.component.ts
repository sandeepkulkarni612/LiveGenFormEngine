import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { LiveMeetingService } from '../../services/LiveMeeting.service';
import { PageTitleService } from '../../services/PageTitle.service';
import { ToastrNotificationService } from '../../services/ToastrNotification.service';

interface FeatureItem {
  key: string;
  label: string;
}

interface FeatureGroup {
  title: string;
  icon: string;
  items: FeatureItem[];
}

interface MeetingItem {
  title: string;
  type: string;
  meetingDate: string;
  startTime: string;
  host: string;
  status: 'Scheduled' | 'Live' | 'Completed';
  provider: 'Google Meet' | 'Zoom' | 'Microsoft Teams' | 'Custom';
  joinUrl?: string;
}

@Component({
  selector: 'app-live-meetings',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  template: `
    <div class="h-[calc(90vh-25px)] overflow-auto rounded-xl border border-slate-200 bg-linear-to-br from-cyan-50 via-white to-emerald-50 p-4 shadow">
      <div class="mx-auto max-w-6xl space-y-4">
        <section class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 class="text-xl font-bold text-slate-800">Live Meetings</h1>
              <p class="mt-1 text-sm text-slate-600">
                Configure meeting capabilities at your user schema level.
              </p>
              <p class="mt-1 text-xs text-slate-500">
                Enabled: {{ getEnabledCount() }} / {{ getTotalCount() }} features
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <button
                type="button"
                class="rounded-md border border-cyan-300 bg-cyan-50 px-4 py-1.5 text-sm font-semibold text-cyan-700 hover:bg-cyan-100"
                (click)="openAddMeetingModal()">
                Add Meeting
              </button>
              <button type="button" class="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50" (click)="setAllFeatures(true)">
                Enable All
              </button>
              <button type="button" class="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50" (click)="setAllFeatures(false)">
                Disable All
              </button>
              <button
                type="button"
                [disabled]="isSaving || isLoading"
                class="rounded-md bg-cyan-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-60"
                (click)="saveSettings()">
                {{ isSaving ? 'Saving...' : 'Save Settings' }}
              </button>
            </div>
          </div>
        </section>

        <section *ngIf="isLoading" class="rounded-xl border border-slate-200 bg-white p-8 text-center text-slate-500">
          Loading live meeting settings...
        </section>

        <section *ngIf="!isLoading" class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          <div *ngFor="let group of featureGroups" class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div class="mb-3 flex items-center gap-2 border-b border-slate-100 pb-2">
              <mat-icon class="text-cyan-600" style="font-size:18px;width:18px;height:18px;line-height:18px;">{{ group.icon }}</mat-icon>
              <h2 class="text-sm font-semibold text-slate-800">{{ group.title }}</h2>
            </div>

            <div class="space-y-2">
              <label *ngFor="let item of group.items" class="flex cursor-pointer items-center justify-between rounded-md border border-slate-200 px-3 py-2 hover:border-cyan-300">
                <span class="text-sm text-slate-700">{{ item.label }}</span>
                <input
                  type="checkbox"
                  class="h-4 w-4 accent-cyan-600"
                  [(ngModel)]="featureState[item.key]" />
              </label>
            </div>
          </div>
        </section>

        <section class="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div class="mb-3 flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 class="text-base font-semibold text-slate-800">All Meetings</h2>
            <span class="text-xs text-slate-500">Total: {{ meetings.length }}</span>
          </div>

          <div *ngIf="meetings.length === 0" class="rounded-md border border-dashed border-slate-300 p-4 text-sm text-slate-500">
            No meetings added yet.
          </div>

          <div *ngIf="meetings.length > 0" class="overflow-x-auto">
            <table class="min-w-full text-left text-sm">
              <thead>
                <tr class="border-b border-slate-200 text-slate-600">
                  <th class="px-2 py-2 font-semibold">Title</th>
                  <th class="px-2 py-2 font-semibold">Provider</th>
                  <th class="px-2 py-2 font-semibold">Type</th>
                  <th class="px-2 py-2 font-semibold">Date</th>
                  <th class="px-2 py-2 font-semibold">Time</th>
                  <th class="px-2 py-2 font-semibold">Host</th>
                  <th class="px-2 py-2 font-semibold">Status</th>
                  <th class="px-2 py-2 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let meeting of meetings" class="border-b border-slate-100 text-slate-700">
                  <td class="px-2 py-2">{{ meeting.title }}</td>
                  <td class="px-2 py-2">{{ meeting.provider }}</td>
                  <td class="px-2 py-2">{{ meeting.type }}</td>
                  <td class="px-2 py-2">{{ meeting.meetingDate }}</td>
                  <td class="px-2 py-2">{{ meeting.startTime }}</td>
                  <td class="px-2 py-2">{{ meeting.host }}</td>
                  <td class="px-2 py-2">
                    <span
                      class="rounded-full px-2 py-0.5 text-xs font-semibold"
                      [ngClass]="{
                        'bg-green-100 text-green-700': meeting.status === 'Live',
                        'bg-blue-100 text-blue-700': meeting.status === 'Scheduled',
                        'bg-slate-200 text-slate-600': meeting.status === 'Completed'
                      }">
                      {{ meeting.status }}
                    </span>
                  </td>
                  <td class="px-2 py-2">
                    <button
                      type="button"
                      class="rounded bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                      [disabled]="meeting.status === 'Completed'"
                      (click)="joinMeeting(meeting)">
                      Join
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section *ngIf="showAddMeetingModal" class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div class="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
            <div class="mb-3 flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 class="text-base font-semibold text-slate-800">Add Meeting</h3>
              <button type="button" class="rounded border border-slate-300 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50" (click)="closeAddMeetingModal()">Close</button>
            </div>

            <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label class="mb-1 block text-xs font-medium text-slate-600">Title</label>
                <input type="text" [(ngModel)]="newMeeting.title" class="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-cyan-500 focus:outline-none" />
              </div>
              <div>
                <label class="mb-1 block text-xs font-medium text-slate-600">Type</label>
                <select [(ngModel)]="newMeeting.type" class="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-cyan-500 focus:outline-none">
                  <option value="Team">Team</option>
                  <option value="Webinar">Webinar</option>
                  <option value="Interview">Interview</option>
                  <option value="Client">Client</option>
                </select>
              </div>
              <div>
                <label class="mb-1 block text-xs font-medium text-slate-600">Provider</label>
                <select [(ngModel)]="newMeeting.provider" class="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-cyan-500 focus:outline-none">
                  <option value="Google Meet">Google Meet</option>
                  <option value="Zoom">Zoom</option>
                  <option value="Microsoft Teams">Microsoft Teams</option>
                  <option value="Custom">Custom</option>
                </select>
              </div>
              <div class="md:col-span-2">
                <label class="mb-1 block text-xs font-medium text-slate-600">Third-party meeting link</label>
                <input
                  type="url"
                  [(ngModel)]="newMeeting.joinUrl"
                  placeholder="https://meet.google.com/... or https://zoom.us/j/... or https://teams.microsoft.com/..."
                  class="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-cyan-500 focus:outline-none" />
                <p class="mt-1 text-xs text-slate-500">
                  This module uses external providers only.
                </p>
              </div>
              <div>
                <label class="mb-1 block text-xs font-medium text-slate-600">Date</label>
                <input type="date" [(ngModel)]="newMeeting.meetingDate" class="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-cyan-500 focus:outline-none" />
              </div>
              <div>
                <label class="mb-1 block text-xs font-medium text-slate-600">Start Time</label>
                <input type="time" [(ngModel)]="newMeeting.startTime" class="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-cyan-500 focus:outline-none" />
              </div>
              <div>
                <label class="mb-1 block text-xs font-medium text-slate-600">Host</label>
                <input type="text" [(ngModel)]="newMeeting.host" class="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-cyan-500 focus:outline-none" />
              </div>
              <div>
                <label class="mb-1 block text-xs font-medium text-slate-600">Status</label>
                <select [(ngModel)]="newMeeting.status" class="w-full rounded border border-slate-300 px-3 py-2 text-sm focus:border-cyan-500 focus:outline-none">
                  <option value="Scheduled">Scheduled</option>
                  <option value="Live">Live</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>
            </div>

            <div class="mt-4 flex justify-end gap-2">
              <button type="button" class="rounded border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50" (click)="closeAddMeetingModal()">Cancel</button>
              <button type="button" class="rounded bg-cyan-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-cyan-700" (click)="addMeeting()">Add</button>
            </div>
          </div>
        </section>
      </div>
    </div>
  `
})
export class LiveMeetingsComponent implements OnInit {
  isLoading = false;
  isSaving = false;
  showAddMeetingModal = false;

  meetings: MeetingItem[] = [
    {
      title: 'Weekly Product Sync',
      provider: 'Google Meet',
      type: 'Team',
      meetingDate: '2026-07-12',
      startTime: '10:00',
      host: 'Sandeep Kulkarni',
      status: 'Scheduled',
      joinUrl: 'https://meet.google.com/new'
    },
    {
      title: 'Customer Onboarding Webinar',
      provider: 'Zoom',
      type: 'Webinar',
      meetingDate: '2026-07-13',
      startTime: '15:30',
      host: 'Support Team',
      status: 'Live',
      joinUrl: 'https://zoom.us/j/1234567890'
    },
    {
      title: 'Q3 Planning Review',
      provider: 'Microsoft Teams',
      type: 'Team',
      meetingDate: '2026-07-10',
      startTime: '17:00',
      host: 'Management',
      status: 'Completed',
      joinUrl: 'https://teams.microsoft.com/l/meetup-join/19%3ameeting_example'
    }
  ];

  newMeeting: MeetingItem = this.getEmptyMeeting();

  readonly featureGroups: FeatureGroup[] = [
    {
      title: 'Meeting Management',
      icon: 'event_available',
      items: [
        { key: 'meetingManagementInstantMeeting', label: 'Instant Meeting' },
        { key: 'meetingManagementScheduleMeeting', label: 'Schedule Meeting' },
        { key: 'meetingManagementRecurringMeetings', label: 'Recurring Meetings' },
        { key: 'meetingManagementMeetingInvitations', label: 'Meeting Invitations' },
        { key: 'meetingManagementWaitingRoom', label: 'Waiting Room' }
      ]
    },
    {
      title: 'Audio & Video',
      icon: 'videocam',
      items: [
        { key: 'audioVideoHdVideo', label: 'HD Video' },
        { key: 'audioVideoHdAudio', label: 'HD Audio' },
        { key: 'audioVideoMuteUnmute', label: 'Mute/Unmute' },
        { key: 'audioVideoCameraOnOff', label: 'Camera On/Off' },
        { key: 'audioVideoNoiseCancellation', label: 'Noise Cancellation' }
      ]
    },
    {
      title: 'Collaboration',
      icon: 'groups',
      items: [
        { key: 'collaborationScreenSharing', label: 'Screen Sharing' },
        { key: 'collaborationMultipleScreenShare', label: 'Multiple Screen Share' },
        { key: 'collaborationWhiteboard', label: 'Whiteboard' },
        { key: 'collaborationLiveChat', label: 'Live Chat' },
        { key: 'collaborationFileSharing', label: 'File Sharing' }
      ]
    },
    {
      title: 'Participants',
      icon: 'person',
      items: [
        { key: 'participantsRaiseHand', label: 'Raise Hand' },
        { key: 'participantsHostControls', label: 'Host Controls' },
        { key: 'participantsCoHost', label: 'Co-Host' },
        { key: 'participantsParticipantList', label: 'Participant List' },
        { key: 'participantsRemoveParticipants', label: 'Remove Participants' }
      ]
    },
    {
      title: 'Productivity',
      icon: 'insights',
      items: [
        { key: 'productivityMeetingRecording', label: 'Meeting Recording' },
        { key: 'productivityLiveCaptions', label: 'Live Captions' },
        { key: 'productivityMeetingNotes', label: 'Meeting Notes' },
        { key: 'productivityAttendanceReport', label: 'Attendance Report' },
        { key: 'productivityMeetingSummaryAI', label: 'Meeting Summary (AI)' }
      ]
    }
  ];

  featureState: Record<string, boolean> = this.buildDefaultFeatureState();

  constructor(
    private liveMeetingService: LiveMeetingService,
    private pageTitleService: PageTitleService,
    private toastr: ToastrNotificationService
  ) {}

  async ngOnInit(): Promise<void> {
    this.pageTitleService.setTitle('Live Meetings');
    await this.loadSettings();
  }

  async loadSettings(): Promise<void> {
    this.isLoading = true;

    try {
      const settings = await this.liveMeetingService.getSettings();
      this.featureState = {
        ...this.buildDefaultFeatureState(),
        ...settings
      };
    } catch {
      this.toastr.showError('Unable to load live meeting settings', 'Error');
      this.featureState = this.buildDefaultFeatureState();
    } finally {
      this.isLoading = false;
    }
  }

  async saveSettings(): Promise<void> {
    this.isSaving = true;

    try {
      await this.liveMeetingService.saveSettings(this.featureState);
      this.toastr.showSuccess('Live meeting settings saved successfully', 'Success');
    } catch {
      this.toastr.showError('Unable to save live meeting settings', 'Error');
    } finally {
      this.isSaving = false;
    }
  }

  setAllFeatures(isEnabled: boolean): void {
    const updated: Record<string, boolean> = {};
    Object.keys(this.featureState).forEach((key) => {
      updated[key] = isEnabled;
    });
    this.featureState = updated;
  }

  getEnabledCount(): number {
    return Object.values(this.featureState).filter((value) => value).length;
  }

  getTotalCount(): number {
    return Object.keys(this.featureState).length;
  }

  openAddMeetingModal(): void {
    this.newMeeting = this.getEmptyMeeting();
    this.showAddMeetingModal = true;
  }

  closeAddMeetingModal(): void {
    this.showAddMeetingModal = false;
  }

  addMeeting(): void {
    const title = this.newMeeting.title.trim();
    const host = this.newMeeting.host.trim();
    const joinUrl = (this.newMeeting.joinUrl ?? '').trim();

    if (!title || !host || !this.newMeeting.meetingDate || !this.newMeeting.startTime) {
      this.toastr.showWarning('Please fill all required meeting fields.', 'Validation');
      return;
    }

    if (!this.isValidThirdPartyUrl(joinUrl)) {
      this.toastr.showWarning('Please provide a valid third-party meeting link.', 'Validation');
      return;
    }

    this.meetings = [
      {
        title,
        provider: this.newMeeting.provider,
        type: this.newMeeting.type,
        meetingDate: this.newMeeting.meetingDate,
        startTime: this.newMeeting.startTime,
        host,
        status: this.newMeeting.status,
        joinUrl
      },
      ...this.meetings
    ];

    this.toastr.showSuccess('Meeting added successfully.', 'Success');
    this.closeAddMeetingModal();
  }

  joinMeeting(meeting: MeetingItem): void {
    if (meeting.status === 'Completed') {
      this.toastr.showInfo('This meeting is already completed.', 'Info');
      return;
    }

    if (meeting.joinUrl) {
      window.open(meeting.joinUrl, '_blank', 'noopener,noreferrer');
    } else {
      this.toastr.showWarning('Meeting link is missing for this provider.', 'Validation');
      return;
    }

    this.toastr.showSuccess(`Joining ${meeting.title}`, 'Join Meeting');
  }

  private getEmptyMeeting(): MeetingItem {
    return {
      title: '',
      provider: 'Google Meet',
      type: 'Team',
      meetingDate: '',
      startTime: '',
      host: '',
      status: 'Scheduled',
      joinUrl: ''
    };
  }

  private isValidThirdPartyUrl(value: string): boolean {
    if (!value) return false;

    try {
      const parsed = new URL(value);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }

  private buildDefaultFeatureState(): Record<string, boolean> {
    const defaults: Record<string, boolean> = {};
    this.featureGroups.forEach((group) => {
      group.items.forEach((item) => {
        defaults[item.key] = true;
      });
    });
    return defaults;
  }
}
