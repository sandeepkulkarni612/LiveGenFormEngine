using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LiveGenFormEngineServer.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public sealed class LeaveManagementController : ControllerBase
{
    private readonly ILeaveManagementService _service;

    public LeaveManagementController(ILeaveManagementService service)
    {
        _service = service;
    }

    [HttpGet("employees")]
    [EndpointSummary("List employees accessible to the caller")]
    [EndpointDescription("Returns all active tenant employees to Admin/HR callers and only the authenticated employee to others.")]
    [ProducesResponseType(typeof(LeaveDirectoryResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetEmployees(CancellationToken cancellationToken)
    {
        try
        {
            return Ok(new { apiData = await _service.GetDirectoryAsync(cancellationToken) });
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
    }

    [HttpGet("types")]
    [EndpointSummary("List tenant leave types")]
    [EndpointDescription("Returns active leave types to employees and all configured types to Admin/HR.")]
    [ProducesResponseType(typeof(IReadOnlyList<LeaveTypeResponse>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetLeaveTypes(CancellationToken cancellationToken)
    {
        try
        {
            return Ok(new { apiData = await _service.GetLeaveTypesAsync(cancellationToken) });
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
    }

    [HttpGet("types/{leaveTypeId:guid}")]
    [EndpointSummary("Get a tenant leave type")]
    [EndpointDescription("Returns a leave type in the caller's tenant when the caller is allowed to see it.")]
    [ProducesResponseType(typeof(LeaveTypeResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetLeaveType(Guid leaveTypeId, CancellationToken cancellationToken)
    {
        try
        {
            return Ok(new { apiData = await _service.GetLeaveTypeAsync(leaveTypeId, cancellationToken) });
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
        catch (KeyNotFoundException exception)
        {
            return NotFound(new ProblemDetails { Title = "Leave type not found", Detail = exception.Message });
        }
    }

    [HttpPost("types")]
    [EndpointSummary("Create a tenant leave type")]
    [EndpointDescription("Creates a leave type. Only tenant administrators and HR users may call this endpoint.")]
    [ProducesResponseType(typeof(LeaveTypeResponse), StatusCodes.Status201Created)]
    public async Task<IActionResult> CreateLeaveType(
        [FromBody] SaveLeaveTypeRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            var result = await _service.SaveLeaveTypeAsync(null, request, cancellationToken);
            return CreatedAtAction(nameof(GetLeaveType), new { leaveTypeId = result.RecordId }, new { apiData = result });
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new ProblemDetails { Title = "Invalid leave type", Detail = exception.Message });
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
        catch (InvalidOperationException exception)
        {
            return Conflict(new ProblemDetails { Title = "Leave type already exists", Detail = exception.Message });
        }
    }

    [HttpPut("types/{leaveTypeId:guid}")]
    [EndpointSummary("Update a tenant leave type")]
    [EndpointDescription("Updates a leave type name or active state. Only tenant administrators and HR users may call this endpoint.")]
    [ProducesResponseType(typeof(LeaveTypeResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> UpdateLeaveType(
        Guid leaveTypeId,
        [FromBody] SaveLeaveTypeRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            return Ok(new { apiData = await _service.SaveLeaveTypeAsync(leaveTypeId, request, cancellationToken) });
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new ProblemDetails { Title = "Invalid leave type", Detail = exception.Message });
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
        catch (KeyNotFoundException exception)
        {
            return NotFound(new ProblemDetails { Title = "Leave type not found", Detail = exception.Message });
        }
        catch (InvalidOperationException exception)
        {
            return Conflict(new ProblemDetails { Title = "Leave type already exists", Detail = exception.Message });
        }
    }

    [HttpDelete("types/{leaveTypeId:guid}")]
    [EndpointSummary("Delete an unused tenant leave type")]
    [EndpointDescription("Permanently deletes a leave type only when no balances or leave requests reference it. Only Admin/HR may call this endpoint.")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> DeleteLeaveType(Guid leaveTypeId, CancellationToken cancellationToken)
    {
        try
        {
            await _service.DeleteLeaveTypeAsync(leaveTypeId, cancellationToken);
            return NoContent();
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
        catch (KeyNotFoundException exception)
        {
            return NotFound(new ProblemDetails { Title = "Leave type not found", Detail = exception.Message });
        }
        catch (InvalidOperationException exception)
        {
            return Conflict(new ProblemDetails { Title = "Leave type is in use", Detail = exception.Message });
        }
    }

    [HttpGet("balances")]
    [EndpointSummary("List employee leave balances for a year")]
    [EndpointDescription("Returns tenant balances to Admin/HR and only the authenticated employee's balances to other callers.")]
    [ProducesResponseType(typeof(IReadOnlyList<LeaveBalanceResponse>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetBalances([FromQuery] int year, CancellationToken cancellationToken)
    {
        try
        {
            return Ok(new { apiData = await _service.GetBalancesAsync(year, cancellationToken) });
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new ProblemDetails { Title = "Invalid year", Detail = exception.Message });
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
    }

    [HttpPut("balances")]
    [EndpointSummary("Set an employee's manual annual leave balance")]
    [EndpointDescription("Creates or updates the granted days for an employee, leave type, and calendar year. Only Admin/HR may call this endpoint.")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> SetBalance(
        [FromBody] SetLeaveBalanceRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            await _service.SetBalanceAsync(request, cancellationToken);
            return NoContent();
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new ProblemDetails { Title = "Invalid leave balance", Detail = exception.Message });
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
        catch (KeyNotFoundException exception)
        {
            return NotFound(new ProblemDetails { Title = "Employee or leave type not found", Detail = exception.Message });
        }
    }

    [HttpGet("requests")]
    [EndpointSummary("List leave requests")]
    [EndpointDescription("Returns tenant requests to Admin/HR and only the authenticated employee's requests to other callers. Optional filters include status and overlapping dates.")]
    [ProducesResponseType(typeof(IReadOnlyList<LeaveRequestResponse>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetRequests(
        [FromQuery] string? status,
        [FromQuery] DateOnly? fromDate,
        [FromQuery] DateOnly? toDate,
        CancellationToken cancellationToken)
    {
        try
        {
            return Ok(new { apiData = await _service.GetRequestsAsync(status, fromDate, toDate, cancellationToken) });
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new ProblemDetails { Title = "Invalid request filter", Detail = exception.Message });
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
    }

    [HttpGet("requests/{requestId:guid}")]
    [EndpointSummary("Get a leave request")]
    [EndpointDescription("Returns a leave request only when it belongs to the caller's tenant and is accessible to the caller.")]
    [ProducesResponseType(typeof(LeaveRequestResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetRequest(Guid requestId, CancellationToken cancellationToken)
    {
        try
        {
            return Ok(new { apiData = await _service.GetRequestAsync(requestId, cancellationToken) });
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
        catch (KeyNotFoundException exception)
        {
            return NotFound(new ProblemDetails { Title = "Leave request not found", Detail = exception.Message });
        }
    }

    [HttpPost("requests")]
    [EndpointSummary("Submit a leave request")]
    [EndpointDescription("Creates a full-day request for the authenticated employee. Calendar days include weekends and holidays.")]
    [ProducesResponseType(typeof(LeaveRequestResponse), StatusCodes.Status201Created)]
    public async Task<IActionResult> CreateRequest(
        [FromBody] CreateLeaveRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            var result = await _service.CreateRequestAsync(request, cancellationToken);
            return CreatedAtAction(nameof(GetRequest), new { requestId = result.RecordId }, new { apiData = result });
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new ProblemDetails { Title = "Invalid leave request", Detail = exception.Message });
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
        catch (KeyNotFoundException exception)
        {
            return NotFound(new ProblemDetails { Title = "Leave type not found", Detail = exception.Message });
        }
    }

    [HttpPost("requests/{requestId:guid}/review")]
    [EndpointSummary("Approve or reject a pending leave request")]
    [EndpointDescription("Admin/HR may review pending requests. Approval requires sufficient configured balance; rejection requires a comment.")]
    [ProducesResponseType(typeof(LeaveRequestResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> ReviewRequest(
        Guid requestId,
        [FromBody] ReviewLeaveRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            return Ok(new { apiData = await _service.ReviewRequestAsync(requestId, request, cancellationToken) });
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new ProblemDetails { Title = "Invalid leave review", Detail = exception.Message });
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
        catch (KeyNotFoundException exception)
        {
            return NotFound(new ProblemDetails { Title = "Pending leave request not found", Detail = exception.Message });
        }
        catch (InvalidOperationException exception)
        {
            return Conflict(new ProblemDetails { Title = "Leave request cannot be approved", Detail = exception.Message });
        }
    }

    [HttpPost("requests/{requestId:guid}/cancel")]
    [EndpointSummary("Cancel a pending leave request")]
    [EndpointDescription("The employee who submitted the request or Admin/HR may cancel it while it is pending.")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> CancelRequest(Guid requestId, CancellationToken cancellationToken)
    {
        try
        {
            await _service.CancelRequestAsync(requestId, cancellationToken);
            return NoContent();
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
        catch (KeyNotFoundException exception)
        {
            return NotFound(new ProblemDetails { Title = "Pending leave request not found", Detail = exception.Message });
        }
    }

    [HttpGet("report")]
    [EndpointSummary("Summarize leave requests in a date range")]
    [EndpointDescription("Groups overlapping requests by employee, leave type, and status, counting only days within the requested date range. Admin/HR only.")]
    [ProducesResponseType(typeof(IReadOnlyList<LeaveReportRowResponse>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetReport(
        [FromQuery] DateOnly fromDate,
        [FromQuery] DateOnly toDate,
        CancellationToken cancellationToken)
    {
        try
        {
            return Ok(new { apiData = await _service.GetReportAsync(fromDate, toDate, cancellationToken) });
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new ProblemDetails { Title = "Invalid report range", Detail = exception.Message });
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
    }
}
