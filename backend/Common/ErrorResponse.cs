namespace Grocery.Functions.Common;

public sealed class ErrorResponse
{
    public ErrorDetails Error { get; init; } = new();

    public static ErrorResponse Create(string code, string message, object? details = null)
    {
        return new ErrorResponse
        {
            Error = new ErrorDetails
            {
                Code = code,
                Message = message,
                Details = details
            }
        };
    }
}

public sealed class ErrorDetails
{
    public string Code { get; init; } = string.Empty;
    public string Message { get; init; } = string.Empty;
    public object? Details { get; init; }
}
