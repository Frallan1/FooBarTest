using Azure.Data.Tables;
using Azure.Identity;
using Grocery.Functions.Common;
using Grocery.Functions.Storage;
using Microsoft.Azure.Functions.Worker;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

var host = new HostBuilder()
    .ConfigureFunctionsWorkerDefaults()
    .ConfigureServices((ctx, services) =>
    {
        services.AddSingleton<AppConfig>(sp => AppConfig.FromConfiguration(ctx.Configuration));
        services.AddSingleton<TableServiceClient>(sp =>
        {
            var config = sp.GetRequiredService<AppConfig>();
            if (!string.IsNullOrWhiteSpace(config.StorageConnection))
            {
                return new TableServiceClient(config.StorageConnection);
            }

            if (string.IsNullOrWhiteSpace(config.TableServiceUri))
            {
                throw new InvalidOperationException("StorageConnection or TableServiceUri must be configured.");
            }

            return new TableServiceClient(new Uri(config.TableServiceUri), new DefaultAzureCredential());
        });
        services.AddSingleton<GroceryRepository>();
        services.AddHostedService<TableInitializer>();
    })
    .Build();

host.Run();
