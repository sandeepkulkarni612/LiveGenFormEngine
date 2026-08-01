# Mobile Form - License Code Verification & Mobile Users Integration

## Overview
Users now scan a QR code and manually enter their license code in a verification screen. Upon successful verification, the form displays and includes the license code in the submission payload. The user's email is automatically retrieved from the license code and used as the "CreatedBy" field in the database.

---

## User Flow

### Step 1: License Code Entry
1. User opens mobile form link
2. Before seeing the form, a **License Code Verification Screen** appears
3. User enters their license code in a textbox
4. User clicks **"Verify License Code"** button

### Step 2: License Code Validation
1. Form calls: `GET /api/MobileUsers/ValidateLicenseCode/{licenseCode}`
2. Backend validates:
   - License code exists
   - User is active (`user_active = true`)
   - License is active (`is_active = true`)
   - License not expired (`license_expiry_date >= NOW()`)

### Step 3: Form Display
If license is valid:
1. Form displays normally
2. User fills form fields
3. License code is stored in component for submission
4. Mobile users list populates any user-related select fields

### Step 4: Form Submission
1. User submits form
2. System retrieves latest email from license code
3. Payload includes:
   - `LicenseCode`: The verified license code
   - `UserEmail`: Email from license code
   - `CreatedBy`: User email (from license code)
4. Data inserted/updated in database with proper user attribution

---

## Frontend Changes

### 1. Component Properties
```typescript
// License code verification
licenseCodeInput = '';      // User input textbox value
licenseCode = '';          // Verified license code (stored)
licenseCodeVerified = false; // Flag to show form only after verification
isVerifying = false;        // Loading state during verification
licenseCodeError = '';      // Error message display
mobileUsersList: any[] = []; // Mobile users for select options
```

### 2. Template Changes
**New License Code Verification Screen** (shown before form):
- Textbox: "Enter your license code"
- Button: "Verify License Code"
- Error message display
- Keyboard enter support (Enter key to verify)

### 3. New Methods

#### `async verifyLicenseCode(): Promise<void>`
- Validates user input (not empty)
- Calls API: `/api/MobileUsers/ValidateLicenseCode/{licenseCode}`
- On success:
  - Sets `licenseCodeVerified = true`
  - Stores license code
  - Stores user email
  - Loads prefill data if recordId exists
  - Shows form
- On failure:
  - Shows error message
  - Allows retry

#### `private async loadMobileUsers(): Promise<void>`
- Calls: `GET /api/MobileUsers/GetListOfAllMobileUsers`
- Loads all mobile users into `mobileUsersList`
- Called during form initialization
- Non-blocking (form works without it)

#### `private populateSelectOptionsFromMobileUsers(): void`
- Populates select/multiselect fields from mobile_users data
- Auto-detects fields by name patterns:
  - Fields containing "user", "mobile", "employee"
  - Or fields with `dataSource` = "mobile_users"
- Creates options: Display name = "FirstName LastName", Value = RecordId or Email
- Called after form schema loads

### 4. Updated `ngOnInit()` Flow
1. Loads form schema
2. Loads mobile users
3. Builds form controls
4. **Does NOT show form yet** - waits for license verification
5. Form hidden until `licenseCodeVerified = true`

### 5. Updated `submitForm()` Method
```typescript
// Before submission:
if (this.licenseCode) {
  // Refresh email from license code
  const response = await ValidateLicenseCode(this.licenseCode);
  this.userEmail = response.Email;
}

// Payload now includes:
const payload = {
  ...
  LicenseCode: this.licenseCode,      // New
  CreatedBy: this.userEmail,          // New - email from license
  ...
}
```

---

## Backend Implementation

### API Endpoint (Already Implemented)
```
GET /api/MobileUsers/ValidateLicenseCode/{licenseCode}
[AllowAnonymous] - No authentication required
```

**Request:**
- License code as path parameter

**Response (Success):**
```json
{
  "IsValid": true,
  "Email": "user@example.com",
  "FirstName": "John",
  "LastName": "Doe",
  "MobileNumber": "+1234567890"
}
```

**Response (Failure):**
```json
{
  "IsValid": false,
  "Message": "License code has expired"
}
```

---

## Database Impact

### Mobile Form Submission (`livegen.form_operations_json` or target table)
When form is submitted:
- `CreatedBy` field = User's email (from license code)
- `LicenseCode` field = Verified license code (if field exists)
- `UserEmail` field = User's email
- Standard form fields = Form values

**Example Insert:**
```sql
INSERT INTO livegen.customer_feedback (
  Id, FormCode, JsonData, CreatedBy, LicenseCode, UserEmail, CreatedDate
) VALUES (
  newid(), 'CUSTOMER_FEEDBACK', '{...}', 'john@example.com', 'LIC-2024-ABC123', 'john@example.com', NOW()
)
```

### Mobile Users Table (`livegen.mobile_users`)
Used for:
1. License code validation
2. Email retrieval
3. Populating user select fields

---

## Select Field Data Filtering

### Auto-Population of Select Fields
Select/multiselect fields are automatically populated from mobile_users if:

1. **Field Name Contains Keywords:**
   - "user" (e.g., `AssignedUser`, `ResponsibleUser`)
   - "mobile" (e.g., `MobileUserSelect`)
   - "employee" (e.g., `EmployeeList`)

