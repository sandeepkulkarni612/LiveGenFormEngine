using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace LiveGenFormEngineServer.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public sealed class EmployeeDocumentsController : ControllerBase
{
    private readonly IEmployeeDocumentService _service;

    public EmployeeDocumentsController(IEmployeeDocumentService service)
    {
        _service = service;
    }

    [HttpGet("employees")]
    [EndpointSummary("List accessible employees")]
    [EndpointDescription("Returns the caller's permitted employee directory and document-management access.")]
    [ProducesResponseType(typeof(EmployeeDocumentDirectoryResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetEmployees(CancellationToken cancellationToken)
    {
        try
        {
            var result = await _service.GetDirectoryAsync(cancellationToken);
            return Ok(new { apiData = result });
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
    }

    [HttpGet("categories")]
    [EndpointSummary("List document categories")]
    [EndpointDescription("Returns the categories available in the caller's tenant.")]
    [ProducesResponseType(typeof(IReadOnlyList<EmployeeDocumentCategoryResponse>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetCategories(CancellationToken cancellationToken)
    {
        try
        {
            var result = await _service.GetCategoriesAsync(cancellationToken);
            return Ok(new { apiData = result });
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
    }

    [HttpPost("categories")]
    [EndpointSummary("Create a document category")]
    [EndpointDescription("Creates a tenant category. Only administrators and HR users may create categories.")]
    [ProducesResponseType(typeof(EmployeeDocumentCategoryResponse), StatusCodes.Status201Created)]
    public async Task<IActionResult> CreateCategory(
        [FromBody] CreateEmployeeDocumentCategoryRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            var result = await _service.CreateCategoryAsync(request, cancellationToken);
            return CreatedAtAction(nameof(GetCategories), new { }, new { apiData = result });
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new ProblemDetails { Title = "Invalid category", Detail = exception.Message });
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
        catch (InvalidOperationException exception)
        {
            return Conflict(new ProblemDetails { Title = "Category already exists", Detail = exception.Message });
        }
    }

    [HttpPatch("categories/{categoryId:guid}")]
    [EndpointSummary("Rename a document category")]
    [EndpointDescription("Renames a tenant document category. Only administrators and HR users may rename categories.")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> RenameCategory(
        Guid categoryId,
        [FromBody] RenameEmployeeDocumentCategoryRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            await _service.RenameCategoryAsync(categoryId, request, cancellationToken);
            return NoContent();
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new ProblemDetails { Title = "Invalid category", Detail = exception.Message });
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
        catch (KeyNotFoundException exception)
        {
            return NotFound(new ProblemDetails { Title = "Category not found", Detail = exception.Message });
        }
        catch (InvalidOperationException exception)
        {
            return Conflict(new ProblemDetails { Title = "Category already exists", Detail = exception.Message });
        }
    }

    [HttpDelete("categories/{categoryId:guid}")]
    [EndpointSummary("Delete a document category")]
    [EndpointDescription("Deletes a category only when no employee documents reference it.")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> DeleteCategory(Guid categoryId, CancellationToken cancellationToken)
    {
        try
        {
            await _service.DeleteCategoryAsync(categoryId, cancellationToken);
            return NoContent();
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
        catch (KeyNotFoundException exception)
        {
            return NotFound(new ProblemDetails { Title = "Category not found", Detail = exception.Message });
        }
        catch (InvalidOperationException exception)
        {
            return Conflict(new ProblemDetails { Title = "Category is in use", Detail = exception.Message });
        }
    }

    [HttpGet("documents")]
    [EndpointSummary("List employee documents")]
    [EndpointDescription("Lists current documents or all versions for an employee the caller may access.")]
    [ProducesResponseType(typeof(IReadOnlyList<EmployeeDocumentResponse>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetDocuments(
        [FromQuery] string? employeeEmail,
        [FromQuery] bool includeVersions,
        CancellationToken cancellationToken)
    {
        try
        {
            var result = await _service.GetDocumentsAsync(employeeEmail, includeVersions, cancellationToken);
            return Ok(new { apiData = result });
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
    }

    [HttpPost("documents/upload")]
    [EndpointSummary("Upload an employee document")]
    [EndpointDescription("Uploads a document or creates a new version of an existing document.")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(26 * 1024 * 1024)]
    [ProducesResponseType(typeof(EmployeeDocumentResponse), StatusCodes.Status201Created)]
    public async Task<IActionResult> Upload(
        [FromForm] string employeeEmail,
        [FromForm] Guid categoryId,
        [FromForm] string title,
        [FromForm] string expirationType,
        [FromForm] DateTimeOffset? effectiveAt,
        [FromForm] DateTimeOffset? expiresAt,
        [FromForm] Guid? documentGroupId,
        [FromForm] IFormFile file,
        CancellationToken cancellationToken)
    {
        try
        {
            var result = await _service.UploadAsync(
                employeeEmail, categoryId, title, expirationType, effectiveAt, expiresAt,
                documentGroupId, file, cancellationToken);
            return CreatedAtAction(nameof(Download), new { documentId = result.RecordId }, new { apiData = result });
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new ProblemDetails { Title = "Invalid document", Detail = exception.Message });
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
        catch (KeyNotFoundException exception)
        {
            return NotFound(new ProblemDetails { Title = "Document reference not found", Detail = exception.Message });
        }
    }

    [HttpPatch("documents/{documentId:guid}/metadata")]
    [EndpointSummary("Update employee document metadata")]
    [EndpointDescription("Updates a current document's title and expiration metadata without replacing its file.")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> UpdateMetadata(
        Guid documentId,
        [FromBody] UpdateEmployeeDocumentMetadataRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            await _service.UpdateMetadataAsync(documentId, request, cancellationToken);
            return NoContent();
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new ProblemDetails { Title = "Invalid document metadata", Detail = exception.Message });
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
        catch (KeyNotFoundException exception)
        {
            return NotFound(new ProblemDetails { Title = "Document not found", Detail = exception.Message });
        }
    }

    [HttpGet("documents/{documentId:guid}/download")]
    [EndpointSummary("Download an employee document")]
    [EndpointDescription("Downloads a document after verifying tenant and employee access.")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> Download(Guid documentId, CancellationToken cancellationToken)
    {
        try
        {
            var download = await _service.DownloadAsync(documentId, cancellationToken);
            return File(download.Content, download.ContentType, download.FileName);
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
        catch (KeyNotFoundException exception)
        {
            return NotFound(new ProblemDetails { Title = "Document not found", Detail = exception.Message });
        }
        catch (FileNotFoundException exception)
        {
            return NotFound(new ProblemDetails { Title = "Stored file not found", Detail = exception.Message });
        }
    }

    [HttpPost("documents/{documentId:guid}/review")]
    [EndpointSummary("Review an employee document")]
    [EndpointDescription("Approves or rejects the current document. Rejections require a reason.")]
    [ProducesResponseType(typeof(EmployeeDocumentResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> Review(
        Guid documentId,
        [FromBody] ReviewEmployeeDocumentRequest request,
        CancellationToken cancellationToken)
    {
        try
        {
            var result = await _service.ReviewAsync(documentId, request, cancellationToken);
            return Ok(new { apiData = result });
        }
        catch (ArgumentException exception)
        {
            return BadRequest(new ProblemDetails { Title = "Invalid review", Detail = exception.Message });
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
        catch (KeyNotFoundException exception)
        {
            return NotFound(new ProblemDetails { Title = "Document not found", Detail = exception.Message });
        }
    }

    [HttpDelete("documents/{documentId:guid}")]
    [EndpointSummary("Delete an employee document")]
    [EndpointDescription("Soft-deletes the current document after verifying employee access.")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Delete(Guid documentId, CancellationToken cancellationToken)
    {
        try
        {
            await _service.DeleteAsync(documentId, cancellationToken);
            return NoContent();
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
        catch (KeyNotFoundException exception)
        {
            return NotFound(new ProblemDetails { Title = "Document not found", Detail = exception.Message });
        }
    }
}
