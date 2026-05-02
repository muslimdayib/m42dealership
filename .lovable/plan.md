## Current state (already built)

Most of what you described actually exists in the project today. Quick audit:

| Module | Status | Route | Sidebar |
|---|---|---|---|
| Dashboard (totals, available/sold, revenue, profit, recent sales) | Built | `/dashboard` | Yes |
| Inventory list + Add car + image upload + all fields (make/model/year/prices/mileage/condition/title/status) | Built | `/inventory`, `/inventory/:id` | Yes |
| Customers (add + list, name/phone/email/address/notes) | Built | `/customers` | Yes |
| Sales (record sale, link car + customer, payment method) | Built | `/sales` | Yes |
| Expenses (per‑car, with categories incl. Repairs/Washing/Transport/Misc) | Built | `/expenses` | Yes |
| Repairs | Built | `/repairs` | Yes (manager+) |
| Appointments | Built | `/appointments` | Yes |
| Users & Roles (admin creates users, assigns admin/manager/staff, branch) | Built | `/users` | Yes (admin only) |

So the dashboard is **not** empty — it already wires up to all of those modules through the sidebar. What's actually missing or incomplete is smaller than your message suggests.

## Real gaps to close

### 1. Documents module — does not exist
There is no table, no page, and no nav entry. Build it so admins/managers can upload and manage documents (e.g. car titles, invoices, contracts, ID copies), optionally linked to a car or customer.

- New table `public.documents`:
  - `id`, `branch_id`, `car_id` (nullable), `customer_id` (nullable), `name`, `category` (text: title, invoice, contract, id, other), `storage_path`, `file_url`, `mime_type`, `size_bytes`, `uploaded_by`, `created_at`
- New private storage bucket `documents` (NOT public) with signed‑URL access
- RLS:
  - SELECT: admin OR `branch_id = user_branch_id()`
  - INSERT: any authenticated user in branch
  - UPDATE/DELETE: admin or uploader
  - Storage policies mirror the same rules
- New page `src/pages/Documents.tsx` with: upload dialog (file + name + category + optional car/customer link), filterable list, download via signed URL, delete (admin/uploader)
- Add to sidebar between Repairs and Appointments, allowed roles `admin, manager`
- Add route `/documents` in `App.tsx` behind `RoleGuard allow={["admin","manager"]}`

### 2. Inventory: Edit and Delete cars
`CarFormDialog` only inserts. `CarDetail` has no Edit or Delete buttons.

- Refactor `CarFormDialog` to accept an optional `car` prop; when present, prefill fields and run `update` instead of `insert`
- Add **Edit** button on `CarDetail` (visible to `canManage`) that opens the dialog in edit mode
- Add **Delete** button on `CarDetail` (visible to admins; matches existing `cars_delete_admin` RLS) with confirm dialog; on success, also remove storage objects in `car-images/{carId}/` and navigate back to `/inventory`
- Add per‑image delete + "set as primary" controls on `CarDetail` for `canManage`

### 3. Routing clarity
You asked for "/admin/*" routes. Current routes are top‑level (`/dashboard`, `/inventory`, …) and already protected. Rather than rename every URL (which would break bookmarks and the existing sidebar/links), keep the URLs and just make sure:
- `/` for unauthenticated users → public showroom (already done)
- `/` for authenticated staff → `/dashboard` (already done via `Index.tsx`)
- All staff routes are wrapped in `ProtectedRoute` / `RoleGuard` (already done)

If you specifically want the URLs prefixed with `/admin`, say the word and we'll do a rename pass — but functionally nothing changes.

## Out of scope (already working — will not touch)
Dashboard widgets, Customers, Sales, Expenses category breakdown, Repairs, Appointments management, Users CRUD + role assignment, sidebar gating by role, signup lockdown.

## Technical notes
- Documents bucket is **private** (unlike `car-images` which is public for the showroom). Frontend uses `supabase.storage.from('documents').createSignedUrl(path, 60)` for downloads.
- Migration adds the `documents` table, the bucket row, and storage policies in one file.
- Edge function not needed for documents — direct client uploads under RLS are sufficient.
- File size cap enforced client‑side (e.g. 25 MB) and via storage bucket config.