-- Live Meetings sample seed for testing
-- Usage:
-- 1) Replace {{USER_SCHEMA}} with actual schema name (example: sandeep_schema)
-- 2) Run in PostgreSQL

-- Ensure table exists (same structure used by app)
CREATE TABLE IF NOT EXISTS "{{USER_SCHEMA}}"."live_meeting_settings"
(
    id                BIGSERIAL PRIMARY KEY,
    record_id         UUID NOT NULL DEFAULT (md5(random()::text || clock_timestamp()::text)::uuid),
    features_json     TEXT NOT NULL,
    is_active         BOOLEAN NOT NULL DEFAULT TRUE,
    is_delete         BOOLEAN NOT NULL DEFAULT FALSE,
    created_by        VARCHAR(255) NULL,
    created_date      TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_by        VARCHAR(255) NULL,
    updated_date      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS live_meeting_settings_record_id_uidx
    ON "{{USER_SCHEMA}}"."live_meeting_settings" (record_id);

CREATE INDEX IF NOT EXISTS live_meeting_settings_updated_date_idx
    ON "{{USER_SCHEMA}}"."live_meeting_settings" (updated_date DESC);

-- Sample 1: Webinar Mode
INSERT INTO "{{USER_SCHEMA}}"."live_meeting_settings"
(features_json, created_by, updated_by)
VALUES
(
'{
  "meetingManagementInstantMeeting": false,
  "meetingManagementScheduleMeeting": true,
  "meetingManagementRecurringMeetings": true,
  "meetingManagementMeetingInvitations": true,
  "meetingManagementWaitingRoom": true,
  "audioVideoHdVideo": true,
  "audioVideoHdAudio": true,
  "audioVideoMuteUnmute": true,
  "audioVideoCameraOnOff": true,
  "audioVideoNoiseCancellation": true,
  "collaborationScreenSharing": true,
  "collaborationMultipleScreenShare": false,
  "collaborationWhiteboard": false,
  "collaborationLiveChat": true,
  "collaborationFileSharing": false,
  "participantsRaiseHand": true,
  "participantsHostControls": true,
  "participantsCoHost": true,
  "participantsParticipantList": true,
  "participantsRemoveParticipants": true,
  "productivityMeetingRecording": true,
  "productivityLiveCaptions": true,
  "productivityMeetingNotes": true,
  "productivityAttendanceReport": true,
  "productivityMeetingSummaryAI": true
}',
'test-seed',
'test-seed'
);

-- Sample 2: Team Collaboration Mode
INSERT INTO "{{USER_SCHEMA}}"."live_meeting_settings"
(features_json, created_by, updated_by)
VALUES
(
'{
  "meetingManagementInstantMeeting": true,
  "meetingManagementScheduleMeeting": true,
  "meetingManagementRecurringMeetings": false,
  "meetingManagementMeetingInvitations": true,
  "meetingManagementWaitingRoom": false,
  "audioVideoHdVideo": true,
  "audioVideoHdAudio": true,
  "audioVideoMuteUnmute": true,
  "audioVideoCameraOnOff": true,
  "audioVideoNoiseCancellation": false,
  "collaborationScreenSharing": true,
  "collaborationMultipleScreenShare": true,
  "collaborationWhiteboard": true,
  "collaborationLiveChat": true,
  "collaborationFileSharing": true,
  "participantsRaiseHand": true,
  "participantsHostControls": true,
  "participantsCoHost": true,
  "participantsParticipantList": true,
  "participantsRemoveParticipants": false,
  "productivityMeetingRecording": true,
  "productivityLiveCaptions": true,
  "productivityMeetingNotes": true,
  "productivityAttendanceReport": false,
  "productivityMeetingSummaryAI": true
}',
'test-seed',
'test-seed'
);

-- Check latest row
SELECT id, record_id, created_date, updated_date, features_json
FROM "{{USER_SCHEMA}}"."live_meeting_settings"
WHERE is_delete = false
ORDER BY id DESC
LIMIT 5;
