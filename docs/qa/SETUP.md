# Setting up the QA test site

Steps for the owner (T-JM-45). The repository already holds everything the test site needs; these
steps create the cloud services, which only the owner does. Production (`render.yaml`,
`frontend/vercel.json`, the `compugrade` database) is not touched by any of them.

The test site is set up like production (T-JM-8): the same Docker image and start script, a TiDB
database, the free Render plan, and a Vercel front end that only `main` deploys. It differs only
in its names, its own database, and `APP_ENV=staging`, which turns QA on. Nothing pings it, so
testers meet cold starts and redeploys as real users will. Its start script runs
`php artisan migrate --force`, never `migrate:fresh`, so its data survives every deploy.

## 1. TiDB: the test site's database

1. In TiDB Cloud, open the `compugrade` cluster and its SQL Editor.
2. Run `CREATE DATABASE compugrade_qa;`
3. The same database user can be used (`DB_USERNAME` as in production). A separate user with
   rights on `compugrade_qa` only is safer, if you prefer.

## 2. Render: the test site's API

1. In Render, **New → Blueprint**, choose this repository and branch `main`.
2. Set **Blueprint Path** to `render.qa.yaml` (not `render.yaml`).
3. Render asks for the three secrets:
   - `APP_KEY`: a new one, from `php artisan key:generate --show` in `backend/`. Don't reuse
     production's
   - `DB_USERNAME` and `DB_PASSWORD`: from step 1
4. Create it. The service is `compugrade-qa-api` in Singapore, at
   `https://compugrade-qa-api.onrender.com`. If Render gives it another address, change the two
   rewrites in `qa-site/vercel.json` to match (a small pull request).
5. **TiDB allow list:** add the new service's outbound IP addresses (Render, the service,
   **Connect → Outbound**) to the cluster's IP allow list, as for production.
6. The first deploy migrates the empty database and loads the demo seed data, as production's
   did.

## 3. Vercel: the test site's front end

1. In Vercel, **Add New → Project**, import this repository again.
2. Project name `grade-compute-qa-site`, so the address is `https://grade-compute-qa-site.vercel.app`.
3. **Root Directory:** `qa-site`. Keep **Include files outside the Root Directory in the Build
   Step** on: the build uses `frontend/`.
4. Framework preset **Other**. No environment variables are needed: `qa-site/vercel.json` builds
   the app with `VITE_QA_PANEL=true` and rewrites `/api` and `/sanctum` to the test site's API.
5. Deploy. If Vercel gives another address, set `APP_URL` and `SANCTUM_STATEFUL_DOMAINS` in the
   Render service (step 2) to it.

## 4. Your machine: a settings file for the test site

The `qa:` commands and `QaSeeder` run from your machine against the test site's database (Render's
free plan has no shell). In `backend/`, create `.env.qa` (git ignores it):

```ini
APP_ENV=staging
APP_KEY=        # any key: php artisan key:generate --show
DB_CONNECTION=mysql
DB_HOST=gateway01.ap-southeast-1.prod.aws.tidbcloud.com
DB_PORT=4000
DB_DATABASE=compugrade_qa
DB_USERNAME=    # as in step 1
DB_PASSWORD=    # as in step 1
MYSQL_ATTR_SSL_CA=C:\laragon\etc\ssl\cacert.pem
QA_TESTERS=     # the testers' last names, comma-separated, e.g. reyes,dela-cruz
QA_ROLES=student,professor,admin,parent
QA_PASSWORD=    # at least 8 characters; used for the accounts QaSeeder makes
```

- `MYSQL_ATTR_SSL_CA` is a CA bundle on your machine, for TiDB's TLS. Laragon ships one at the path
  above; any up-to-date `cacert.pem` works.
- Your IP address must be on the TiDB allow list (it already is for production's cluster).
- Every command below adds `--env=qa`, so it reads `.env.qa`. Run `php artisan config:clear` first
  if you ever cached the settings locally.

## 5. Add the testers

```sh
php artisan db:seed --class=QaSeeder --env=qa
```

It adds each tester in `QA_TESTERS`. With `admin` in `QA_ROLES`, it also makes each tester's
administrator account, `<lastname>.admin@qa.test` with `QA_PASSWORD`. Running it again only adds
what is missing.

**Every role (T-JM-78).** The professor, administrator and parent workspaces are built, so
`QA_ROLES` lists all four roles, as above. On a test site set up with `QA_ROLES=student`, add
`professor,admin,parent` to it in `.env.qa`, set `QA_PASSWORD` if it isn't set, and run `QaSeeder`
again: every existing tester gets the new roles and an administrator account, and the tasks that
use those roles become available to them. Then reload the tasks (§6), because the role tasks were
rewritten against the built screens.

Give each tester:

- the test site's address, `https://grade-compute-qa-site.vercel.app`
- their email for each role, `<lastname>.<role>@qa.test`, to register with (made-up details;
  any password they like), and the administrator's password if they have that account

## 6. Load the tasks (T-JM-51)

```sh
php artisan qa:tasks-load --env=qa
```

It loads `docs/qa/TASKS.md` into the test site's database. Run it again after the task list
changes.

## 7. Check that it works

1. Open `https://grade-compute-qa-site.vercel.app` after the service has slept: the first screen says
   "Starting the server…" and then loads, as production does.
2. Register `<lastname>.student@qa.test` for one tester, then sign in: a "QA task" button is in the
   header (T-JM-51), and the first task is QA-1.
3. `php artisan qa:report --env=qa` lists that tester and their task (T-JM-51).
4. `php artisan qa:reset <lastname> --from=QA-2 --env=qa` answers "`<lastname>` starts again from
   QA-2".
5. On production (`https://grade-compute.vercel.app`) there is no "QA task" button, and
   `/api/qa/task` answers 404.

## 8. A full class for the class record (T-JM-89)

The class-record tasks work with a class of 40, as the professor's own sheets have, from "The
whole class on one sheet" on (`TASKS.md`). For a tester who reaches them:

```sh
php artisan qa:roster <lastname> --env=qa
```

It adds the demo roster's 40 made-up students to the tester's first professor class, as
`<lastname>.s01@qa.test` to `<lastname>.s40@qa.test`, and fills that class's Prelim tasks with
made-up official scores. The students belong to the tester, and nobody can sign in as them (a
random password that is never shown or kept). Running it again adds only the students who are
missing. Without a professor class it answers "`<lastname>` has no professor class yet."

They aren't part of any checkpoint: `qa:reset` deletes them, so run `qa:roster` again after a
reset when a task needs them. Like every `qa:` command, it refuses to run with
`APP_ENV=production`.

Production and the test site also have the demo class of their own: `docker/start.sh` runs
`php artisan app:demo-roster` on every start, which adds Prof. Maria Santos's CS301 BSCS-3A with
the same 40 students (`maria@faculty.edu`; `spec/data-model.md` §5). It only adds what is
missing, so scores someone typed stay.
