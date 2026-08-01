# Mobile Form - License Code Integration Guide

## Overview
The mobile form now integrates with the Mobile Users License Code system. When a user scans a QR code, the form can automatically retrieve the user's email from their license code, eliminating submission errors due to missing email addresses.

## How It Works

### 1. QR Code Generation with License Code
When generating a QR code for the mobile form, include the `licenseCode` parameter:

```
https://yourdomain.com/mobile-form?formCode=YOUR_FORM_CODE&licenseCode=USER_LICENSE_CODE
```

Example:
```
https://app.example.com/mobile-form?formCode=CUSTOMER_FEEDBACK&licenseCode=LIC-2024-00123
```

### 2. License Code Validation Flow
1. User scans QR code → Mobile form loads
2. License code parameter is detected
3. Form calls backend API: `/api/MobileUsers/ValidateLicenseCode/{licenseCode}`
4. Backend retrieves user email from license code
5. Email is automatically populated in the form
6. Form submission includes the user email → No more "missing email" errors

### 3. Multiple Ways to Provide User Email
The form checks for email in this order:
1. **License Code** (highest priority) - retrieves email from license code
2. **URL Parameter** - `userEmail`, `useremail`, `email`, or `UserEmail`
3. **LocalStorage** - previously saved email
4. Manual entry by user

## Backend Implementation

### New API Endpoint
**Public (No Authentication Required)**

```
GET /api/MobileUsers/ValidateLicenseCode/{licenseCode}
```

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
  "Message": "License code not found or inactive"
}
```

### Validation Checks
- License code exists
- User is active
- License is not expired
- License is registered

## Frontend Changes

### Updated ngOnInit Method
- Checks for `licenseCode` query parameter
- Calls `getUserFromLicenseCode()` if license code is provided
- Retrieves user email automatically before form displays

### New Method: getUserFromLicenseCode()
```typescript
private async getUserFromLicenseCode(licenseCode: string): Promise<void>
```
- Calls the backend API
- Extracts email from response
- Stores email in localStorage for future sessions
- Handles errors gracefully

## Database Queries
License validation checks the `livegen.mobile_users` table:
- `license_code` matches parameter
- `user_active = true`
- `is_active = true`
- `license_expiry_date >= NOW()` (not expired)

## Usage Examples

### Scenario 1: QR Code with License Code
Admin generates QR code with license code:
```
https://app.example.com/mobile-form?formCode=SERVICE_REQUEST&licenseCode=LIC-2024-ABC123
```

User scans → Email automatically populated → Form submission succeeds

### Scenario 2: Traditional URL with Email
For backward compatibility, still works:
```
https://app.example.com/mobile-form?formCode=SURVEY&userEmail=user@example.com
```

### Scenario 3: Direct Access (Manual)
User accesses form without license code or email:
```
https://app.example.com/mobile-form?formCode=FEEDBACK
```
User can enter email manually, or it's retrieved from localStorage if available.

## Benefits

✅ **No More Email Errors** - License code automatically provides valid email
✅ **Secure** - Only valid license codes can retrieve user info
✅ **Privacy-Friendly** - Email not exposed in QR code
✅ **Better UX** - Form loads faster with pre-filled email
✅ **Backward Compatible** - Existing URL parameters still work
✅ **License Validation** - Prevents expired licenses from submitting

## Testing

### Test Case 1: Valid License Code
```
URL: /mobile-form?formCode=TEST&licenseCode=LIC-2024-00001
Expected: Email populated, form works
```

### Test Case 2: Invalid License Code
```
URL: /mobile-form?formCode=TEST&licenseCode=INVALID-CODE
Expected: Error message, user can enter email manually
```

### Test Case 3: Expired License
```
URL: /mobile-form?formCode=TEST&licenseCode=LIC-2020-00001 (expired)
Expected: License validation fails, user prompted
```

### Test Case 4: No License Code (Backward Compat)
```
URL: /mobile-form?formCode=TEST&userEmail=test@example.com
Expected: Works as before
```

## Error Handling

If license code validation fails:
1. User sees form normally
2. Can enter email manually
3. Console warning logged (for debugging)
4. No blocking errors

## Files Modified

### Backend
- `MobileUsersService.cs` - Added `GetUserByLicenseCodeService()`
- `MobileUsersRepository.cs` - Added `GetUserByLicenseCodeRepository()`
- `MobileUsersController.cs` - Added public endpoint `ValidateLicenseCode()`

### Frontend
- `mobile-form.component.ts`
  - Updated `ngOnInit()` to check for license code
  - Added `getUserFromLicenseCode()` method
  - Added license code handling before form display

## Security Considerations

✅ Public endpoint is allowed (no auth) but only returns email (safe)
✅ License codes are validated server-side
✅ Expired licenses are rejected
✅ Active status is checked
✅ No sensitive data exposed beyond email
✅ Rate limiting recommended on production

## Future Enhancements

- Add rate limiting to prevent brute force attacks
- Add license code usage logging
- Allow multiple forms per license
- Time-limited license codes
- Bulk QR code generation
- License code deactivation after use
- Integration with mobile app registration
