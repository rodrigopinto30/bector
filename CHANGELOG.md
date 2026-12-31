# Changelog

Every notable change to this project, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html). ADR 0024 says what a version number promises.

## [Unreleased]

### Added

- `healer savings --project NAME` shows the incidents and the tokens spent and saved per day for one project only. The name is the full path of the project, as `--by project` shows it, or the name of its folder. When several projects have that folder name, the command lists their paths instead of adding them up. It works with `--days`, not with `--by project`.

### Security

- `filelock` is updated from 4.2.9 to 4.7.0 in `requirements.lock`, because of its known vulnerabilities. Run `./stop.sh && ./start.sh` to rebuild the images.
- The audit now ignores the four vulnerabilities of `orjson` 3.13.0 (PYSEC-2026-4403 to 4406), which has no fixed version yet. `audit-exceptions.txt` says why they do not apply and when that would change.
- `minimatch` is updated to 11.0.31 in the locks of the panel and of the desktop app, and `js-yaml` to 4.3.3 in the lock of the panel, because of their known vulnerabilities. Both are development tools and not part of what ships.

## [1.4.0] - 2026-12-01

The desktop app gives more control over a run and can use a key without saving it: the test command, the attempts, the time and the tokens of a run, which error to fix, and a key for one session when the secret store cannot keep one.

### Added

- The desktop app can use an Anthropic key for **this session only**: **Use this session only** checks the key with Anthropic and keeps it in the memory of the app, never in a file, until the app closes or **Stop using it** is pressed. When the system's secret store cannot keep a key (it is locked, or there is none), this is how a key is given: the main button becomes **Check and use this session**, and nothing asks the secret store, so there is no wait. The key of the session is the one the services get when they are restarted, and the services keep it until they restart without it.
- The **Fix** section of the desktop app has **Options**: the test command (for example `pytest tests/unit -x`, which also tests a fix again when it is applied), how many patches to try, and which of the errors that the tests show to fix. The system still allows only `pytest` and `python -m pytest` with arguments inside the project, and the app says so when it refuses a command. The choices are checked by the page and again by the app's main process, and a command reaches the system as one argument that no shell reads. The command and the attempts are kept for the next time.
- The **Options** of the **Fix** section also take a **time limit** for each run of the tests and a **token limit** for a search for a fix. The first reaches the system as its `--timeout` option, and the app says when the tests failed because they were stopped for taking too long. The second reaches it through its settings, so a search stops when another attempt would likely go over the budget, and the question before asking Claude says the limit. Both are kept for the next time.

### Changed

- **Stop** in the desktop app no longer restarts the test sandbox. The sandbox notices by itself that its client left (since 1.3.0), so the restart was only a safety net for images built before. It needs the images of 1.3.0 or later: `./stop.sh && ./start.sh` rebuilds them. With an older sandbox, a run that was stopped goes on there until its tests end or reach their time limit.

### Fixed

- The command line no longer prints `Could not fully remove sandbox ...` when a run of the tests is stopped. The copy belongs to the test sandbox while it runs, and the sandbox deletes it by itself when its client leaves, so there was nothing for anyone to do. A copy that this user owns and cannot remove is still a warning.

### Security

- `cross-spawn` is updated from 7.0.6 to 7.1.2 in the locks of the panel and of the desktop app, because of GHSA-ghv9-86vm-4v8m (command injection when spawning batch files on Windows). It is a dependency of the linter, so it is a development tool and not part of what ships, which the audit confirmed; the audit of both apps would have failed on it.

### Upgrading to 1.4.0

```bash
git pull
./stop.sh && ./start.sh
```

Nothing has to be converted by hand. `./start.sh` rebuilds the images, which this version needs: the desktop app no longer restarts the test sandbox when you press **Stop**, because the sandbox notices by itself that its client left, and that is in the code of its image. With an older image, a run that was stopped goes on in the sandbox until its tests end.

If you use the desktop app, Electron's program is the same as in 1.3.0: nothing to download again. A key used for this session only is never saved, so it is asked again each time the app opens; to keep a key, the secret store has to be unlocked.

### Compatibility within a team

Nodes on 1.3.0 and 1.4.0 send and read the same messages. Nothing a team shares changes: this version touches the desktop app, the lock of the linter, and one log message of the command line.

