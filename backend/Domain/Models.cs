namespace Grocery.Functions.Domain;

public enum GroceryCategory
{
    Produce,
    Dairy,
    Pantry,
    MeatFish,
    Frozen,
    Snacks,
    Household,
    Other
}

public static class GroceryCategoryHelper
{
    public static readonly string[] Allowed =
    [
        nameof(GroceryCategory.Produce),
        nameof(GroceryCategory.Dairy),
        nameof(GroceryCategory.Pantry),
        nameof(GroceryCategory.MeatFish),
        nameof(GroceryCategory.Frozen),
        nameof(GroceryCategory.Snacks),
        nameof(GroceryCategory.Household),
        nameof(GroceryCategory.Other)
    ];

    public static string NormalizeOrDefault(string? input)
    {
        if (string.IsNullOrWhiteSpace(input))
        {
            return nameof(GroceryCategory.Other);
        }

        foreach (var value in Allowed)
        {
            if (string.Equals(value, input, StringComparison.OrdinalIgnoreCase))
            {
                return value;
            }
        }

        return nameof(GroceryCategory.Other);
    }
}

public sealed record GroceryListDto(
    string Id,
    string Name,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    string? ETag
);

public sealed record GroceryItemDto(
    string Id,
    string ListId,
    string Name,
    double? Quantity,
    string? Unit,
    string Category,
    bool Checked,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    string? ETag
);

public sealed record CreateListRequest(string? Name);

public sealed record CreateItemRequest(
    string Name,
    double? Quantity,
    string? Unit,
    string? Category
);

public sealed record PatchItemRequest(
    string? Name,
    double? Quantity,
    string? Unit,
    string? Category,
    bool? Checked
);
