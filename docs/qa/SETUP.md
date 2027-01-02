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
3. Render asks for these secrets:
   - `APP_KEY`: a new one, from `php artisan key:generate --show` in `backend/`. Don't reuse
     production's
   - `DB_USERNAME` and `DB_PASSWORD`: from step 1
   - `ORIGIN_SECRET`: make one now (§9, step 1). The API doesn't start without it, and answers
     403 until the front end sends the same value (§3)
   - `PROFESSOR_CODE`: may stay empty (§11)
   - `RESEND_API_KEY`, `MAIL_FROM_ADDRESS` and `TEST_MAIL_TO`: may stay empty (§12)
4. Create it. The service is `compugrade-qa-api` in Singapore, at
   `https://compugrade-qa-api.onrender.com`. If Render gives it another address, change it
   everywhere in `qa-site/vercel.json` to match (a small pull request).
5. **TiDB allow list:** add the new service's outbound IP addresses (Render, the service,
   **Connect → Outbound**) to the cluster's IP allow list, as for production.
6. The first deploy migrates the empty database and loads the demo seed data, as production's
   did.

## 3. Vercel: the test site's front end

1. In Vercel, **Add New → Project**, import this repository again.
2. Project name `grade-compute-qa-site`, so the address is `https://grade-compute-qa-site.vercel.app`.
3. **Root Directory:** `qa-site`. Keep **Include files outside the Root Directory in the Build
   Step** on: the build uses `frontend/`.
4. Framework preset **Other**. The only environment variable is `ORIGIN_SECRET`: the value given to
   Render in §2, for **Production**, marked sensitive.
   `qa-site/vercel.json` builds the app with `VITE_QA_PANEL=true` and passes `/api` and `/sanctum`
   on to the test site's API.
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
QA_ROLES=student,professor,parent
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

It adds each tester in `QA_TESTERS`, and no accounts: testers register their own. Running it again
only adds what is missing.

**A test site from before the administrator role was removed (T-JM-117).** The deploy deletes the
testers' administrator accounts. Then, once:

1. In `.env.qa`, take `admin` out of `QA_ROLES` and delete the `QA_PASSWORD` line.
2. Run `QaSeeder` again: it takes the role away from every tester.
3. Load the tasks again (§6): the four tasks that needed an administrator are removed, or kept at
   the end for a tester who had started one.

Give each tester:

- the test site's address, `https://grade-compute-qa-site.vercel.app`
- their email for each role, `<lastname>.<role>@qa.test`, to register with (made-up details;
  any password they like)
- for QA-77 to QA-82, the Excel files in
  `https://github.com/UIC-CCS-WEB-DEVELOPMENT-2026-2027/grade-compute/tree/main/docs/qa/files`
  (the tasks give this address too), and a computer with Excel or a Google account for Google
  Sheets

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

## 9. The API answers only through Vercel (T-JM-152)

