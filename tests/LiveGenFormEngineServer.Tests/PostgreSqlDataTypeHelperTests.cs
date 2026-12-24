using LiveGenFormEngineServer.Connections;
using LiveGenFormEngineServer.UtilityHelper;
using Microsoft.Extensions.Configuration;
using NpgsqlTypes;
using NUnit.Framework;

namespace LiveGenFormEngineServer.Tests;

public sealed class PostgreSqlDataTypeHelperTests
{
    private static PostgreSqlDataTypeHelper CreateHelper()
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ConnectionStrings:DefaultConnection"] = "Host=localhost;Database=test"
        }).Build();
        return new PostgreSqlDataTypeHelper(new SqlConnectionService(config));
    }

    [TestCase(null)]
    [TestCase("")]
    [TestCase("  ")]
    public void EmptyBooleanIsTypedNull(string? value)
    {
        var result = CreateHelper().GetPgValueDataType(value, "BOOLEAN");

        Assert.That(result.DbType, Is.EqualTo(NpgsqlDbType.Boolean));
        Assert.That(result.Value, Is.EqualTo(DBNull.Value));
    }

    [TestCase("true", true)]
    [TestCase("false", false)]
    [TestCase("yes", true)]
    [TestCase("no", false)]
    public void BooleanValuesAreTyped(string value, bool expected)
    {
        var result = CreateHelper().GetPgValueDataType(value, "bool");

        Assert.That(result.DbType, Is.EqualTo(NpgsqlDbType.Boolean));
        Assert.That(result.Value, Is.EqualTo(expected));
    }

    [Test]
    public void InvalidBooleanIsRejected()
    {
        Assert.Throws<ArgumentException>(() => CreateHelper().GetPgValueDataType("invalid", "boolean"));
    }
}
