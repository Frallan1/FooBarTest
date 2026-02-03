using Azure;
using Azure.Data.Tables;
using Grocery.Functions.Domain;

namespace Grocery.Functions.Storage;

public sealed class GroceryRepository(TableServiceClient serviceClient)
{
    private TableClient Lists => serviceClient.GetTableClient(TableNames.GroceryLists);
    private TableClient Items => serviceClient.GetTableClient(TableNames.GroceryItems);
    private TableClient Index => serviceClient.GetTableClient(TableNames.GroceryItemIndex);

    public static string ListPartition(string householdId) => $"household:{householdId}";
    public static string ListRow(string listId) => $"list:{listId}";
    public static string ItemPartition(string listId) => $"list:{listId}";
    public static string ItemRow(string itemId) => $"item:{itemId}";
    public static string IndexPartition(string itemId) => $"item:{itemId}";

    public async Task<IReadOnlyList<GroceryListEntity>> GetListsAsync(string householdId)
    {
        var pk = ListPartition(householdId);
        var results = new List<GroceryListEntity>();
        await foreach (var entity in Lists.QueryAsync<GroceryListEntity>(e => e.PartitionKey == pk))
        {
            results.Add(entity);
        }
        return results.OrderByDescending(x => x.UpdatedAtUtc).ToList();
    }

    public async Task<GroceryListEntity> CreateListAsync(string householdId, string name)
    {
        var now = DateTimeOffset.UtcNow;
        var listId = Guid.NewGuid().ToString("N");
        var entity = new GroceryListEntity
        {
            PartitionKey = ListPartition(householdId),
            RowKey = ListRow(listId),
            Name = name,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };
        await Lists.AddEntityAsync(entity);
        return entity;
    }

    public async Task<IReadOnlyList<GroceryItemEntity>> GetItemsAsync(string listId)
    {
        var pk = ItemPartition(listId);
        var results = new List<GroceryItemEntity>();
        await foreach (var entity in Items.QueryAsync<GroceryItemEntity>(e => e.PartitionKey == pk))
        {
            results.Add(entity);
        }
        return results.OrderBy(x => x.Checked).ThenBy(x => x.Category).ThenBy(x => x.Name).ToList();
    }

    public async Task<GroceryItemEntity> CreateItemAsync(string listId, string name, double? quantity, string? unit, string category)
    {
        var now = DateTimeOffset.UtcNow;
        var itemId = Guid.NewGuid().ToString("N");
        var entity = new GroceryItemEntity
        {
            PartitionKey = ItemPartition(listId),
            RowKey = ItemRow(itemId),
            ListId = listId,
            Name = name,
            Quantity = quantity,
            Unit = unit,
            Category = category,
            Checked = false,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };
        await Items.AddEntityAsync(entity);

        var index = new GroceryItemIndexEntity
        {
            PartitionKey = IndexPartition(itemId),
            RowKey = "item",
            ListId = listId
        };
        await Index.UpsertEntityAsync(index);
        return entity;
    }

    public async Task<(GroceryItemEntity? Item, string? ListId)> GetItemByIdAsync(string itemId)
    {
        var indexPk = IndexPartition(itemId);
        try
        {
            var index = await Index.GetEntityAsync<GroceryItemIndexEntity>(indexPk, "item");
            var listId = index.Value.ListId;
            var item = await Items.GetEntityAsync<GroceryItemEntity>(ItemPartition(listId), ItemRow(itemId));
            return (item.Value, listId);
        }
        catch (RequestFailedException ex) when (ex.Status == 404)
        {
            return (null, null);
        }
    }

    public async Task<GroceryItemEntity?> PatchItemAsync(string itemId, PatchItemRequest request, ETag etag)
    {
        var (item, listId) = await GetItemByIdAsync(itemId);
        if (item == null || listId == null)
        {
            return null;
        }

        if (request.Name != null)
        {
            item.Name = request.Name.Trim();
        }
        if (request.Quantity != null)
        {
            item.Quantity = request.Quantity;
        }
        if (request.Unit != null)
        {
            item.Unit = request.Unit;
        }
        if (request.Category != null)
        {
            item.Category = request.Category;
        }
        if (request.Checked != null)
        {
            item.Checked = request.Checked.Value;
        }

        item.UpdatedAtUtc = DateTimeOffset.UtcNow;
        await Items.UpdateEntityAsync(item, etag, TableUpdateMode.Replace);
        return item;
    }

    public async Task<bool> DeleteItemAsync(string itemId, ETag etag)
    {
        var (item, listId) = await GetItemByIdAsync(itemId);
        if (item == null || listId == null)
        {
            return false;
        }

        await Items.DeleteEntityAsync(item.PartitionKey, item.RowKey, etag);
        await Index.DeleteEntityAsync(IndexPartition(itemId), "item", ETag.All);
        return true;
    }

    public async Task<int> ClearCheckedAsync(string listId)
    {
        var items = await GetItemsAsync(listId);
        var checkedItems = items.Where(i => i.Checked).ToList();
        foreach (var item in checkedItems)
        {
            await Items.DeleteEntityAsync(item.PartitionKey, item.RowKey, ETag.All);
            var itemId = item.RowKey.StartsWith("item:", StringComparison.OrdinalIgnoreCase)
                ? item.RowKey["item:".Length..]
                : item.RowKey;
            await Index.DeleteEntityAsync(IndexPartition(itemId), "item", ETag.All);
        }
        return checkedItems.Count;
    }

    public async Task<int> UncheckAllAsync(string listId)
    {
        var items = await GetItemsAsync(listId);
        var count = 0;
        foreach (var item in items.Where(i => i.Checked))
        {
            item.Checked = false;
            item.UpdatedAtUtc = DateTimeOffset.UtcNow;
            await Items.UpdateEntityAsync(item, ETag.All, TableUpdateMode.Replace);
            count++;
        }
        return count;
    }
}
