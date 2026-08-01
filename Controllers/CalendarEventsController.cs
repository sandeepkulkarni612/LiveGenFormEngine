using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Globalization;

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
            return Ok(new { apidata = result });
        }

        [HttpPut("UpdateEvent/{recordId}")]
        public async Task<IActionResult> UpdateEvent(string recordId, [FromBody] CalendarEventUpsertModel model)
        {
            if (!Guid.TryParse(recordId, out Guid parsedRecordId))
                return BadRequest("Invalid recordId format.");

            if (model == null)
                return BadRequest("Event payload is required.");

            Dictionary<string, object> result = await _calendarEventsService.UpdateEventAsync(parsedRecordId, model);
            return Ok(new { apidata = result });
        }

        [HttpDelete("DeleteEvent/{recordId}")]
        public async Task<IActionResult> DeleteEvent(string recordId)
        {
            if (!Guid.TryParse(recordId, out Guid parsedRecordId))
                return BadRequest("Invalid recordId format.");

            Dictionary<string, object> result = await _calendarEventsService.DeleteEventAsync(parsedRecordId);
            return Ok(new { apidata = result });
        }

        [AllowAnonymous]
        [HttpGet("ListEvents")]
        public async Task<IActionResult> ListEvents([FromQuery] string? userEmail = null)
        {
            List<Dictionary<string, object>> result = await _calendarEventsService.ListEventsAsync(userEmail);
            return Ok(new { apidata = result });
        }

        [AllowAnonymous]
        [HttpGet("ListUpcomingEvents")]
        public async Task<IActionResult> ListUpcomingEvents([FromQuery] int daysAhead = 60)
        {
            List<Dictionary<string, object>> result = await _calendarEventsService.ListUpcomingEventsAsync(daysAhead);
            return Ok(new { apidata = result });
        }

        [AllowAnonymous]
        [HttpPost("SubmitBooking")]
        public async Task<IActionResult> SubmitBooking([FromBody] PublicBookingRequest request)
        {
            if (request == null)
                return BadRequest("Booking request is required.");

            if (string.IsNullOrWhiteSpace(request.GuestName) || string.IsNullOrWhiteSpace(request.GuestEmail))
                return BadRequest("Guest name and email are required.");

            try
            {
                await _calendarEventsService.AddPublicBookingAsync(request);

                string bookingDateText = request.SelectedDate;
                if (DateTime.TryParse(request.SelectedDate, CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsedDate))
                {
                    bookingDateText = parsedDate.ToString("dd/MM/yyyy", CultureInfo.InvariantCulture);
                }

                string subject = $"New booking request for {bookingDateText}";
                string body = $"""
                    <p>You have a new appointment booking request.</p>
                    <p><strong>Name:</strong> {request.GuestName}</p>
                    <p><strong>Email:</strong> {request.GuestEmail}</p>
                    <p><strong>Date:</strong> {bookingDateText}</p>
                    <p><strong>Slot:</strong> {request.SelectedSlotLabel}</p>
                    <p><strong>Time:</strong> {request.SelectedSlotStartTime} - {request.SelectedSlotEndTime}</p>
                    <p><strong>Duration:</strong> {request.DurationMinutes} minutes</p>
                    <p><strong>Notes:</strong> {request.GuestNotes}</p>
                    """;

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