## [1.3.0] - 2026-11-24

The desktop app does the whole round without the terminal: choose the project, run its tests, look for a fix, review it and apply it. The test sandbox also stops a run when its client leaves.

### Added

- The desktop app has a **Project** section to choose the folder with the code to fix, with your system's folder dialog. The app refuses folders that cannot be a project (the root of the disk, your whole home folder, the system's folders, folders you cannot write to, paths with a colon), says what is worth knowing about the one you pick, and gives it to the services as `WORKSPACE_PATH` in the environment of the process that starts them, so `.env` is never written. If the services have another folder, the app says so and offers to restart them.
- The desktop app has a **Fix** section to run the tests of the project and look for a fix from the window, with what the system prints shown as it happens. It never changes your files: the fix found is only saved, in the data volume. Because asking Claude for a patch spends tokens, the app asks first, in its own dialog where Cancel is the default, and skips the question when the services have no key. **Stop** ends the run inside the container and frees the test sandbox.
- In the **Fix** section of the desktop app, **Review the fix** shows the saved fix, file by file, with the lines it takes out and puts in, and **Apply to my project** applies it after a confirmation in the app's own dialog, with Cancel as the default. What is applied is exactly the fix that was reviewed, and the system tests it again on a copy first and writes nothing if the tests do not pass. Changing the project forgets the saved fix.

### Changed

- `./panel.sh audit` and `./desktop.sh audit` accept documented exceptions, for the development tools only. What ships must have no advisory, and nothing can be excepted there. Any other advisory must be listed, with its reason, in `panel/audit-exceptions.txt` or `desktop/audit-exceptions.txt`, and an exception that is no longer reported is pointed out. The one that was needed, for `picomatch` (`GHSA-fc5q-39xc-vjpf`), which had no fixed version and was failing the audit of both apps, was removed when `npm audit` stopped reporting it, so none is in use today.

### Fixed

- The test sandbox no longer goes on with a run whose client left. It answers one request at a time and did not notice that the cli had gone, so after Ctrl+C in a terminal, or the Stop of the desktop app, its tests kept running until they ended or reached their time limit (300 seconds by default), the next run waited behind them, and the copy stayed in memory until `./stop.sh`. Now the sandbox watches the connection while a command runs: when the client closes it, the command and its children are killed, the copy is deleted and the next request is served. A copy that nobody used for more than two hours, such as one left by a cli that died before it sent its request, is deleted after the next request. Rebuild the images to get it (`./stop.sh && ./start.sh`).
- `./desktop.sh` no longer deletes the Electron program when the packages are reinstalled. It is kept in `desktop/.electron`, outside `node_modules`, because `npm ci` deletes `node_modules` whenever the lock changes, even for a new version number. If the app asks for another version of Electron than the one downloaded, `./desktop.sh run` says so.

### Upgrading to 1.3.0

```bash
git pull
./stop.sh && ./start.sh
```

Nothing has to be converted by hand. `./start.sh` rebuilds the images, which this version needs: the test sandbox runs the code of its image, and the fix for a run whose client left is in that code. Until it is rebuilt, the **Stop** of the desktop app still works, because it restarts the sandbox as a safety net.

If you use the desktop app, Electron's program is now kept in `desktop/.electron`, outside `node_modules`, so that reinstalling the packages cannot delete it. If `./desktop.sh run` says that the program is not downloaded, run `./desktop.sh electron` once: it asks before it downloads anything, and it is about 270 MB if it has to.

The services get the project folder chosen in the app as `WORKSPACE_PATH` in the environment of the command that starts them, as they get the key. `.env` is never written. Starting the services from a terminal without that variable gives them the folder of your `.env` again, as before.

### Compatibility within a team

Nodes on 1.2.0 and 1.3.0 send and read the same messages. Nothing a team shares changes: this version touches the desktop app, the test sandbox of one computer and the scripts that audit the packages.

## [1.2.0] - 2026-11-17

The system gets a desktop app: one window to check Docker, set the Anthropic key and use the panel, without the terminal.

### Added