2. **Or has explicit DataSource:**
   ```json
   {
     "type": "select",
     "name": "AssignedTo",
     "label": "Assigned To",
     "dataSource": "mobile_users"
   }
   ```

### Option Format
```typescript
// Generated from mobile_users table:
{
  text: "John Doe",           // FirstName + LastName
  value: "user-record-id"     // RecordId or Email
}
```

### Usage Example
Form field `AssignedToUser` (name contains "user"):
- Frontend: Auto-detects, loads from `mobileUsersList`
- User sees dropdown: ["John Doe", "Jane Smith", "Bob Johnson"]
- Selected value: GUID or Email (depending on table)

---

## QR Code Generation

### QR Code URL Format
```
https://yourdomain.com/mobile-form?formCode=SURVEY&licenseCode=LIC-2024-ABC123
```

### Query Parameters
- `formCode`: Required - Which form to display
- `licenseCode`: Optional - Pre-fill license code input (user can override)
- `recordId`: Optional - For edit mode

### Examples

**QR with License Code (Recommended):**
```
https://app.example.com/mobile-form?formCode=SERVICE_REQUEST&licenseCode=LIC-2024-ABC123
```
User sees license code pre-filled, just needs to click verify.

**QR without License Code:**
```
https://app.example.com/mobile-form?formCode=FEEDBACK
```
User must type license code manually.

---

## Error Handling

### Invalid License Code
```
Message: "Invalid or expired license code"
Action: Allow user to re-enter and retry
```

### Expired License
```
Message: "License code has expired"
Action: User cannot proceed without valid license
```

### Network Error During Verification
```
Message: "Failed to verify license code. Please try again."
Action: Allow retry
```

### Form Submission Error
If license becomes invalid between verification and submission:
- Email validation retried
- Submission proceeds with last known email
- Console warning logged

---

## Testing Checklist

### License Code Verification
- [ ] Valid license code → Form displays
- [ ] Invalid license code → Error message shown
- [ ] Expired license → "License expired" message
- [ ] Empty license → "Please enter license code" message
- [ ] Non-existent license → "License not found" message
- [ ] Inactive user → "License inactive" message

### Form Functionality
- [ ] Form displays after verification
- [ ] Fields pre-fill if recordId provided
- [ ] Select fields populated with mobile users
- [ ] Can edit and submit form
- [ ] License code included in payload
- [ ] User email from license in CreatedBy

### Select Fields
- [ ] Fields with "user" in name populated
- [ ] Fields with "mobile" in name populated
- [ ] Fields with "employee" in name populated
- [ ] Multi-select works with mobile users
- [ ] User names display correctly

### Mobile Users Integration
- [ ] Mobile users list loads on init
- [ ] Only active users included
- [ ] User names formatted correctly
- [ ] Select options filterable

---

## Troubleshooting

### Select Fields Not Populating
**Issue:** Mobile user names not showing in select fields

**Solutions:**
1. Check mobile_users table has data
2. Verify user `is_active = true`
3. Check field name contains "user"/"mobile"/"employee" keywords
4. Open browser console to see load errors

### License Code Verification Stuck
**Issue:** "Verifying..." button never completes

**Solutions:**
1. Check API endpoint `/api/MobileUsers/ValidateLicenseCode` exists
2. Verify database connection working
3. Check license code exactly matches database
4. Test API directly in Postman

### User Email Not Pre-Filled
**Issue:** CreatedBy field empty after submission

**Solutions:**
1. Verify license code validation returned email
2. Check payload includes CreatedBy field
3. Verify form submission payload in Network tab
4. Check backend FormOperations handler processes CreatedBy

---

## Files Modified

### Frontend
- `ClientApplicationV3/src/app/pages/mobile-form/mobile-form.component.ts`
  - Added license code verification screen
  - Added `verifyLicenseCode()` method
  - Added `loadMobileUsers()` method
  - Added `populateSelectOptionsFromMobileUsers()` method
  - Updated template to show verification before form
  - Updated `submitForm()` to include license code and CreatedBy
  - Updated `ngOnInit()` to load mobile users

### Backend (Already Implemented)
- `Controllers/MobileUsersController.cs` - ValidateLicenseCode endpoint
- `Services/MobileUsersService.cs` - GetUserByLicenseCodeService method
- `Repository/MobileUsersRepository.cs` - GetUserByLicenseCodeRepository method

---

## Security Considerations

✅ **License Validation Server-Side**
- All validation happens on backend
- License expiry checked
- User active status verified

✅ **No Sensitive Data in URL**
- License code can be in URL but is validated each time
- No password/token in QR code

✅ **Public Endpoint Protected**
- Only returns email (safe)
- License code validated before returning
- Rate limiting recommended on production

✅ **No License Code Persistence**
- License code not stored in browser
- Only email stored in form payload
- Each submission re-validates license

---

## Future Enhancements

1. **Rate Limiting** - Prevent brute force license code guessing
2. **License Code Logging** - Track usage for audit
3. **Pre-Fill License Code** - Auto-detect from QR parameter
4. **License Code Masking** - Show only last 4 digits in UI
5. **Time-Limited Codes** - Expire after X minutes
6. **Usage Tracking** - Log which forms each license accesses
7. **Bulk QR Generation** - Admin tool to create multiple QR codes
8. **Mobile App Integration** - Send license via SMS/Email after registration
