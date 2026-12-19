# NOTIFIER

Realtime notification hub for Northgate University. Students receive official
notices, faculty publish them, and administrators control who can join and
publish.

## Features

- **Role-based access** — students have a read-only feed; faculty and admins can
  publish; admin-only approval and member management.
- **Instant delivery** — notifications are pushed over Server-Sent Events. Open
  feeds update immediately and show a live/reconnecting indicator.
- **Customised notices** — title, message, category, priority, and audience
  targeting, with a live preview and quick-start templates.
- **Faculty onboarding** — faculty registrations stay pending until an admin
  approves them. Admins can decline requests and remove active members.
- **Unread tracking** — unread counts, mark-one/mark-all read, and staff-only
  read receipts.
- **Persistence** — data is stored in `data/db.json`; passwords are salted and
  hashed with scrypt, and sessions use signed HTTP-only cookies.

## Run locally

```bash
npm install
npm run build
npm start
```

The app runs at `http://localhost:3000`. Set `PORT` to change the port.

## Demo mode and the first admin

The server reads these environment variables when it creates a new database
file (`db.json`). They do not change an existing database.

| Variable          | Default         | Purpose                                                                                         |
| ----------------- | --------------- | ----------------------------------------------------------------------------------------------- |
| `DEMO_MODE`       | `on`            | `on` seeds demo accounts, sample notices and pending faculty requests, and shows the one-click demo login panel. `off` seeds only the first admin and hides the demo login panel. |
| `ADMIN_EMAIL`     | none            | Email for the first admin. Required when `DEMO_MODE` is `off`.                                   |
| `ADMIN_PASSWORD`  | none            | Password for the first admin, 8 to 128 characters. Required when `DEMO_MODE` is `off`.          |
| `ADMIN_NAME`      | `Administrator` | Display name for the first admin. Optional.                                                      |
| `ADMIN_SIGNUP_CODE` | none          | Secret code that lets a new admin sign up from the login page. Required for admin sign-up once any admin exists. |

`DEMO_MODE=off` is the safe setting for a public link. With it, the demo
accounts do not exist and the login page has no demo buttons or demo
passwords. If `DEMO_MODE=off` and the admin email or password is missing or
invalid, the server stops at start with a message that names the problem.

For a clean start on an existing server, stop it, delete `db.json` from the
data directory, set the variables, and start it again. To turn the demo mode
back on, set `DEMO_MODE` to `on` (or remove it) and clear `ADMIN_EMAIL` and
`ADMIN_PASSWORD`.

## Admin sign-up

The login page **Create account** form has three account types: Student, Faculty
and Admin. Students get instant access. Faculty wait for admin approval. Admin
accounts are active right away and can approve faculty and remove members.

- If the database has **no active admin yet**, the Admin form works without a
  code. This lets you set up the first admin from the site itself.
- If an admin **already exists**, the Admin form needs the code from the
  `ADMIN_SIGNUP_CODE` environment variable. Leave the code empty and admin
  sign-up is closed.
- Admin passwords must be 8 to 128 characters.

To let new admins sign up on Render, open the service → **Environment**, add
`ADMIN_SIGNUP_CODE` with a long random value, save, and redeploy. Share that
code only with people who should become admins. Change the code to stop old
invites from working.

## Publish online with Render

NOTIFIER runs as one Node server. The repo includes a `render.yaml` Blueprint
that sets up the build, the start command, the health check, a persistent disk
for `data/`, and a safe first start (`DEMO_MODE=off`).

1. Put this project in a GitHub repository (public or private).
2. Sign in at https://dashboard.render.com and choose **New → Blueprint**.
3. Pick the repository. Render reads `render.yaml` and shows the `notifier`
   web service with one disk.
4. Fill in the two prompted values: `ADMIN_EMAIL` and `ADMIN_PASSWORD` for your
   first admin account. Optionally add `ADMIN_NAME` as an environment variable.
5. Approve the plan and click **Apply**. The first deploy takes a few minutes.
6. Open the service URL, for example `https://notifier.onrender.com`, and share
   it. The link uses HTTPS, so the sign-in cookie is marked secure.

Notes:

- Render serves the app over HTTPS and forwards requests to the Node server.
  `PORT` and the proxy settings come from Render, so no extra variables are
  needed.
- On the first start the server creates `db.json` and `.session-secret` in
  `CAMPUS_DATA_DIR` (`/var/data` on Render). With the Blueprint defaults it
  creates only your admin account and no demo data.
- To show demo accounts on Render for a class demo, set `DEMO_MODE` to `on`
  and clear `ADMIN_EMAIL` and `ADMIN_PASSWORD` before the first deploy. The
  demo accounts below then have public passwords, so anyone with the link can
  sign in as admin. Do not use that setup for a public link you keep.

### Use the Render free plan

A persistent disk needs a paid instance type. The Blueprint uses the smallest
paid one (`0.5c-512mb`) and a 1 GB disk. On the free plan the app still runs,
but the server sleeps after 15 minutes without visitors, and all data resets
when the service restarts or redeploys.

To use the free plan, edit `render.yaml` before you apply it:

1. Change `plan: 0.5c-512mb` to `plan: free`. Do not delete the `plan` line:
   when the line is missing, Render uses the paid default (`0.5c-512mb`).
2. Remove the whole `disk:` block (`name`, `mountPath`, and `sizeGB`).
3. Remove the `CAMPUS_DATA_DIR` variable from `envVars`.

## Demo accounts

| Role    | Email                 | Password     |
| ------- | --------------------- | ------------ |
| Admin   | admin@northgate.edu   | admin123     |
| Faculty | faculty@northgate.edu | faculty123   |
| Student | student@northgate.edu | student123   |

Two seeded faculty requests are waiting for approval in the admin workspace.
The login screen also has one-click demo access for each role.

## Demo data

The first start creates `data/db.json` with sample users and notifications. To
reset the demo, stop the server, delete that file, and start it again:

```bash
rm data/db.json
npm start
```

The session-signing secret lives in `data/.session-secret` and is generated on
first run. Keep the `data/` directory out of version control, as it contains
account hashes and personal data.

## Structure

- `server/` — Express API, auth, persistence, and SSE live stream
- `src/` — React app (login, notification feed, admin screens)
- `shared/constants.js` — categories, priorities, audiences, and role labels
- `dist/` — production frontend build served by Express
