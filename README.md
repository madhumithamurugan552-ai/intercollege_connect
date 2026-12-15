# InterCollege Connect

InterCollege Connect is a student resource-sharing monorepo with a Vite/React client and an Express API backed by Supabase Postgres.

## Requirements

- Node.js 20 or newer and npm
- A Supabase project

## Configure and run

1. Copy `server/.env.example` to `server/.env` and set `SUPABASE_URL`, the server-only `SUPABASE_SECRET_KEY`, and a long random `JWT_SECRET`. Configure SMTP values only if email verification and password recovery are needed. Never put the Supabase secret key in client-side environment variables.
2. The Vite development server proxies `/api` to `http://127.0.0.1:5001`; the server's `CLIENT_URL` must match the browser origin (the default is `http://127.0.0.1:5174`). Copy `client/.env.example` to `client/.env` only when the API uses a different origin.
3. From the repository root, install the workspaces and run both applications:

   ```sh
   npm install
   npm run dev
   ```

   The client is served at `http://localhost:5174`; the API listens at `http://localhost:5001`.

You can also run each workspace independently with `npm run dev --workspace server` and `npm run dev --workspace client`.

Create a production client bundle with `npm run build`. Start the API with `npm start`; run server tests with `npm test`.

## Database and seed data

In the Supabase Dashboard, open **SQL Editor**, create a new query, paste the complete contents of [`supabase/migrations/20261209000000_initial_schema.sql`](./supabase/migrations/20261209000000_initial_schema.sql), and run it before starting the API. Then run [`supabase/migrations/20261211000000_admin_student_management.sql`](./supabase/migrations/20261211000000_admin_student_management.sql) for student administration, and [`supabase/migrations/20261214000000_supabase_storage.sql`](./supabase/migrations/20261214000000_supabase_storage.sql) to create the public resource and avatar buckets. Resource documents are losslessly gzip-compressed when that reduces their size; profile images are resized and optimized as WebP when smaller. The API checks its Supabase database connection before it starts listening. Check `GET http://localhost:5001/api/health`; a healthy response includes `"database":"connected"`.

To insert the initial admin account and lookup data, set `ADMIN_NAME`, `ADMIN_EMAIL`, and a unique `ADMIN_PASSWORD` of at least 12 characters in `server/.env`, then run:

```sh
npm run seed
```

The idempotent seed includes Anna University-affiliated College of Engineering, Guindy; Madras Institute of Technology; PSG College of Technology; St. Joseph’s College of Engineering; SRM Institute of Science and Technology; Vellore Institute of Technology; starter academic and placement categories (including the featured landing-page categories); and the requested companies. It does not create student accounts, resources, or interview experiences.

`npm run clean-data --workspace server` runs a Supabase cleanup audit in dry-run mode. It identifies suspicious users/resources and orphaned interactions, and prints before/projected-after counts. Review the candidates and take a Supabase backup before any deletion. Only then run `npm run clean-data --workspace server -- --confirm` to delete matching user/resource records and related Supabase Storage objects. Existing assets uploaded to Cloudinary before this change remain readable at their stored URLs and require manual migration or cleanup. The script never deletes admin users, colleges, categories, or companies.

## API baseline

