# Project notes

## Current implementation

- The supplied RentalHub dashboard and agreements design replaces the earlier mock dashboard.
- Dashboard/property/agreement/tenant pages use Supabase queries and mutations rather than mock localStorage data.
- Supabase Auth gates the owner and tenant pages.
- Apply every SQL migration in timestamp order. The linked tenant profile policy is in migration `202612100002_linked_tenant_profile_read.sql`.

## Remaining work

- Securely invite/link tenant accounts to properties.
- Add property editing and archiving.
- Add rent due records and payment tracking.
- Add document storage and access policies.

