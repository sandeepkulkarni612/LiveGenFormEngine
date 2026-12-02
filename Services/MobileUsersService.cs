using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Repository;


namespace LiveGenFormEngineServer.Services
{

    public interface IMobileUsersService
    {
        Task<List<Dictionary<string, object>>> GetAllMobileUsersService();
        Task<List<Dictionary<string, object>>> GetByRecordIdService(string RecordId);
        Task<List<Dictionary<string, object>>> InsertNewMobileUserService(UserRegistration userRegistration);
        Task<List<Dictionary<string, object>>> UpdateMobileUserByRecordIdService(UserRegistration userRegistration);
        Task<List<Dictionary<string, object>>> DeleteMobileUserByRecordIdService(string RecordId, string DeletingUser);

        Task<List<Dictionary<string, object>>> GetAllMobileJobService();
        Task<List<Dictionary<string, object>>> GetMyAssignedMobileJobsService(string userEmail);
        Task<bool> CompleteMyAssignedMobileJobService(Guid jobRecordId, string userEmail, CancellationToken cancellationToken);
        Task<List<Dictionary<string, object>>> GetMobileJobByRecordIdService(string RecordId);
        Task<List<Dictionary<string, object>>> GetListOfAllMobileJobsAssignedByUserService(string user);
        Task<List<Dictionary<string, object>>> InsertNewMobileJobService(CommonPayload userRegistration);

        Task<List<Dictionary<string, object>>> UpdateMobileJobByRecordIdService(CommonPayload userRegistration);
        Task<List<Dictionary<string, object>>> UpdateMobileJobUserOnlyByRecordIdService(CommonPayload userRegistration);
        Task<List<Dictionary<string, object>>> DeleteMobileJobByRecordIdService(string RecordId);
        Task<List<Dictionary<string, object>>> RegisterLicensesCodeService(string RecordId);
        Task<Dictionary<string, object>> GetUserByLicenseCodeService(string licenseCode);
        Task<Dictionary<string, object>> GetUserByQrSecrateKeyService(string qrSecrateKey);

        // Task<List<FormNames>> GetListOfAllFormNamesService();
    }

    public class MobileUsersService : IMobileUsersService
    {
        private readonly IMobileUsersRepository _repository;

        public MobileUsersService(IMobileUsersRepository repository)
        {
            _repository = repository;
        }

        public async Task<List<Dictionary<string, object>>> GetAllMobileUsersService()
        {
            return await _repository.GetAllMobileUsersRepository();
        }

        public async Task<List<Dictionary<string, object>>> GetByRecordIdService(string RecordId)
        {
            return await _repository.GetByRecordIdRepository(RecordId);
        }

        public async Task<List<Dictionary<string, object>>> InsertNewMobileUserService(UserRegistration userRegistration)
        {
            return await _repository.InsertNewMobileUserRepository(userRegistration);
        }

        public async Task<List<Dictionary<string, object>>> UpdateMobileUserByRecordIdService(UserRegistration userRegistration)
        {
            return await _repository.UpdateMobileUserByRecordIdRepository(userRegistration);
        }

        public async Task<List<Dictionary<string, object>>> UpdateMobileJobUserOnlyByRecordId(UserRegistration userRegistration)
        {
            return await _repository.UpdateMobileUserByRecordIdRepository(userRegistration);
        }

        public async Task<List<Dictionary<string, object>>> DeleteMobileUserByRecordIdService(string RecordId, string DeletingUser)
        {
            return await _repository.DeleteMobileUserByRecordIdRepository(RecordId, DeletingUser);
        }

        public async Task<List<Dictionary<string, object>>> GetAllMobileJobService()
        {
            return await _repository.GetAllMobileJobRepository();
        }

        public async Task<List<Dictionary<string, object>>> GetMyAssignedMobileJobsService(string userEmail)
        {
            return await _repository.GetMyAssignedMobileJobsRepository(userEmail);
        }

        public async Task<bool> CompleteMyAssignedMobileJobService(
            Guid jobRecordId,
            string userEmail,
            CancellationToken cancellationToken)
        {
            return await _repository.CompleteMyAssignedMobileJobRepository(jobRecordId, userEmail, cancellationToken);
        }

        public async Task<List<Dictionary<string, object>>> GetListOfAllMobileJobsAssignedByUserService(string user)
        {
            return await _repository.GetListOfAllMobileJobsAssignedByUserRepository(user);
        }

        public async Task<List<Dictionary<string, object>>> GetMobileJobByRecordIdService(string RecordId)
        {
            return await _repository.GetMobileJobByRecordIdRepository(RecordId);
        }

        public async Task<List<Dictionary<string, object>>> InsertNewMobileJobService(CommonPayload userRegistration)
        {
            return await _repository.InsertNewMobileJobRepository(userRegistration);
        }

        public async Task<List<Dictionary<string, object>>> UpdateMobileJobByRecordIdService(CommonPayload userRegistration)
        {
            return await _repository.UpdateMobileJobByRecordIdRepository(userRegistration);
        }

        public async Task<List<Dictionary<string, object>>> UpdateMobileJobUserOnlyByRecordIdService(CommonPayload userRegistration)
        {
            return await _repository.UpdateMobileJobUserOnlyByRecordIdRepository(userRegistration);
        }

        public async Task<List<Dictionary<string, object>>> DeleteMobileJobByRecordIdService(string RecordId)
        {
            return await _repository.DeleteMobileJobByRecordIdRepository(RecordId);
        }

        public async Task<List<Dictionary<string, object>>> RegisterLicensesCodeService(string RegisterCode)
        {
            return await _repository.RegisterLicensesCodeRepository(RegisterCode);
        }

        public async Task<Dictionary<string, object>> GetUserByLicenseCodeService(string licenseCode)
        {
            return await _repository.GetUserByLicenseCodeRepository(licenseCode);
        }

        public async Task<Dictionary<string, object>> GetUserByQrSecrateKeyService(string qrSecrateKey)
        {
            return await _repository.GetUserByQrSecrateKeyRepository(qrSecrateKey);
        }

    }

}