- `GET /api/health` — API and Supabase readiness
- `GET /api/stats` — uncached live totals for colleges, registered students, active resources, and downloads
- `GET /api/dashboard` — authenticated live student metrics, platform feeds, saved/viewed resources, recommendations, and placement updates
- `GET /api/leaderboard` — active student contributors ranked by uploaded resources and received downloads
- `GET /api/categories` — active categories with live active-resource counts; accepts `type`, `featured`, and `limit`
- `GET /api/colleges` — active colleges with registered student counts; accepts `limit`
- `GET /api/companies` and `GET /api/companies/:slug` — active company preparation pages with resource and section counts
- `GET`/`POST /api/companies/:slug/experiences` and `DELETE /api/companies/:slug/experiences/:experienceId` — list, submit, and owner-delete interview experiences
- `PUT /api/companies/:slug/selection-process` — admin-only selection timeline editing
- `/api/admin/users` — admin-only student directory with real-data search, filters, stats, detail, profile management, status/verification actions, bulk actions, and streaming CSV export
- `/api/admin/audit-logs` — paginated, read-only administrator action history
- `GET /api/resources` — paginated, searchable resource listing; accepts `q`, `college`, `university`, `department`, `academicYear`, `subject`, `category`, `type`, `company`, `sort`, `page`, and `limit`
- `GET /api/resources/:id` and `GET /api/resources/:id/preview` — resource details and inline PDF/TXT previews; signed-in views are recorded
- `GET /api/resources/:id/file` — streamed original file for a resource, transparently decompressing stored gzip objects
- `GET /api/resources/:id/download` — authenticated download stream and download tracking
- `POST`/`DELETE /api/resources/:id/like` and `/bookmark`, `POST /api/resources/:id/rating`, and `GET`/`POST /api/resources/:id/comments` — persisted resource interactions
- `DELETE /api/resources/comments/:commentId` and `POST /api/resources/:id/report` — comment-owner/admin deletion and resource reports
- `GET /api/users/:id` — public contributor profile without private account fields
- `POST /api/resources` — authenticated multipart resource upload (PDF, PPT/PPTX, DOC/DOCX, TXT; 15 MB maximum; stored in Supabase Storage with lossless compression when smaller)
- `PUT /api/resources/:id`, `DELETE /api/resources/:id`, and `GET /api/resources/mine` — manage your own resources; admins can manage all resources
- `POST /api/auth/register` — validates student details, creates a pending account, and emails a verification link
- `GET /api/auth/verify/:token` — verifies an email address
- `POST /api/auth/login` — returns a JWT after password, verification, and account-status checks
- `POST /api/auth/forgot-password` and `POST /api/auth/reset-password/:token` — time-limited password recovery
- `GET /api/auth/me` — current authenticated account
- `PUT /api/users/me` and `PUT /api/users/me/password` — update the authenticated profile or password

Uploads are limited to 15 MB and accept PDF, PPT/PPTX, DOC/DOCX, and TXT. The server checks file extension, MIME, and file signatures, then stores new resources in Supabase Storage. Resource compression is lossless and skipped when it would increase the object size. New profile images are resized and optimized before storage. The Explore page follows the Stitch resource-discovery design, with URL-backed filters, debounced search, sorting, previews, downloads, likes, bookmarks, ratings, comments, and reports. Trending ranks active resources by recent downloads, likes, and signed-in views. The student dashboard follows the Stitch dashboard design and loads live uploads, downloads, saved/viewed resources, recommendations, trending items, and placement updates. The Placement Hub and company detail pages follow the Stitch placement designs and include company-filtered resource sections, interview experiences, and an admin-managed selection timeline. The client also includes the Stitch landing and upload designs; landing stats refresh every 30 seconds and when the page becomes visible. Its Three.js network pauses while off-screen and releases renderer resources on unmount.

Contributor badges are based on active uploaded resources: Bronze at 5, Silver at 20, and Gold at 50. Uploads and deletions recalculate the uploader's badge.

Email verification and password recovery require `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and optionally `SMTP_FROM` in `server/.env`. Verification links expire after 24 hours; password reset links expire after one hour. The auth page uses the Stitch reference in `stitch_intercollege_connect_design_system/intercollege_connect_login_register/code.html`.

## Deployment

The client and API are separate services. Apply the Supabase migrations first, configure SMTP only if email features are needed, and set `CLIENT_URL` to the exact deployed client origin. Never expose `SUPABASE_SECRET_KEY`, `JWT_SECRET`, or SMTP credentials as client variables.

### Vercel or Netlify (client)

- Build from the repository root with `npm install` and `npm run build --workspace client`; publish `client/dist`.
- Set `VITE_API_URL` to your deployed API URL ending in `/api`.
- Configure the host's SPA fallback so direct routes such as `/admin` and `/users/:id` serve `index.html`.
- Set the API service's `CLIENT_URL` to the client origin, without a trailing slash.

### Render or Railway (API)

- Deploy from the repository root so npm can install the workspaces and use the root lockfile.
- Start command: `npm start` (or `npm run start --workspace server`).
- Set `NODE_ENV=production`, `PORT` if required by the host, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `JWT_SECRET`, `CLIENT_URL`, and `API_PUBLIC_URL` (the public API origin used for resource file links). Add SMTP and admin seed variables as needed.
- Configure the service health check as `/api/health`. Startup verifies Supabase connectivity and exits if the database cannot be reached.
- Run `npm run seed` once after applying the migration and setting `ADMIN_NAME`, `ADMIN_EMAIL`, and a strong `ADMIN_PASSWORD`.

Use the same deployed API URL in `VITE_API_URL` for either client host. Supabase is the only supported database target; no MongoDB/Atlas configuration is required.