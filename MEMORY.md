# Memory — Global QA Rules

Persistent rules that apply to ALL plugin test runs. Plugin-specific observations go in the plugin's memory file — `plugins/<name>/docs/<PREFIX>_MEMORY.md` for plugins scaffolded per `CLAUDE.md` §2b, or `docs/memory.md` for older plugins.

---

## Execution Rules

- Always load credentials and base URL from `QA_CREDENTIALS.md`.
- Never hardcode users, passwords, or environment values.
- Stop execution immediately if authentication fails.
- Capture screenshot, logs, and network evidence on every bug found.
- **Update the result file in the same turn you get the result — never batch it for "later."** The instant
  a testcase is executed (PASS/FAIL/BLOCKED) or a bug is retested (confirmed fixed / still broken /
  reopened), immediately write that result into the right file before moving to the next thing:
  - **Testcase execution** → add/update the `CONFIRMED LIVE — <date> — <result>` (or `REGRESSION — <date> —
    <result>`) block directly under that TC's own entry in `testcases/<PREFIX>_<suite-name>.md`. If a TC in
    that file has steps/expected-result text but no actual execution evidence yet (check for this
    explicitly — it's an easy thing to miss, as happened with TC-TCM-011/012 here), that counts as "not yet
    tested" even if it looks finished, and needs filling in the next time it's touched.
  - **Bug retest** → update the bug's own `.md` file (in `bugs/open/` or `bugs/closed/`) with a dated
    `## Retest — <date> (FIXED / STILL BROKEN / REOPENED)` section in the same turn, not just the
    `bugs/_index.md` row.
  - This applies to every plugin, not just the one being worked on right now — the point of this rule is to
    not rely on memory to reconstruct "what did we actually test today" when writing a report or doing a
    session handoff. A result that only exists in the conversation and never lands in the file is as good as
    not having been tested at all.

## Email Testing Preconditions

- Before testing ANY email flow (outgoing notifications, Helpdesk welcome emails, reply notifications, test emails) on ANY environment (Forge or local), first check and correct **Administration → Settings → General → "Host name and path"** (and Protocol). Redmine embeds this value verbatim into links inside outgoing emails.
- The default is `localhost:3000`, which is wrong for almost every real target (a Forge subdomain, or a local instance on a non-3000 port like `localhost:3012`). Left unset/wrong, email links inside notifications point at the wrong host and are broken/unusable even when the email itself delivers successfully.
- This is a precondition, not a one-time fix — verify it matches the actual current domain/port at the start of every email-testing session on a given instance, since a fresh container or a new Forge sandbox always resets to the `localhost:3000` default.
- Quick check via `rails runner`: `Setting.host_name` / `Setting.protocol`. Fix via the Settings UI (`/settings?tab=general`) if it doesn't match.
- **IMAPS on the local mail server is not enabled by default** — the local Docker mail server (see `reference_docker_mail_server` memory) originally ships with `SSL_TYPE=` (blank), so only plain IMAP (port 143) listens, not IMAPS (993). Any plugin's real inbound-email poller that connects with `ssl: true` (Ruby's `Net::IMAP` and most other mail libraries default to strict cert verification) will fail with "Connection refused" on 993 until this is fixed. Fix: generate a self-signed cert (`openssl req -x509 ... -subj "//CN=mail.test.local"` — note the double leading slash to survive Git Bash/MSYS path-mangling) at the exact paths `SSL_TYPE=self-signed` expects in `local-mail-server`'s `config/dms/ssl/`, set `SSL_TYPE=self-signed` in `docker-compose.yml`, recreate the mail container, then **also** install that same cert into the consuming Redmine container's OS trust store (`docker cp` + `update-ca-certificates`) so the plugin's own strict cert verification passes. If testing via Roundcube webmail too, its `ROUNDCUBEMAIL_DEFAULT_HOST`/`_PORT` need to point at `ssl://mail`/`993` (not plaintext 143, which Dovecot will refuse once `ssl = required` is set), and its `config.inc.php` needs `$config['imap_conn_options']` / `$config['smtp_conn_options']` with `verify_peer`/`verify_peer_name: false` appended, since Roundcube doesn't trust an arbitrary self-signed cert by default either. All of this lives in the mail server's own container state (`C:\local-mail-server\`), not in any plugin's QA repo, and does not survive that container being recreated from a clean volume.
- **`local-mail-server` was rebuilt from scratch 2026-11-25** (both the directory and the running container had been wiped — `docker-mailserver`/`roundcube` images, `local-mail-server_default` network, mailboxes, everything). New build notes, since `docker-mailserver:latest` is now v17 and behaves differently from the version the note above was written against:
  - **`SSL_TYPE=self-signed` does NOT auto-generate a cert on v17** — it crash-loops with "Missing expected file(s): ssl/mail.test.local-{key,cert}.pem + ssl/demoCA/cacert.pem" until those files already exist at those exact paths under the volume mounted to `/tmp/docker-mailserver/`. Generate them yourself first (a throwaway container mounting that same named volume + `alpine/openssl`, `MSYS_NO_PATHCONV=1` prefix to stop Git Bash mangling `-subj "/CN=..."` into a Windows path) — do this before ever starting the mail container for the first time.
  - **Give the cert a SAN, not just a CN**, covering every hostname anything will actually connect through (`-addext "subjectAltName=DNS:mail,DNS:mail.test.local"`) — modern OpenSSL/Ruby TLS clients verify against SAN, and Helpdesk's own `MailHostGuard` (`lib/redmineflux_helpdesk/mail_host_guard.rb`) **refuses any `.local`-suffixed hostname outright** ("must not be this server or an internal name" — deliberate SSRF guard, same family as blocking `localhost`/`.internal`/loopback/link-local) even though the mail server's own `OVERRIDE_HOSTNAME` is `mail.test.local`. So: Helpdesk's own per-project Email Configuration (SMTP Server / Mail Server fields) must use the **plain `mail`** alias, Redmine core's `config/configuration.yml` SMTP can use either `mail` or `mail.test.local` — a SAN cert covering both avoids ever hitting a hostname-mismatch TLS failure (`SSL alert number 42: bad certificate`) no matter which one a given config path requires.
  - **A container `restart` (not `recreate`) can silently keep a stale cert.** Dovecot/Postfix actually read from `/etc/dms/tls/*.pem` inside the container's own (ephemeral, non-volume) filesystem — docker-mailserver's startup script copies them there from the real `/tmp/docker-mailserver/ssl/` volume, but only reliably on a genuinely fresh boot. If you regenerate the cert in the volume after the container already booted once, `docker restart` is not enough — either copy the new files into `/etc/dms/tls/` yourself (`docker exec ... cp ...`) or recreate the container, otherwise it silently keeps serving the old cert and every TLS check will look like it failed for the "wrong" reason.
  - **"Allow mail servers on the company network" must be switched on** (Helpdesk Settings → Email Configuration, a global plugin setting, one checkbox) before any project's SMTP/Mail Server field pointing at a Docker-internal `172.x` address will save — refused otherwise with the same `MailHostGuard` message as the `.local` case, just for a different reason (private-range address, not an internal name).
  - **Rely on `Net::IMAP`/ActionMailer's TLS trust actually working, not just "no error" on save** — the real proof is `doveadm fetch -u <mailbox> hdr.subject mailbox INBOX` on `local-mail-server` showing an email actually arrived, both directions. A full round-trip test (customer sends a real SMTP message in → `Helpdesk::EmailPollerWorker.new.perform` creates a ticket + sends a confirmation → an agent's Reply Note sends a reply → the customer's real reply-by-email threads back into the ticket) is cheap to run via `swaks` + `rails runner` and catches config mistakes none of the individual pieces would.
