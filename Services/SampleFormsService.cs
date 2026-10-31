using System.Text.Json;
using System.Text.RegularExpressions;
using LiveGenFormEngineServer.Models;
using LiveGenFormEngineServer.Repositories;

namespace LiveGenFormEngineServer.Services;

public interface ISampleFormsService
{
    Task<IReadOnlyList<SampleFormResponse>> GetAllAsync(CancellationToken cancellationToken);
    Task<SampleFormResponse?> GetByCodeAsync(string formCode, CancellationToken cancellationToken);
    Task<SampleFormResponse> CreateAsync(
        CreateSampleFormRequest request,
        CancellationToken cancellationToken);
}

public sealed class SampleFormsService(ISampleFormsRepository repository) : ISampleFormsService
{
    public async Task<IReadOnlyList<SampleFormResponse>> GetAllAsync(CancellationToken cancellationToken)
    {
        var records = await repository.GetAllAsync(cancellationToken);
        return records.Select(MapResponse).ToArray();
    }

    public async Task<SampleFormResponse?> GetByCodeAsync(
        string formCode,
        CancellationToken cancellationToken)
    {
        var record = await repository.GetByCodeAsync(formCode, cancellationToken);
        return record is null ? null : MapResponse(record);
    }

    public async Task<SampleFormResponse> CreateAsync(
        CreateSampleFormRequest request,
        CancellationToken cancellationToken)
    {
        var slug = Regex.Replace(request.Name.ToLowerInvariant(), @"[^a-z0-9]+", "-").Trim('-');
        if (slug.Length > 70)
            slug = slug[..70].TrimEnd('-');
        if (slug.Length == 0)
            slug = "sample-form";

        var suffix = Guid.NewGuid().ToString("N")[..12];
        var formCode = $"{slug}-{suffix}";
        var record = await repository.CreateAsync(
            formCode,
            request.Name.Trim(),
            request.Description.Trim(),
            request.Icon.Trim(),
            request.Schema.GetRawText(),
            cancellationToken);

        return MapResponse(record);
    }

    private static SampleFormResponse MapResponse(SampleFormRecord record)
    {
        using var document = JsonDocument.Parse(record.SchemaJson);
        return new SampleFormResponse(
            record.FormCode,
            record.Name,
            record.Description,
            record.Icon,
            document.RootElement.Clone(),
            record.SortOrder);
    }
}
