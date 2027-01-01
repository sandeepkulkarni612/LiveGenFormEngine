using LiveGenFormEngineServer.Repository;
using NUnit.Framework;

namespace LiveGenFormEngineServer.Tests;

public sealed class RepeaterFileReferenceTests
{
    private static readonly Guid RowId = Guid.Parse("11111111-1111-1111-1111-111111111111");

    [TestCase("""{"rows":[{"photo":"11111111-1111-1111-1111-111111111111"}]}""")]
    [TestCase("""{"section":{"rows":[{"inner":{"PHOTO":"11111111-1111-1111-1111-111111111111"}}]}}""")]
    public void FindsRowFileReference(string data)
    {
        Assert.That(FormOperationsRepository.IsRepeaterFileReference(data, "photo", RowId), Is.True);
    }

    [TestCase(null)]
    [TestCase("""{"photo":"11111111-1111-1111-1111-111111111111"}""")]
    [TestCase("""{"rows":[{"photo":""},{"photo":"22222222-2222-2222-2222-222222222222"}]}""")]
    [TestCase("""{"rows":[{"other":"11111111-1111-1111-1111-111111111111"}]}""")]
    public void DoesNotTreatOtherValuesAsRowFileReferences(string? data)
    {
        Assert.That(FormOperationsRepository.IsRepeaterFileReference(data, "photo", RowId), Is.False);
    }
}
