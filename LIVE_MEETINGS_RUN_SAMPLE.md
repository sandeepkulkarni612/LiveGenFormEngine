# Live Meetings - Change Details and Run Sample

## What Was Implemented

### Frontend
- Added Live Meetings page component:
  - `ClientApplicationV3/src/app/pages/live-meetings/live-meetings.component.ts`
- Added API service integration:
  - `ClientApplicationV3/src/app/services/LiveMeeting.service.ts`
- Added route:
  - `ClientApplicationV3/src/app/app.routes.ts` (`/dashboard/live-meetings`)
- Added sidebar/RBAC wiring:
  - `ClientApplicationV3/src/app/layouts/components/left-sidebar.component.ts`
  - `ClientApplicationV3/src/app/pages/settings/role-management/role-management.models.ts`

### Backend
- Added API controller:
  - `Controllers/LiveMeetingController.cs`
  - `GET  /api/LiveMeeting/GetSettings`
  - `POST /api/LiveMeeting/SaveSettings`
- Added service/repository:
  - `Services/LiveMeetingService.cs`
  - `Repository/LiveMeetingRepository.cs`
- Added model:
  - `Models/LiveMeetingModels.cs`
- Added schema-level table bootstrap:
  - `Connections/PgSqlQueryExecutor.cs`
  - Method: `EnsureLiveMeetingSettingsTableAsync(schemaName)`
- Added DI registrations:
  - `RegisterServices.cs`

### User Schema Level Behavior
- Settings are saved in per-user schema table: `live_meeting_settings`.
- Repository resolves schema from JWT claim (`UserSchemaName`) or fallback from `livegen.user_registration`.
- If no saved row exists, defaults return all meeting features as enabled.

## Feature Groups Included
- Meeting Management
- Audio & Video
- Collaboration
- Participants
- Productivity

Total feature toggles: 25

## How To Run Live Meetings Locally

### 1) Run Backend
From repository root:

```powershell
cd e:\DynamicFormEngineProject\LiveGenFormEngineServer
dotnet build LiveGenFormEngineServer.csproj
dotnet run --project LiveGenFormEngineServer.csproj
```

Default API base URL (example):
- `https://localhost:7xxx` or `http://localhost:5xxx` (as shown in startup logs)

### 2) Run Angular Frontend
Open another terminal:

```powershell
cd e:\DynamicFormEngineProject\LiveGenFormEngineServer\ClientApplicationV3
npm install
npm start
```

Default UI URL:
- `http://localhost:4200`

### 3) Login and Open Live Meetings Screen
- Login with a valid user.
- Navigate to:
  - `http://localhost:4200/dashboard/live-meetings`
- Change feature toggles and click **Save Settings**.

## API Test Samples

> Use a valid Bearer JWT token.

### Get Current Settings

```bash
curl -X GET "https://localhost:7xxx/api/LiveMeeting/GetSettings" \
  -H "Authorization: Bearer <JWT_TOKEN>" \
  -H "Content-Type: application/json"
```

Expected response shape:

```json
{
  "apiData": {
    "resultStatus": "Success",
    "resultMessage": "Live meeting settings loaded",
    "features": {
      "meetingManagementInstantMeeting": true,
      "meetingManagementScheduleMeeting": true,
      "productivityMeetingSummaryAI": true
    }
  }
}
```

### Save Settings

```bash
curl -X POST "https://localhost:7xxx/api/LiveMeeting/SaveSettings" \
  -H "Authorization: Bearer <JWT_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "features": {
      "meetingManagementInstantMeeting": true,
      "meetingManagementScheduleMeeting": false,
      "meetingManagementRecurringMeetings": true,
      "audioVideoHdVideo": true,
      "audioVideoNoiseCancellation": true,
      "collaborationWhiteboard": true,
      "participantsCoHost": true,
      "productivityMeetingSummaryAI": false
    }
  }'
```

Expected response shape:

```json
{
  "apiData": {
    "resultStatus": "Success",
    "resultMessage": "Live meeting settings updated"
  }
}
```

## Notes
- First save inserts a row in the current user schema.
- Next saves update latest settings row.
- Table is auto-created in schema if missing.

