//using LiveGenFormEngineServer.Models;
//using LiveGenFormEngineServer.Repository;

//namespace LiveGenFormEngineServer.Services
//{
//    public class NotificationsServices
//    {
//        private readonly NotificationsRepository _notificationsRepository;

//        public NotificationsServices(NotificationsRepository notificationsRepository)
//        {
//            _notificationsRepository = notificationsRepository;
//        }

//        public Task<object> GetAllAsync() => _notificationsRepository.GetAllAsync();
//        public Task<object> InsertAsync(Notifications notification) => _notificationsRepository.InsertAsync(notification);
//        public Task<object> UpdateAsync(Notifications notification) => _notificationsRepository.UpdateAsync(notification);
//        public Task<object> DeleteAsync(string notificationId, string? modifiedBy) => _notificationsRepository.DeleteAsync(notificationId, modifiedBy);
//        public Task<object> MarkAsReadAsync(string notificationId, string? modifiedBy) => _notificationsRepository.MarkAsReadAsync(notificationId, modifiedBy);
//    }
//}
