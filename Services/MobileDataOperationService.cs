using LiveGenFormEngineServer.Models;

namespace LiveGenFormEngineServer.Services
{
    public interface IMobileDataOperationService
    {
        Task<List<Dictionary<string, object>>> GetByRecordAsync(MobileGetByRecordRequest request);
        Task<List<Dictionary<string, object>>> GetByRecordForQrAsync(MobileGetByRecordRequest request);
        Task<List<Dictionary<string, object>>> UpdateAsync(MobileUpdateRequest request);
    }

    public class MobileDataOperationService : IMobileDataOperationService
    {
        private readonly FormOperationsService _formOperationsService;

        public MobileDataOperationService(FormOperationsService formOperationsService)
        {
            _formOperationsService = formOperationsService;
        }

        public async Task<List<Dictionary<string, object>>> GetByRecordAsync(MobileGetByRecordRequest request)
        {
            if (request == null)
            {
                throw new ArgumentNullException(nameof(request));
            }

            if (string.IsNullOrWhiteSpace(request.FormCode))
            {
                throw new ArgumentException("FormCode is required.");
            }

            if (string.IsNullOrWhiteSpace(request.RecordId))
            {
                throw new ArgumentException("RecordId is required.");
            }

            if (string.IsNullOrWhiteSpace(request.UserEmail))
            {
                throw new ArgumentException("UserEmail is required.");
            }

            var payload = new FormOperation
            {
                TableName = request.TableName,
                Action = "GETBYRECORDID",
                RecordId = request.RecordId,
                FormCode = request.FormCode,
                UserEmail = request.UserEmail
            };

            return await _formOperationsService.ExecuteOperation(payload);
        }

        public async Task<List<Dictionary<string, object>>> GetByRecordForQrAsync(MobileGetByRecordRequest request)
        {
            if (request == null)
            {
                throw new ArgumentNullException(nameof(request));
            }

            if (string.IsNullOrWhiteSpace(request.FormCode))
            {
                throw new ArgumentException("FormCode is required.");
            }

            if (string.IsNullOrWhiteSpace(request.RecordId))
            {
                throw new ArgumentException("RecordId is required.");
            }

            var payload = new FormOperation
            {
                TableName = request.TableName,
                Action = "GETBYRECORDIDFORQR",
                RecordId = request.RecordId,
                FormCode = request.FormCode,
                UserEmail = string.Empty
            };

            return await _formOperationsService.GetByRecordForQr(payload);
        }

        public async Task<List<Dictionary<string, object>>> UpdateAsync(MobileUpdateRequest request)
        {
            if (request == null)
            {
                throw new ArgumentNullException(nameof(request));
            }

            if (string.IsNullOrWhiteSpace(request.FormCode))
            {
                throw new ArgumentException("FormCode is required.");
            }

            if (string.IsNullOrWhiteSpace(request.RecordId))
            {
                throw new ArgumentException("RecordId is required.");
            }

            if (string.IsNullOrWhiteSpace(request.JsonData))
            {
                throw new ArgumentException("JsonData is required.");
            }

            if (string.IsNullOrWhiteSpace(request.UserEmail))
            {
                throw new ArgumentException("UserEmail is required.");
            }

            var payload = new FormOperation
            {
                TableName = request.TableName,
                Action = "UPDATE",
                RecordId = request.RecordId,
                JsonData = request.JsonData,
                FormCode = request.FormCode,
                UserEmail = request.UserEmail
            };

            return await _formOperationsService.ExecuteOperation(payload);
        }
    }
}
