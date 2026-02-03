using System.Net;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Azure.Functions.Worker.Http;

namespace Grocery.Functions.Common;

public static class JsonOptions
{
    public static readonly JsonSerializerOptions Default = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
    };
}

public static class HttpExtensions
{
    public static async Task<HttpResponseData> WriteJsonAsync<T>(this HttpResponseData response, T body, HttpStatusCode statusCode)
    {
        response.StatusCode = statusCode;
        response.Headers.Add("Content-Type", "application/json; charset=utf-8");
        await response.WriteStringAsync(JsonSerializer.Serialize(body, JsonOptions.Default));
        return response;
    }

    public static async Task<T?> ReadJsonAsync<T>(this HttpRequestData request)
    {
        using var reader = new StreamReader(request.Body);
        var text = await reader.ReadToEndAsync();
        if (string.IsNullOrWhiteSpace(text))
        {
            return default;
        }
        return JsonSerializer.Deserialize<T>(text, JsonOptions.Default);
    }
}
