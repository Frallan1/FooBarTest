using System.Net;
using Grocery.Functions.Common;
using Grocery.Functions.Domain;
using Grocery.Functions.Storage;
using Grocery.Functions.Validation;
using Microsoft.Azure.Functions.Worker;
using Microsoft.Azure.Functions.Worker.Http;

namespace Grocery.Functions.Functions;

public sealed class GroceryListsFunctions(GroceryRepository repo, AppConfig config)
{
    [Function("GetGroceryLists")]
    public async Task<HttpResponseData> GetLists([HttpTrigger(AuthorizationLevel.Anonymous, "get", Route = "grocery/lists")] HttpRequestData req)
    {
        var lists = await repo.GetListsAsync(config.HouseholdId);
        var dto = lists.Select(l => new GroceryListDto(
            l.RowKey.Replace("list:", string.Empty),
            l.Name,
            l.CreatedAtUtc,
            l.UpdatedAtUtc,
            l.ETag.ToString()
        ));
        var res = req.CreateResponse(HttpStatusCode.OK);
        return await res.WriteJsonAsync(dto, HttpStatusCode.OK);
    }

    [Function("CreateGroceryList")]
    public async Task<HttpResponseData> CreateList([HttpTrigger(AuthorizationLevel.Anonymous, "post", Route = "grocery/lists")] HttpRequestData req)
    {
        var body = await req.ReadJsonAsync<CreateListRequest>() ?? new CreateListRequest(null);
        var (isValid, error) = Validators.ValidateListName(body.Name);
        if (!isValid)
        {
            var bad = req.CreateResponse(HttpStatusCode.BadRequest);
            return await bad.WriteJsonAsync(ErrorResponse.Create("validation_error", error!), HttpStatusCode.BadRequest);
        }

        var name = string.IsNullOrWhiteSpace(body.Name) ? "This Week" : body.Name.Trim();
        var list = await repo.CreateListAsync(config.HouseholdId, name);
        var dto = new GroceryListDto(
            list.RowKey.Replace("list:", string.Empty),
            list.Name,
            list.CreatedAtUtc,
            list.UpdatedAtUtc,
            list.ETag.ToString()
        );
        var res = req.CreateResponse(HttpStatusCode.Created);
        res.Headers.Add("ETag", list.ETag.ToString());
        return await res.WriteJsonAsync(dto, HttpStatusCode.Created);
    }
}
