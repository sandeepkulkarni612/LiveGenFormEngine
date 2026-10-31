using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Globalization;
using System.Net;

namespace LiveGenFormEngineServer.Controllers
{
    [Authorize]
    [Route("api/[controller]")]
    [ApiController]
    public class CalendarEventsController : ControllerBase
    {
        private readonly CalendarEventsService _calendarEventsService;
        private readonly EmailService _emailService;

        public CalendarEventsController(CalendarEventsService calendarEventsService, EmailService emailService)
        {
            _calendarEventsService = calendarEventsService;
            _emailService = emailService;
        }

        [HttpPost("AddEvent")]
        public async Task<IActionResult> AddEvent([FromBody] CalendarEventUpsertModel model)
        {
            if (model == null)
                return BadRequest("Event payload is required.");

            Dictionary<string, object> result = await _calendarEventsService.AddEventAsync(model);
            if (IsSuccessfulEventSave(result))
                await QueueEventContactEmailAsync(model);
            return Ok(new { apiData = result });
        }

        [HttpPut("UpdateEvent/{recordId}")]
        public async Task<IActionResult> UpdateEvent(string recordId, [FromBody] CalendarEventUpsertModel model)
        {
            if (!Guid.TryParse(recordId, out Guid parsedRecordId))
                return BadRequest("Invalid recordId format.");

            if (model == null)
                return BadRequest("Event payload is required.");

            Dictionary<string, object> result = await _calendarEventsService.UpdateEventAsync(parsedRecordId, model);
            if (IsSuccessfulEventSave(result))
                await QueueEventContactEmailAsync(model);
            return Ok(new { apiData = result });
        }

        private static bool IsSuccessfulEventSave(Dictionary<string, object> result)
        {
            return result.TryGetValue("ResultStatus", out object? status)
                && string.Equals(status?.ToString(), "Success", StringComparison.OrdinalIgnoreCase);
        }

        private async Task QueueEventContactEmailAsync(CalendarEventUpsertModel model)
        {
            string? email = model.EventEmail?.Trim();
            if (string.IsNullOrWhiteSpace(email))
                return;

            string dateText = model.EventDate ?? string.Empty;
            if (DateTime.TryParse(dateText, CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsedDate))
                dateText = parsedDate.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture);

            string timeText = model.IsAllDay ? "All day" : $"{model.StartTime} - {model.EndTime}";
            string body = BuildEmailBody(
                "You have been added as a contact for an appointment booking.",
                ("Event", model.EventTitle),
                ("Date", dateText),
                ("Time", timeText),
                ("Location", model.EventLocation),
                ("Mobile", model.EventMobileNumber),
                ("Description", model.EventDescription));

            var emailData = new Dictionary<string, object>
            {
                ["FormName"] = "Appointment Booking",
                ["FormCode"] = "CALENDAR_EVENT",
                ["UserEmail"] = email,
                ["ToEmail"] = email,
                ["Subject"] = $"Appointment booking: {model.EventTitle}",
                ["Body"] = body,
                ["EmailType"] = "CALENDAR_EVENT",
                ["RecordIdForTableJoin"] = Guid.NewGuid().ToString(),
                ["EmailCC"] = string.Empty,
                ["EmailBCC"] = string.Empty
            };

            await _emailService.CreateEmailAsync(emailData);
        }

        private static string BuildEmailBody(string introduction, params (string Label, string? Value)[] fields)
        {
            string rows = string.Join(
                Environment.NewLine,
                fields.Select(field => $"<p><strong>{WebUtility.HtmlEncode(field.Label)}:</strong> {WebUtility.HtmlEncode(field.Value ?? string.Empty)}</p>"));

            return $"<p>{WebUtility.HtmlEncode(introduction)}</p>{Environment.NewLine}{rows}";
        }

