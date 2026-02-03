using System.Net;
using Grocery.Functions.Common;
using Grocery.Functions.Domain;
using Grocery.Functions.Storage;
using Grocery.Functions.Validation;
using Microsoft.Azure.Functions.Worker;
using Microsoft.Azure.Functions.Worker.Http;

namespace Grocery.Functions.Functions;

public sealed class GroceryItemsFunctions(GroceryRepository repo)
{
    [Function("GetGroceryItems")]
    public async Task<HttpResponseData> GetItems([HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "grocery/lists/{listId}/items")] HttpRequestData req, string listId)
    {
        var items = await repo.GetItemsAsync(listId);
        var dto = items.Select(ToDto);
        var res = req.CreateResponse(HttpStatusCode.OK);
        return await res.WriteJsonAsync(dto, HttpStatusCode.OK);
    }

    [Function("CreateGroceryItem")]
    public async Task<HttpResponseData> CreateItem([HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "grocery/lists/{listId}/items")] HttpRequestData req, string listId)
    {
        var body = await req.ReadJsonAsync<CreateItemRequest>();
        if (body == null)
        {
            var bad = req.CreateResponse(HttpStatusCode.BadRequest);
            return await bad.WriteJsonAsync(ErrorResponse.Create("validation_error", "Body is required."), HttpStatusCode.BadRequest);
        }

        var (isValid, error) = Validators.ValidateCreateItem(body);
        if (!isValid)
        {
            var bad = req.CreateResponse(HttpStatusCode.BadRequest);
            return await bad.WriteJsonAsync(ErrorResponse.Create("validation_error", error!), HttpStatusCode.BadRequest);
        }

        var normalizedCategory = GroceryCategoryHelper.NormalizeOrDefault(body.Category);
        var item = await repo.CreateItemAsync(listId, body.Name.Trim(), body.Quantity, body.Unit, normalizedCategory);
        var dto = ToDto(item);
        var res = req.CreateResponse(HttpStatusCode.Created);
        res.Headers.Add("ETag", item.ETag.ToString());
        return await res.WriteJsonAsync(dto, HttpStatusCode.Created);
    }

    [Function("PatchGroceryItem")]
    public async Task<HttpResponseData> PatchItem([HttpTrigger(AuthorizationLevel.Anonymous, "patch", Route = "grocery/items/{itemId}")] HttpRequestData req, string itemId)
    {
        var body = await req.ReadJsonAsync<PatchItemRequest>();
        if (body == null)
        {
            var bad = req.CreateResponse(HttpStatusCode.BadRequest);
            return await bad.WriteJsonAsync(ErrorResponse.Create("validation_error", "Body is required."), HttpStatusCode.BadRequest);
        }

        var (isValid, error) = Validators.ValidatePatchItem(body);
        if (!isValid)
        {
            var bad = req.CreateResponse(HttpStatusCode.BadRequest);
            return await bad.WriteJsonAsync(ErrorResponse.Create("validation_error", error!), HttpStatusCode.BadRequest);
        }

        var normalizedCategory = body.Category == null ? null : GroceryCategoryHelper.NormalizeOrDefault(body.Category);
        var normalized = body with { Category = normalizedCategory };
        var etag = GetIfMatch(req);
        try
        {
            var item = await repo.PatchItemAsync(itemId, normalized, etag);
            if (item == null)
            {
                var notFound = req.CreateResponse(HttpStatusCode.NotFound);
                return await notFound.WriteJsonAsync(ErrorResponse.Create("not_found", "Item not found."), HttpStatusCode.NotFound);
            }

            var dto = ToDto(item);
            var res = req.CreateResponse(HttpStatusCode.OK);
            res.Headers.Add("ETag", item.ETag.ToString());
            return await res.WriteJsonAsync(dto, HttpStatusCode.OK);
        }
        catch (Azure.RequestFailedException ex) when (ex.Status == 412)
        {
            var pre = req.CreateResponse(HttpStatusCode.PreconditionFailed);
            return await pre.WriteJsonAsync(ErrorResponse.Create("etag_mismatch", "ETag mismatch."), HttpStatusCode.PreconditionFailed);
        }
    }

    [Function("DeleteGroceryItem")]
    public async Task<HttpResponseData> DeleteItem([HttpTrigger(AuthorizationLevel.Anonymous, "delete", Route = "grocery/items/{itemId}")] HttpRequestData req, string itemId)
    {
        try
        {
            var deleted = await repo.DeleteItemAsync(itemId, GetIfMatch(req));
            if (!deleted)
            {
                var notFound = req.CreateResponse(HttpStatusCode.NotFound);
                return await notFound.WriteJsonAsync(ErrorResponse.Create("not_found", "Item not found."), HttpStatusCode.NotFound);
            }

            var res = req.CreateResponse(HttpStatusCode.NoContent);
            return res;
        }
        catch (Azure.RequestFailedException ex) when (ex.Status == 412)
        {
            var pre = req.CreateResponse(HttpStatusCode.PreconditionFailed);
            return await pre.WriteJsonAsync(ErrorResponse.Create("etag_mismatch", "ETag mismatch."), HttpStatusCode.PreconditionFailed);
        }
    }

    [Function("ClearChecked")]
    public async Task<HttpResponseData> ClearChecked([HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "grocery/lists/{listId}/clear-checked")] HttpRequestData req, string listId)
    {
        var count = await repo.ClearCheckedAsync(listId);
        var res = req.CreateResponse(HttpStatusCode.OK);
        return await res.WriteJsonAsync(new { cleared = count }, HttpStatusCode.OK);
    }

    [Function("UncheckAll")]
    public async Task<HttpResponseData> UncheckAll([HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "grocery/lists/{listId}/uncheck-all")] HttpRequestData req, string listId)
    {
        var count = await repo.UncheckAllAsync(listId);
        var res = req.CreateResponse(HttpStatusCode.OK);
        return await res.WriteJsonAsync(new { updated = count }, HttpStatusCode.OK);
    }

    private static GroceryItemDto ToDto(GroceryItemEntity item)
    {
        return new GroceryItemDto(
            item.RowKey.Replace("item:", string.Empty),
            item.ListId,
            item.Name,
            item.Quantity,
            item.Unit,
            item.Category,
            item.Checked,
            item.CreatedAtUtc,
            item.UpdatedAtUtc,
            item.ETag.ToString()
        );
    }

    private static Azure.ETag GetIfMatch(HttpRequestData req)
    {
        if (req.Headers.TryGetValues("If-Match", out var values))
        {
            var etagValue = values.FirstOrDefault();
            if (!string.IsNullOrWhiteSpace(etagValue))
            {
                return new Azure.ETag(etagValue);
            }
        }

        return Azure.ETag.All;
    }
}
