using Azure.Data.Tables;
using Microsoft.Extensions.Hosting;

namespace Grocery.Functions.Storage;

public sealed class TableInitializer(TableServiceClient serviceClient) : IHostedService
{
    public async Task StartAsync(CancellationToken cancellationToken)
    {
        await serviceClient.CreateTableIfNotExistsAsync(TableNames.GroceryLists, cancellationToken);
        await serviceClient.CreateTableIfNotExistsAsync(TableNames.GroceryItems, cancellationToken);
        await serviceClient.CreateTableIfNotExistsAsync(TableNames.GroceryItemIndex, cancellationToken);
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;
}