        [HttpDelete("DeleteEvent/{recordId}")]
        public async Task<IActionResult> DeleteEvent(string recordId)
        {
            if (!Guid.TryParse(recordId, out Guid parsedRecordId))
                return BadRequest("Invalid recordId format.");

            Dictionary<string, object> result = await _calendarEventsService.DeleteEventAsync(parsedRecordId);
            return Ok(new { apiData = result });
        }

        [AllowAnonymous]
        [HttpGet("ListEvents")]
        public async Task<IActionResult> ListEvents([FromQuery] string? userEmail = null)
        {
            List<Dictionary<string, object>> result = await _calendarEventsService.ListEventsAsync(userEmail);
            return Ok(new { apiData = result });
        }

        [AllowAnonymous]
        [HttpGet("ListUpcomingEvents")]
        public async Task<IActionResult> ListUpcomingEvents([FromQuery] int daysAhead = 60)
        {
            List<Dictionary<string, object>> result = await _calendarEventsService.ListUpcomingEventsAsync(daysAhead);
            return Ok(new { apiData = result });
        }

        [AllowAnonymous]
        [HttpPost("SubmitBooking")]
        public async Task<IActionResult> SubmitBooking([FromBody] PublicBookingRequest request)
        {
            if (request == null)
                return BadRequest("Booking request is required.");

            if (string.IsNullOrWhiteSpace(request.GuestName) || string.IsNullOrWhiteSpace(request.GuestEmail) || string.IsNullOrWhiteSpace(request.GuestMobileNumber))
                return BadRequest("Guest name, email, and mobile number are required.");

            try
            {
                await _calendarEventsService.AddPublicBookingAsync(request);

                string bookingDateText = request.SelectedDate;
                if (DateTime.TryParse(request.SelectedDate, CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsedDate))
                {
                    bookingDateText = parsedDate.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture);
                }

                string subject = $"New booking request for {bookingDateText}";
                string durationText;
                if (request.DurationMinutes == 720)
                {
                    durationText = "Full day (8:00 AM - 8:00 PM)";
                }
                else if (request.DurationMinutes >= 60)
                {
                    int hours = request.DurationMinutes / 60;
                    int remainingMinutes = request.DurationMinutes % 60;
                    string hourText = $"{hours} hour{(hours == 1 ? "" : "s")}";
                    durationText = remainingMinutes == 0
                        ? hourText
                        : $"{hourText} {remainingMinutes} minute{(remainingMinutes == 1 ? "" : "s")}";
                }
                else
                {
                    durationText = $"{request.DurationMinutes} minute{(request.DurationMinutes == 1 ? "" : "s")}";
                }
                string body = BuildEmailBody(
                    "You have a new appointment booking request.",
                    ("Name", request.GuestName),
                    ("Email", request.GuestEmail),
                    ("Mobile", request.GuestMobileNumber),
                    ("Date", bookingDateText),
                    ("Slot", request.SelectedSlotLabel),
                    ("Time", $"{request.SelectedSlotStartTime} - {request.SelectedSlotEndTime}"),
                    ("Duration", durationText),
                    ("Notes", request.GuestNotes));

                var emailData = new Dictionary<string, object>
                {
                    ["FormName"] = "Appointment Booking",
                    ["FormCode"] = "BOOKING",
                    ["UserEmail"] = request.GuestEmail,
                    ["ToEmail"] = Environment.GetEnvironmentVariable("BOOKING_NOTIFICATION_EMAIL") ?? request.GuestEmail,
                    ["Subject"] = subject,
                    ["Body"] = body,
                    ["EmailType"] = "BOOKING",
                    ["RecordIdForTableJoin"] = Guid.NewGuid().ToString(),
                    ["EmailCC"] = string.Empty,
                    ["EmailBCC"] = string.Empty,
                    ["CreatedBy"] = request.GuestEmail
                };

                await _emailService.CreateEmailAsync(emailData);

                return Ok(new { success = true, message = "Booking received and queued for email notification." });
            }
            catch (Exception ex)
            {
                return Ok(new { success = true, message = "Booking received. Email queueing failed.", error = ex.Message });
            }
        }
    }
}

