using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace LiveGenFormEngineServer.Controllers
{
    [ApiController]
    [Route("api/client")]
    public class ClientController : ControllerBase
    {
        private readonly IClientService _clientService;

        public ClientController(IClientService clientService)
        {
            _clientService = clientService;
        }

        // GET: api/client
        [Route("GetAllClients")]
        [HttpGet]
        public async Task<IActionResult> GetClients()
        {
            try
            {
                var rows = await _clientService.GetClientsAsync();
                var result = new
                {
                    apiData = rows
                };
                return Ok(result);
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        // GET: api/client/{id}
        [Route("GetClientById/{recordId}")]
        [HttpGet]
        public async Task<IActionResult> GetUserById(string recordId)
        {

            try
            {
                var rows = await _clientService.GetClientByIdAsync(recordId);
                var result = new
                {
                    apiData = rows
                };
                return Ok(result);
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        // POST: api/client
        [Route("InsertClient")]
        [HttpPost]
        public async Task<IActionResult> CreateClient([FromBody] Dictionary<string, object> data)
        {
            if (data == null || data.Count == 0)
                return BadRequest("Invalid payload");

            try
            {
                var rows = await _clientService.CreateClientAsync(data);
                var result = new
                {
                    apiData = rows
                };
                return Ok(result);
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
   
        }

        // PUT: api/client
        [Route("UpdateClient")]
        [HttpPut]
        public async Task<IActionResult> UpdateClient([FromBody] Dictionary<string, object> data)
        {
            if (!data.ContainsKey("RecordId"))
                return BadRequest("Client id is required");

            try
            {
                var rows = await _clientService.UpdateClientAsync(data);
                var result = new
                {
                    apiData = rows
                };
                return Ok(result);
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }

        // DELETE: api/client/{recordId}
        [Route("DeleteClient/{recordId}")]
        [HttpDelete]
        public async Task<IActionResult> DeleteClient(string recordId)
        {

            try
            {
                var rows = await _clientService.DeleteClientAsync(recordId);

                var result = new
                {
                    apiData = rows
                };
                return Ok(result);
            }
            catch (Exception ex)
            {
                Console.WriteLine(ex.Message);
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }
    }
}


//{

//    "ClientCode": "DNYA",
//      "Email": "dnyanadaKulkarni@livegentechnologies.com",
//      "Mobile": "8275251186"
//    }
