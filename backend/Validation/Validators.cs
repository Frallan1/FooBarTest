using Grocery.Functions.Domain;

namespace Grocery.Functions.Validation;

public static class Validators
{
    public static (bool IsValid, string? Error) ValidateListName(string? name)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            return (true, null);
        }

        var trimmed = name.Trim();
        if (trimmed.Length is < 1 or > 120)
        {
            return (false, "Name must be 1..120 characters.");
        }

        return (true, null);
    }

    public static (bool IsValid, string? Error) ValidateCreateItem(CreateItemRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Name))
        {
            return (false, "Name is required.");
        }

        var trimmed = request.Name.Trim();
        if (trimmed.Length is < 1 or > 120)
        {
            return (false, "Name must be 1..120 characters.");
        }

        if (request.Quantity is < 0)
        {
            return (false, "Quantity must be >= 0.");
        }

        if (request.Unit is { Length: > 20 })
        {
            return (false, "Unit must be <= 20 characters.");
        }

        return (true, null);
    }

    public static (bool IsValid, string? Error) ValidatePatchItem(PatchItemRequest request)
    {
        if (request.Name != null)
        {
            var trimmed = request.Name.Trim();
            if (trimmed.Length is < 1 or > 120)
            {
                return (false, "Name must be 1..120 characters.");
            }
        }

        if (request.Quantity is < 0)
        {
            return (false, "Quantity must be >= 0.");
        }

        if (request.Unit is { Length: > 20 })
        {
            return (false, "Unit must be <= 20 characters.");
        }

        return (true, null);
    }
}