- A desktop app, for Linux, with Docker: one window, maximized, with its own title bar (the window buttons on the right) and a side menu that collapses to icons, with the sections Panel and Settings. In Settings it checks Docker, takes your Anthropic key, checks it with Anthropic without spending tokens, keeps it in the system's secret store and starts the services; the panel is shown in the window itself. Saving or removing a key says clearly whether it worked: the message has a button to close it and also goes when you move to another section or start typing, so an old message never stays next to a new attempt. The state icons are drawn (a tick, a triangle, a circle with `!`, dots) and none is a cross, so they cannot be mistaken for that button. A secret store that is locked does not freeze the app. `./desktop.sh electron` downloads its program once, after asking you, and `./desktop.sh run` opens it.

### Changed

- `docker-compose.yml` passes `ANTHROPIC_API_KEY` from the environment of the command that starts the containers, so the desktop app can give the key without writing it to a file. Without that variable, the key in `.env` is used, as before. The containers are recreated the next time they start.

### Fixed

- The panel no longer moves when you change tab. The scrollbar of Overview made its content a few pixels narrower than the header and the tabs, so everything shifted sideways when changing section. The header and the tabs now stay fixed, only the content scrolls, and the space of the scrollbar is always reserved.

### Security

- The key is kept encrypted in the system's secret store, never as text. If the system has none, the app refuses to save it instead of falling back to plain text.

### Upgrading to 1.2.0

```bash
git pull
./stop.sh && ./start.sh
```

Nothing has to be converted by hand. `./start.sh` recreates the containers, because `docker-compose.yml` now passes `ANTHROPIC_API_KEY` from the environment of the command that starts them. If you export `ANTHROPIC_API_KEY` in your shell, the containers now get that value instead of the one in `.env`; with nothing exported, `.env` is used as before. Reload the panel's page once to get its fixed layout.

The desktop app is optional. To try it, you need Docker working without `sudo`:

```bash
./desktop.sh electron   # downloads Electron's program once, about 270 MB unpacked, after asking
./desktop.sh run
```

### Compatibility within a team

Nodes on 1.1.0 and 1.2.0 send and read the same messages. The desktop app only starts the services of one computer: nothing a team shares changes.

## [1.1.0] - 2026-11-16

The panel no longer only reads: it can act on this node's own data, and only from its own pages.

### Added

- The panel can act on this node's own data:
  - **Send now** sends everything waiting in the outbox.
  - **Discard** drops one fix waiting.
  - **Forget** never offers or keeps again a suggestion from the team.

  Each asks first, says what it did, and shows up in the recent activity. Applying a fix stays in the terminal: the panel never sees your project.
- `healer team --forget FIX` does the same as **Forget** from the terminal, and `healer team` shows each fix's id.

### Security

- An action must come from a page of the panel itself: its Origin, a JSON body, and the token of the panel's session. A page of another site can neither read the token nor send an action.

### Changed

- The panel's container can now write the data volume, for these actions. It still gets the code and the sandbox read only, and never sees the workspace.

### Fixed

- Two fixes for the same error waiting in the outbox no longer share one card in the panel.

### Upgrading to 1.1.0

```bash
git pull
./stop.sh && ./start.sh
docker compose --profile team up -d listener   # only if you run the team listener
```

Nothing has to be converted by hand. `./start.sh` recreates the panel's container with write access to the data volume, and the panel's page should be reloaded once: an action needs the token of the panel's session, which changes each time the panel starts.

### Compatibility within a team

Nodes on 1.0.0 and 1.1.0 send and read the same messages. What a node forgets stays on that node: the others keep offering that fix.

## [1.0.0] - 2026-11-13

The first release. It covers everything the plan commits to: its five phases and the gaps it listed. It also includes the first of its future ideas, ranking the team's fixes by success, and a local panel. Before it, the project had no version of its own, so every earlier commit counts as 0.x.

### Fix failing tests

