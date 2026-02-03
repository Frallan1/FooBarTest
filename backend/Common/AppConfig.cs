using Microsoft.Extensions.Configuration;

namespace Grocery.Functions.Common;

public sealed class AppConfig
{
    public string StorageConnection { get; init; } = string.Empty;
    public string TableServiceUri { get; init; } = string.Empty;
    public string HouseholdId { get; init; } = "default";

    public static AppConfig FromConfiguration(IConfiguration config)
    {
        return new AppConfig
        {
            StorageConnection = config["StorageConnection"] ?? string.Empty,
            TableServiceUri = config["TableServiceUri"] ?? string.Empty,
            HouseholdId = string.IsNullOrWhiteSpace(config["HouseholdId"]) ? "default" : config["HouseholdId"]!
        };
    }
}
