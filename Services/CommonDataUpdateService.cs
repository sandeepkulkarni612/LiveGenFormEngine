using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Repository;

namespace LiveGenFormEngineServer.Services
{
    public class CommonDataUpdateService
    {


        private readonly CommonDataUpdateRepository _commonDataUpdateRepository;

        public CommonDataUpdateService(CommonDataUpdateRepository commonDataUpdateRepository)
        {

            _commonDataUpdateRepository = commonDataUpdateRepository;
        }

        public async Task<string> UpdateApplicatinFormFieldDataService(FormOperation formOperation)
        {
            try
            {
                var result = await _commonDataUpdateRepository.UpdateApplicatinFormFieldDataRepository(formOperation);
                return result;
            }
            catch (Exception ex)
            {
                return $"Internal server error: {ex.Message}";
            }

        }
    }
}