- `healer run` runs the tests on an isolated copy, diagnoses the first error and looks for a fix until the tests pass, within a limit of attempts and tokens (`REPAIR_MAX_ATTEMPTS`, `REPAIR_MAX_TOKENS`). It tries the cheapest source first: the local cache, then the team's fixes, then Claude, who is told why the earlier patches failed. (#8, #9, #13)
- A fix is shown as a diff and written to your files only after you accept it. `--save` keeps it, to apply later with `healer apply`. (#10)
- Every patch is checked before it runs: paths inside the project, protected folders, and size limits. (#6)

### Understand the code and the error

- `healer index`, `search` and `map`: a map of the code built with Tree-sitter, searchable by meaning in Chroma, and updated only where files changed. (#1, #3)
- `healer diagnose` turns a traceback into a structured diagnosis. Its signature ignores paths, line numbers and concrete values, so the same error matches on every machine.
- `healer test` and `healer patch` run the tests on an isolated copy, with or without a patch. (#4, #6)
- `healer propose` asks Claude for one fix for one error. (#7)

### Never pay twice

- Fixes that worked are kept in a local cache and replayed for 0 tokens when the same error comes back. (#9)
- `healer savings` shows the tokens spent and saved, per day or per project, from a ledger that keeps metrics only. (#9)

### Work as a team

- With `SHARE_SOLUTIONS=true`, an applied fix is sent to the team over MQTT. It is redacted, signed with the team key (HMAC-SHA256), and carries the evidence that the tests failed before and passed after. (#11)
- `healer listen` keeps the team's fixes as suggestions and refuses forged, malformed or unsafe messages. `healer team` lists them. (#12)
- `healer run` offers them between the local cache and Claude, and tests each one in the sandbox first. (#13)
- An error keeps several fixes from the team, up to `TEAM_FIXES_PER_ERROR` (5). (#22)
- Each node tells the team which of its fixes worked there, and fixes are tried by how often they worked. (#23)
- Fixes and results the broker did not take wait in an outbox and are sent later. `healer outbox` lists them. (#20, #23)
- The bundled broker accepts only the nodes added with `./broker.sh`, each with its own password, and can use TLS. (#14, #15)

### See everything

- A local panel at http://localhost:8765, built with Next.js, TypeScript, Tailwind and shadcn, in pastel colors with a dark mode. It shows health, recent activity, savings, incidents, projects, the team's fixes and the outbox. It only reads, and only answers to this computer. (#21)
- Each run can be opened step by step from the Incidents tab. (#24)
- `./panel.sh demo` makes real events happen one at a time on a demo panel with its own data. (#21)

### Security

- Secrets are hidden before anything is sent to Claude or to the team, and before a run is kept. `healer redact` shows how. (#5)
- The tests run in a sandbox container with no network, no secrets and no access to your files. (#16)
- The containers run as your own user, with no privileges. Only the sandbox's server keeps root, with the few capabilities it needs to run each test as another user, and the tests themselves never run as root. (#17)
- Every dependency, of Python and of the panel, is pinned with its hash and audited. CI checks every pull request, and a hook checks every commit. (#18, #19, #21)

### Upgrading to 1.0.0

From any earlier commit:

```bash
git pull
./stop.sh && ./start.sh
docker compose --profile team up -d listener   # only if you run the team listener
```

- The data in the volumes is kept, and nothing has to be converted by hand:
  - An outbox written before ADR 0022 is read as it is and moved to the new tables on its first change.
  - Team suggestions stored before ADR 0021 keep working.
  - The results of the team's fixes and the history of runs start empty, and their files are created on first use.
  - Runs from before the history show no steps in the panel.
- `./stop.sh` also stops the team listener, and `./start.sh` does not start it again: hence the last command.

### Compatibility within a team

- Every node since sharing (#11) sends and reads the same fix messages (schema 1), signed with the same team key. Since #14, a node also needs its own broker password, added with `./broker.sh`.
- Nodes from before #22 keep one fix per error.
- Nodes from before #23 neither send nor receive results. Results travel on their own topic, `MQTT_TOPIC/results`, so those nodes never see one.
- A team with nodes of different versions still works; upgrading every node brings the ranking to all of them.

[Unreleased]: https://github.com/rodrigopinto30/bector/compare/v1.4.0...HEAD
[1.4.0]: https://github.com/rodrigopinto30/bector/releases/tag/v1.4.0
[1.3.0]: https://github.com/rodrigopinto30/bector/releases/tag/v1.3.0
[1.2.0]: https://github.com/rodrigopinto30/bector/releases/tag/v1.2.0
[1.1.0]: https://github.com/rodrigopinto30/bector/releases/tag/v1.1.0
[1.0.0]: https://github.com/rodrigopinto30/bector/releases/tag/v1.0.0
