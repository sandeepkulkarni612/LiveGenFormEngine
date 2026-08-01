using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Repository;

namespace LiveGenFormEngineServer.Services
{
    public class CalendarEventsService
    {
        private readonly CalendarEventsRepository _calendarEventsRepository;

        public CalendarEventsService(CalendarEventsRepository calendarEventsRepository)
        {
            _calendarEventsRepository = calendarEventsRepository;
        }

        public Task<Dictionary<string, object>> AddEventAsync(CalendarEventUpsertModel model)
            => _calendarEventsRepository.AddEventAsync(model);

        public Task<Dictionary<string, object>> AddPublicBookingAsync(PublicBookingRequest request)
            => _calendarEventsRepository.AddPublicBookingAsync(request);

        public Task<Dictionary<string, object>> UpdateEventAsync(Guid recordId, CalendarEventUpsertModel model)
            => _calendarEventsRepository.UpdateEventAsync(recordId, model);

        public Task<Dictionary<string, object>> DeleteEventAsync(Guid recordId)
            => _calendarEventsRepository.DeleteEventAsync(recordId);

        public Task<List<Dictionary<string, object>>> ListEventsAsync(string? userEmail = null)
            => _calendarEventsRepository.ListEventsAsync(userEmail);

        public Task<List<Dictionary<string, object>>> ListUpcomingEventsAsync(int daysAhead)
            => _calendarEventsRepository.ListUpcomingEventsAsync(daysAhead);
    }
}