- **2026-12-09, `local-mail-webmail` (Roundcube) on `helpdesk-redmine6`'s stack: the `imap_conn_options`/`smtp_conn_options` fix above was NOT present** — `config.inc.php` only had the plain Docker-image defaults (`config.docker.inc.php`'s `imap_host`/`smtp_host`), no verify_peer/allow_self_signed block, so every Roundcube login failed with "Could not connect to ssl://mail:993: Unknown reason" even though `doveadm auth test` and a raw `openssl s_client` both confirmed the account/cert were genuinely fine. Re-applied the fix directly to `config.inc.php` (overwriting it via `MSYS_NO_PATHCONV=1 docker exec local-mail-webmail bash -c "cat > .../config.inc.php <<'PHP' ..."` — `config.docker.inc.php` itself gets regenerated on container start, so don't edit that one). Fixed login immediately, no container restart needed. **A test mailbox's password can go stale between sessions** — reset one via `docker exec local-mail-server setup email update <address> '<password>'` (verify with `doveadm auth test <address> '<password>'` before trusting it) rather than assuming a password noted in an earlier session's file is still live.
  - **Outgoing mail delivery does NOT need a separate Sidekiq process** — it rides Rails' own `:async` ActiveJob adapter (`Performed Mailer::DeliveryJob ... from Async(mailers)` in the log), which runs in-process. Don't go looking for a missing Sidekiq worker if an email seems to not send; check the actual job/log output first.
  - **A Reply Note save that silently does nothing is very likely a confirmation modal that isn't reachable by accessibility snapshot** — `RedminefluxHelpdesk`'s own custom confirm dialogs (e.g. "Support Level Mismatch... Continue anyway?") render as a `div#rf-helpdesk-confirm-overlay.open` that can sit there intercepting every click without showing up as a dialog/modal in a snapshot. If a form's Save button click produces zero server-side log activity, check for this element (`document.getElementById('rf-helpdesk-confirm-overlay')`) before assuming the click itself failed.

## Bug Quality Rules

- Check `bugs/_duplicates.md` and `bugs/_index.md` before creating any new bug.
- One bug per unique root cause.
- Bug titles must be in sentence case.
- Always include expected vs actual result.
- Always include the user role that triggered the bug.

## Production Bug Reporting Rules (redmineflux MCP)

- All plugin-related production bugs, from any plugin, go into the `ztflux` project on `flux.zehntech.com` — never `ztmcp` (that's reserved for feedback about the MCP server itself). See `REDMINEFLUX-MCP-SETUP.md` §1.1.
- **No write operation to production is allowed without explicit user approval** — this covers creating/updating bugs, test suites, test cases, test runs, and any other write. Read-only lookups (searching, checking status) don't need approval. Full policy and required approval-workflow wording: `REDMINEFLUX-MCP-SETUP.md` §4.
- At the time of reporting a bug, the Test Run name, Environment, and Test Case ID are supplied by the user — never inferred or guessed. Ask if any are missing.
- When a bug with a filled-in Production Redmine Issue ID is closed locally (moved to `bugs/closed/`), the production issue must also be updated: status **In QA → Done**, **% done → 100** — same write-approval workflow applies. See `CLAUDE.md` §5 and `SENIOR_QA_STANDARDS.md` §16.

## Screenshot Rules

- Take screenshots only when a bug is found. Never for passing tests.
- Save under `plugins/<plugin-name>/screenshots/<BUG-ID>/`.

## Report Rules

- `tc-report.html` and `defects-summary.html` are auto-generated at end of each run.
- `final-bug-report.md` is auto-generated from `bugs/open/`.
- `final-bug-report.pdf` is generated ONLY when user explicitly asks.

## Security / Performance / Code Quality Sequencing

Per `SENIOR_QA_STANDARDS.md` §28–30 these three are **mandatory every plugin, every cycle** — not optional extras. The standards don't fix a strict order, but the practical sequence to follow per suite is:

1. **Functional + Permission testing first**, suite by suite — you need the real screens/fields/endpoints confirmed working before attacking them.
2. **Security pass immediately after**, on that same suite — auth-on-every-route, authorization at the endpoint (not just hidden UI), cross-project/tenant isolation, script-injection on every text field, direct-object-reference checks. See §28 for the full checklist.
3. **Performance pass after that** — reuses the same suite's fixtures/CRUD paths for a "large data" scenario (hundreds/thousands of records) per major list/report screen. Testing performance on a still-functionally-broken feature wastes the effort, so it goes last.
4. **Code Quality is not a separate phase** — per §30, fold it into every root-cause investigation where plugin source is actually read (most often while diagnosing a bug or verifying a fix), throughout all of the above, not as its own standalone pass.

These three need to be tested with the same rigor as functional TCs — write real test cases for them (not a token/placeholder check), execute live, and file bugs for anything found, exactly like any other defect.

## Test Case Design Rules

- **Never write test cases without first reading the plugin's requirements, features-list, and user-guide files** (`docs/<PREFIX>_REQUIREMENTS.md` / `_FEATURES_LIST.md` / `_USER_GUIDE.md`, or the lowercase equivalents for older plugins).
- If the requirements file is missing → stop and ask the user to provide it before continuing.
- If the features-list file is missing → stop and ask the user to provide it before continuing.
- If the user-guide file is missing → stop and ask the user to provide it before continuing.
- If multiple files are missing → ask for all of them in one message. Do not proceed until all are supplied.
- Never infer or guess plugin behavior from the plugin name alone.

## Git / Repo Identity Rules

- `redmine-qa-automation`'s remote is `https://github.com/Er-SourabhSingh/redmine-qa-automation.git`, and its
  git commit identity must always stay `Er-SourabhSingh` / `er.sourabh.singh0601@gmail.com`.
- **Never run `git config user.name`/`user.email` (global or local) to change this identity** — even if a
  session is logged into Claude under a different account (the user sometimes borrows someone else's Claude
  account/session). The git commit identity for this repo stays `Er-SourabhSingh` regardless of which account
  is driving the Claude session at the time.

## Structure Rules

- Keep this QA repository separate from plugin source code.
- All plugin test assets live under `plugins/<plugin-name>/`.
- Global prompt templates live under `prompts/claude/`.
- Follow `CLAUDE.md` for folder structure and file formats.

## Regression Rules

- When a bug is retested and confirmed FIXED, run regression on its affected feature/suite (not just the one TC) before moving it to `bugs/closed/`. Scope depends on bug severity — see `SENIOR_QA_STANDARDS.md` §26.
- When `bugs/open/` becomes empty (all bugs for the cycle fixed), run a full final regression across **every** test suite for the plugin — not just the ones touched by fixes — before marking the plugin `Complete` in `STATUS.md`. See `SENIOR_QA_STANDARDS.md` §27.
- For both, run the plugin's `automation/tests/` specs — per `CLAUDE.md` §13 (updated, automation-first) this is now the sole execution source, so "run the specs" covers the whole regression; there is no separate manual re-run step for TCs not yet automated — write the missing spec(s) first instead.
- A `NEW FAIL` found during either regression gets its own new bug — never reuse a closed bug ID, and the gate it was feeding (bug closure / `Complete` status) is not satisfied until it's resolved.

## Automation Rules (Playwright + TypeScript)

- **Automation-first (CLAUDE.md §13, updated 2026-10-05):** a TC does NOT need a prior manual PASS before it is automated. Once a test case is written and approved in `testcases/<suite>.md`, write its spec directly and run it natively — the spec run itself is the verdict (pass/fail/blocked), the same way a manual run used to be. The line that used to live here ("only automate after a confirmed manual PASS") is the OLD rule and no longer applies — automation is the primary discovery/execution tool now, not a re-verification-only step. Claude + Playwright MCP is reserved for two special cases only: reproducing a reported bug, or debugging a failure the fix-loop (3 attempts) couldn't resolve.
- Automation lives per plugin under `plugins/<plugin-name>/automation/` — self-contained, not shared across plugins.
- One spec file per test suite, same base name as `testcases/<suite-name>.md`.
- Every automated test title must include the TC ID(s) it covers, for traceability back to the testcase file.
- Follow Page Object Model: no raw selectors inside spec files — only inside page object classes (`<Name>Page.ts`) living in `automation/tests/pages/`. Reuse an existing page object in that plugin's `automation/tests/pages/` before writing a new one.
- File naming: `<suite-name>.spec.ts` for specs and `<name>.setup.ts` for one-time infra (e.g. `auth.setup.ts`) live directly in `automation/tests/`; every `<Name>Page.ts` page object lives in `automation/tests/pages/`.
- Load credentials and base URL only through `automation/utilities/env.ts`, sourced from `QA_CREDENTIALS.md`. Never hardcode them in a spec or page object.
- Use fixtures (`automation/utilities/`) for login/session setup instead of repeating login steps in every test.
- `automation/testdata/` and `automation/uploads/` hold checked-in fixtures; `automation/downloads/` and `automation/screenshots/` hold run-generated artifacts (gitignored).
- **Test data registry:** maintain one real `.xlsx` per environment in `automation/testdata/<PREFIX>_TESTDATA_<ENV>.xlsx` (e.g. `HELPDESK_TESTDATA_LOCAL.xlsx`) tracking what test entities currently exist/are deleted on that specific server — see `CLAUDE.md` §13a. Check it before creating a fixture; update it immediately after creating/changing/deleting one. Never hardcode a ticket number in an expected result — track fixture tickets by description instead, and re-verify the current # each session.
- A regression bug found by the automation suite follows the same bug-filing rules as a manually found one (duplicate check, template, screenshot, index update) — just note it was found via automation.
