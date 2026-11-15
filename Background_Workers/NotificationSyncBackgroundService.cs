using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.Repository;
using LiveGenFormEngineServer.Services;
using System.Text.Json;

namespace LiveGenFormEngineServer.Background_Workers
{
    /// <summary>
    /// Runs every 5 minutes.
    /// 1. Syncs email_jobs (Failed / Delivered) → notifications
    /// 2. Syncs form_document_details (expiring within 8 days) → notifications
    /// 3. Pushes a WebSocket event to each affected user with their unread count.
    /// </summary>
    public class NotificationSyncBackgroundService : BackgroundService
    {
        private readonly ILogger<NotificationSyncBackgroundService> _logger;
        private readonly IServiceScopeFactory _scopeFactory;
        private readonly WebSocketService _wsService;
        private static readonly TimeSpan _interval = TimeSpan.FromMinutes(5);

        public NotificationSyncBackgroundService(
            ILogger<NotificationSyncBackgroundService> logger,
            IServiceScopeFactory scopeFactory,
            WebSocketService wsService)
        {
            _logger = logger;
            _scopeFactory = scopeFactory;
            _wsService = wsService;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            _logger.LogInformation("NotificationSyncBackgroundService started.");

            try
            {
                // Small initial delay so the rest of the app finishes starting.
                await Task.Delay(TimeSpan.FromSeconds(30), stoppingToken);

                while (!stoppingToken.IsCancellationRequested)
                {
                    try
                    {
                        await RunSyncAsync(stoppingToken);
                    }
                    catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
                    {
                        break;
                    }
                    catch (Exception ex)
                    {
                        _logger.LogError(ex, "NotificationSyncBackgroundService encountered an error.");
                    }

                    await Task.Delay(_interval, stoppingToken);
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                // Normal shutdown path.
            }

            _logger.LogInformation("NotificationSyncBackgroundService stopped.");
        }

        private async Task RunSyncAsync(CancellationToken ct)
        {
            // Use a fresh DI scope so scoped services (repository) are properly
            // disposed after each cycle.
            await using var scope = _scopeFactory.CreateAsyncScope();
            var repo = scope.ServiceProvider.GetRequiredService<INotificationRepository>();

            // 1. Sync email notifications
            await repo.SyncEmailJobNotificationsAsync();

            // 2. Sync document-expiry notifications
            await repo.SyncDocumentExpirationNotificationsAsync();

            // 3. Clean up stale doc-expiry notifications (date extended beyond 30d)
            await repo.CleanupStaleDocExpiryNotificationsAsync();

            // 4. Create in-app escalation notifications for overdue approval stages.
            var workflowService = scope.ServiceProvider.GetRequiredService<IFormWorkflowService>();
            await workflowService.ProcessEscalationsAsync();

            // 5. Push real-time update to connected users that have unread items
            var usersWithNew = await repo.GetUsersWithNewNotificationsAsync();

            foreach (var userEmail in usersWithNew)
            {
                if (ct.IsCancellationRequested) break;

                var unreadCount = await repo.GetUnreadCountAsync(userEmail);

                var payload = new
                {
                    type = "notification_update",
                    unreadCount,
                    timestamp = DateTime.UtcNow
                };

                await _wsService.SendToUserAsync(userEmail, payload);
            }

            _logger.LogInformation(
                "NotificationSync completed. Users notified: {Count}", usersWithNew.Count);
        }
    }
}
