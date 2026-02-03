# FooBarTest

MVP Grocery List couple app with Azure Functions backend, Azure Tables storage, and a Next.js PWA frontend.

## Prereqs
- Node.js 18+
- .NET 8 SDK
- Azure Functions Core Tools
- Azurite

## Local dev
### 1) Start Azurite
`
azurite --silent --location ./azurite --debug ./azurite/debug.log
`

### 2) Backend (Azure Functions)
From ackend:
`
func start
`

Config is in ackend/local.settings.json with:
- StorageConnection=UseDevelopmentStorage=true
- HouseholdId=default

### 3) Frontend (Next.js)
From rontend:
`
="http://localhost:7071/api"
npm install
npm run dev
`
Open http://localhost:3000/grocery

## PWA testing
PWA features are only fully tested in production build:
`
cd frontend
npm run build
npm run start
`
Open Chrome -> DevTools -> Application -> Service Workers. Toggle Offline to validate cached app shell and data.

## MSW (dev mocks)
When running 
pm run dev, MSW mocks the API in the browser using rontend/public/mockServiceWorker.js.
If you want to hit the real backend, keep NEXT_PUBLIC_API_BASE_URL set and temporarily remove MockWorker in rontend/app/layout.tsx.

## Notes: Azure Tables (prod)
For production, prefer Managed Identity:
- Set TableServiceUri to the storage account table endpoint.
- Remove StorageConnection to force DefaultAzureCredential.

## Offline behavior
- Reads are local-first from IndexedDB.
- Writes are queued to an outbox and synced when back online.
- Force sync is available in the UI.
