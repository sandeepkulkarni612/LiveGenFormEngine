using LiveGenFormEngineServer.Connections;
using Microsoft.AspNetCore.Mvc;

namespace LiveGenFormEngineServer.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class PublicStatsController : ControllerBase
    {
        private readonly PgSqlQueryExecutor _pgSqlQueryExecutor;

        public PublicStatsController(PgSqlQueryExecutor pgSqlQueryExecutor)
        {
            _pgSqlQueryExecutor = pgSqlQueryExecutor;
        }

        /// <summary>
        /// Returns aggregate platform stats (no authentication required).
        /// </summary>
        [HttpGet("GetStats")]
        public async Task<IActionResult> GetStats()
        {
            try
            {
                var formCountResult = await _pgSqlQueryExecutor.ScalarAsync(
                    "SELECT COUNT(*)::bigint FROM livegen.form_css WHERE is_active = true");

                var recordCountResult = await _pgSqlQueryExecutor.ScalarAsync(
                    @"SELECT COALESCE(SUM(n_live_tup)::bigint, 0)
                      FROM pg_stat_user_tables
                      WHERE schemaname = 'livegen'");

                long formCount   = Convert.ToInt64(formCountResult  ?? 0);
                long recordCount = Convert.ToInt64(recordCountResult ?? 0);

                return Ok(new { formCount, recordCount });
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }
    }
}
