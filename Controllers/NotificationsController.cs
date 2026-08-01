using LiveGenFormEngineServer.Repository;
using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LiveGenFormEngineServer.Controllers
{
    [Authorize]
    [Route("api/[controller]")]
    [ApiController]
    public class NotificationsController : ControllerBase
    {
        private readonly INotificationRepository _repo;
        private readonly IHeaderTokenValidationService _tokenService;

        public NotificationsController(
            INotificationRepository repo,
            IHeaderTokenValidationService tokenService)
        {
            _repo = repo;
            _tokenService = tokenService;
        }

        // ── helper ────────────────────────────────────────────────────────────

        private IActionResult? RequireEmail(out string email)
        {
            email = _tokenService.GetUserEmail() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(email))
                return Unauthorized(new { message = "User email not found in token." });
            return null;
        }

        // ── GET /api/Notifications/GetAll ─────────────────────────────────────
        /// <summary>Returns all active notifications for the authenticated user.</summary>
        [HttpGet("GetAll")]
        public async Task<IActionResult> GetAll()
        {
            var err = RequireEmail(out var email);
            if (err != null) return err;

            var data = await _repo.GetAllForUserAsync(email);
            return Ok(new { apidata = data });
        }

        // ── GET /api/Notifications/UnreadCount ───────────────────────────────
        /// <summary>Returns the number of unread notifications for the authenticated user.</summary>
        [HttpGet("UnreadCount")]
        public async Task<IActionResult> UnreadCount()
        {
            var err = RequireEmail(out var email);
            if (err != null) return err;

            var count = await _repo.GetUnreadCountAsync(email);
            return Ok(new { unreadCount = count });
        }

        // ── PATCH /api/Notifications/MarkAsRead/{notificationId} ─────────────
        /// <summary>Marks a single notification as read.</summary>
        [HttpPatch("MarkAsRead/{notificationId}")]
        public async Task<IActionResult> MarkAsRead(string notificationId)
        {
            var err = RequireEmail(out var email);
            if (err != null) return err;

            if (!Guid.TryParse(notificationId, out _))
                return BadRequest(new { message = "Invalid notification ID." });

            await _repo.MarkAsReadAsync(notificationId, email);
            return Ok(new { message = "Marked as read." });
        }

        // ── PATCH /api/Notifications/MarkAllAsRead ───────────────────────────
        /// <summary>Marks all notifications as read for the authenticated user.</summary>
        [HttpPatch("MarkAllAsRead")]
        public async Task<IActionResult> MarkAllAsRead()
        {
            var err = RequireEmail(out var email);
            if (err != null) return err;

            await _repo.MarkAllAsReadAsync(email);
            return Ok(new { message = "All marked as read." });
        }

        // ── DELETE /api/Notifications/PermanentDelete/{notificationId} ────────
        /// <summary>Permanently deletes a notification record (no soft-delete).</summary>
        [HttpDelete("PermanentDelete/{notificationId}")]
        public async Task<IActionResult> PermanentDelete(string notificationId)
        {
            var err = RequireEmail(out var email);
            if (err != null) return err;

            if (!Guid.TryParse(notificationId, out _))
                return BadRequest(new { message = "Invalid notification ID." });

            await _repo.PermanentDeleteAsync(notificationId, email);
            return Ok(new { message = "Notification permanently deleted." });
        }

        // ── POST /api/Notifications/RemindMe ─────────────────────────────────
        /// <summary>
        /// Snoozes a notification — it will re-appear after the specified time.
        /// Body: { "notificationId": "...", "remindAt": "2026-05-10T09:00:00Z" }
        /// </summary>
        // ── GET /api/Notifications/EmailJobDetails/{emailJobRecordId} ──────────
        /// <summary>Returns full email job details for the notification detail popup.</summary>
        [HttpGet("EmailJobDetails/{emailJobRecordId}")]
        public async Task<IActionResult> GetEmailJobDetails(string emailJobRecordId)
        {
            var err = RequireEmail(out _);
            if (err != null) return err;

            if (!Guid.TryParse(emailJobRecordId, out _))
                return BadRequest(new { message = "Invalid email job ID." });

            var details = await _repo.GetEmailJobDetailsAsync(emailJobRecordId);
            if (details == null) return NotFound(new { message = "Email job not found." });
            return Ok(new { apidata = details });
        }
    }

    // ── Request DTO ───────────────────────────────────────────────────────────
    public sealed class RemindMeRequest
    {
        public string NotificationId { get; set; } = string.Empty;
        public DateTime RemindAt { get; set; }
    }
}