Vercel adds a secret header to every `/api` and `/sanctum` request it passes on, and the API refuses
requests without it (`GET /up`, Render's health check, still answers). The API can then trust the
visitor's address Vercel reports, which the rate limits and the session list use.

Do the whole list on the test site first. Then do it on production, with production's names and a
**different** secret. The order matters: an API that has the secret before Vercel sends it refuses
everyone.

| | Test site | Production |
| --- | --- | --- |
| Vercel project | `grade-compute-qa-site` | `grade-compute` |
| Its settings file | `qa-site/vercel.json` | `frontend/vercel.json` |
| Render service | `compugrade-qa-api` | `compugrade-api` |
| Database | `compugrade_qa` | `compugrade` |

1. **Make the secret:** `openssl rand -hex 32` in Git Bash. Keep it in your password manager, never
   in a file of the repository or a chat.
2. **Vercel:** in the project, **Settings → Environment Variables**, add `ORIGIN_SECRET` with that
   value for **Production**, marked sensitive.
3. **Deploy the front end with it:** merge the pull request that adds `routes` to the settings file.
   If it is already merged, **Deployments → the latest → Redeploy**: a deployment only knows the
   variables that existed when it was made.
4. Open the site and sign in. Nothing should have changed yet.
5. **Render:** in the service, **Environment**, add `ORIGIN_SECRET` with the same value and save. It
   deploys again.
6. **Check it:**
   - sign in on the site, open a few screens and save something
   - in the browser's developer tools (F12, **Network**), an `/api` answer has the
     `Content-Security-Policy` header, and its `x-vercel-cache` is never `HIT`
   - open `https://<the Render service>.onrender.com/api/user`: it answers 403, "Open CompUGrade from
     its website."
   - in TiDB's SQL Editor, in the site's database, run
     `SELECT ip_address, COUNT(*) FROM sessions GROUP BY ip_address;`. Your own address (search
     "what is my IP") is in the list. If it isn't, stop here and don't go on to production

**Since T-JM-167 the hosted API doesn't start without `ORIGIN_SECRET`:** the deploy fails with
"ORIGIN_SECRET is not set", and Render keeps the version that was running. So do steps 1 to 6 for both
sites before that change is merged, and don't delete the variable in Render afterwards.

**If the site answers 403 after step 5,** the two values differ, or the front end was deployed before
step 2. Compare them, and redeploy the front end.

**To change the secret,** change it in Vercel, redeploy the front end, then change it in Render straight
away. The site answers 403 from the front end's deploy until Render's is done, a few minutes.

## 10. Deploys wait for CI (T-JM-172)

Production and the test site both deploy from `main`, and nothing should get there with failing
checks. Two settings see to that:

- **GitHub:** the ruleset `main: CI required` (**Settings → Rules → Rulesets**) takes changes to
  `main` only through a pull request whose three CI jobs passed: "Lint, format, build and test",
  "Back end format, test and audit" and "End-to-end tests". It also blocks force pushes and deleting
  `main`. If a job in `.github/workflows/ci.yml` is renamed or added, change its name here too:
  otherwise every pull request waits for a check that never comes.
- **Render:** `autoDeployTrigger: checksPass` in `render.yaml` and `render.qa.yaml`. After a merge,
  the API deploys only once CI has passed on `main` itself, so it goes live some minutes later than
  before. If a check fails, the old version keeps running.

**Check it once for each service,** after the pull request that adds this is merged: in Render,
**Settings → Build & Deploy → Auto-Deploy** says "After CI Checks Pass". If it doesn't, the
Blueprint hasn't synced: choose it there by hand.

**The front end goes first.** Vercel deploys on the merge and doesn't wait for CI on `main`, so for a
few minutes the new front end talks to the old API. A change to both still has to work with the API's
previous version, or be merged in two steps.

**Several merges in a row** wait in line (T-JM-205): CI on `main` runs for one merge at a time, in the
order they were merged, 3 to 4 minutes each. The API gets the last back-end change when its turn is
over, so after five quick merges that can take 20 minutes. No run is cancelled, because Render deploys
only a commit whose own checks passed, and only if it changes something in `backend/`. They run in
order because Render's documentation doesn't say what it does when an older commit's checks finish
last: it might put the older version back.

**If a new feature gives an error only on the live site,** the API's deploy may have been skipped:

1. On GitHub, open **Actions → CI** for `main`. If a run is still going or waiting, wait for it. If the
   newest one failed, fix that first.
2. On GitHub, open the `backend/` folder on `main`. The commit named above the files is the newest
   back-end change; its page names its pull request.
3. In Render, open **Events** for `compugrade-api` and `compugrade-qa-api`. The last deploy that went
   live should be the merge of that pull request, or a later one.
4. If it is older, choose **Manual Deploy → Deploy latest commit** for that service.

**To deploy without waiting,** in an emergency: in Render, **Manual Deploy → Deploy latest commit**.

## 11. The professor code (T-JM-171)

Anyone can register as a professor, so students and parents see "Not verified" beside a professor's
name until that professor types the school's code, when registering or in **Settings → Account →
Verification**. Each site has its own code, or none.

1. **Make the code,** at least 12 characters that nobody can guess, for example with
   `openssl rand -hex 8` in Git Bash. A shorter one counts as none.
2. **Render:** in the service, **Environment**, add `PROFESSOR_CODE` with that value and save. It
   deploys again.
3. **Check it:** the registration form, with Professor chosen, shows **Professor code (optional)**.
4. Give the code to the school's professors in person or in a private message, never in a public
   place or in the repository. Production's demo professor was made before this existed: sign in as them
   and type the code in Settings, or they show as "Not verified".

**If the code gets out,** change it in Render. The old one stops working, and professors who are
already verified stay verified. Who was verified, and when, is in the `audit_logs` table
(`professor.verified`). To see it, in TiDB's SQL Editor:
`SELECT created_at, summary FROM audit_logs WHERE source = 'app' ORDER BY id DESC;`.

**To stop verifying professors,** delete the variable. The app no longer asks for the code.

## 12. Emails (T-JM-177)

With an email key, people confirm their email with a 6-digit code. They can skip it, but joining
classes, inviting, new classes and parent links wait until they confirm. **Without a key, the app
never asks and nothing waits**, so the code can go live before this is set up. Emails go through
Resend's web API: Render's free plan blocks the ports ordinary email uses.

1. **Resend:** make an account at [resend.com](https://resend.com). The free plan sends 100 emails a
   day and 3,000 a month, for both sites together.
2. **Domain:** in Resend, **Domains → Add domain**, add a subdomain you own only for this, for
   example `mail.<your domain>`. Leave open tracking and click tracking off.
3. **DNS:** add the records Resend shows at the domain's DNS host. In Cloudflare, set each to **DNS
   only** (the grey cloud). Press **Verify** in Resend and wait until it says **Verified**.
4. **Keys:** in Resend, **API Keys → Create**, one for each site, with **Sending access** and only
   this domain. Each is shown once: paste it straight into Render, never into chat or the repository.
5. **Render:** in the service, **Environment**, add these and save. It deploys again.
   - `RESEND_API_KEY`: the site's key
   - `MAIL_FROM_ADDRESS`: for example `no-reply@mail.<your domain>`
   - `TEST_MAIL_TO`: your own inbox, for the emails to demo accounts and, on the test site,
     `@qa.test` ones. Nobody can read those addresses, so the app never sends to them. The subject
     starts with the account's email. Empty, these emails aren't sent. On the live site at most 20 go
     out a day, because the demo password is public
6. **Check it:** on the site, **Create an account** asks for the email first. Register with a real
   address of yours, and look in the spam folder too. An address at `qa.test` needs no code on the
   test site and gets no email.
7. **Check a forgotten password** (T-JM-125): log out, choose **Forgot password?** under Log In's
   password and type that address. The link opens **Choose a new password**. Afterwards a second email
   says that the password was changed. The link starts with `APP_URL`, so it must be the site's address.

**What changes for people who have an account already:** they see "Confirm your email", and what is
listed above waits. Their classes, links and grades stay. Demo accounts count as confirmed.

**If no code or link arrives:** Resend's **Emails** page shows each one and what happened to it. "We can't
send more emails today" means the plan's limit is reached; it starts again at 8:00 in the morning,
Manila time. Other failures are in Render's logs. "Forgot password?" never says that an email failed,
because that would show who has an account. Each forgotten password uses two emails of the plan's limit.

**To stop asking for codes,** delete `RESEND_API_KEY`. Everything opens for everyone at once. If the
key gets out, delete it in Resend, make another and change it in Render.

**The domain has to stay yours:** renew it before it expires, or nobody gets a code.
