//using LiveGenFormEngineServer.Models;
//using LiveGenFormEngineServer.Services;
//using Microsoft.AspNetCore.Authorization;
//using Microsoft.AspNetCore.Mvc;

//namespace LiveGenFormEngineServer.Controllers
//{
//    [Authorize]
//    [Route("api/[controller]")]
//    [ApiController]
//    public class NotificationsController : ControllerBase
//    {
//        private readonly NotificationsServices _notificationsServices;

//        public NotificationsController(NotificationsServices notificationsServices)
//        {
//            _notificationsServices = notificationsServices;
//        }

//        [HttpGet]
//        [Route("GetAll")]
//        public async Task<IActionResult> GetAll()
//        {
//            var result = await _notificationsServices.GetAllAsync();
//            return Ok(result);
//        }

//        [HttpPost]
//        [Route("Insert")]
//        public async Task<IActionResult> Insert(Notifications notification)
//        {
//            var result = await _notificationsServices.InsertAsync(notification);
//            return Ok(result);
//        }

//        [HttpPost]
//        [Route("Update")]
//        public async Task<IActionResult> Update(Notifications notification)
//        {
//            var result = await _notificationsServices.UpdateAsync(notification);
//            return Ok(result);
//        }

//        [HttpDelete]
//        [Route("Delete/{notificationId}/{userEmail}")]
//        public async Task<IActionResult> Delete(string notificationId, string userEmail)
//        {
//            var result = await _notificationsServices.DeleteAsync(notificationId, userEmail);
//            return Ok(result);
//        }

//        [HttpGet]
//        [Route("MarkAsRead/{notificationId}/{userEmail}")]
//        public async Task<IActionResult> MarkAsRead(string notificationId, string userEmail)
//        {
//            var result = await _notificationsServices.MarkAsReadAsync(notificationId, userEmail);
//            return Ok(result);
//        }
//    }
//}
