# 0035. Stop no longer restarts the test sandbox

## Context

After **Stop** ended a run, the app restarted the test sandbox (ADR 0028). The sandbox did not notice that its client had left, so it went on with its copy until the tests ended, and the next run waited behind it. ADR 0031 fixed the sandbox: while a command runs it watches the connection, and when the client closes it the command is killed, the copy is deleted and the next request is served. ADR 0031 kept the restart, because a sandbox built before that change would still need it, and said it could be dropped once everyone had rebuilt.

## Decision

- **The app does not restart the sandbox.** A run that is stopped, or that took too long, is ended in the cli container as before, with the signal of Ctrl+C, and nothing is done to the sandbox. The message of a stopped run no longer has a variant for a sandbox that could not be freed.
- **This needs the images of version 1.3.0 or later.** The sandbox runs the code of its image, so it is a rebuild: `./stop.sh && ./start.sh`. The changelog says so under *Changed* and under *Upgrading*. With an older sandbox, a stopped run goes on there until its tests end or reach their limit, which is 300 seconds by default.
- **Nothing else changes.** The services still cannot be stopped or recreated from the app during a run, and applying a fix still cannot be stopped.

## Consequences

- **Stop** does one thing less, and nothing that was running in the sandbox for another reason is cut.
- Someone who updates the code of the app and not the images has the old behavior without the safety net. It is one command to fix, and the release notes say it.
- Measured with the real sandbox, from the image that the person who built this runs, in an isolated Compose project with its own containers, volumes and ports (the real services were not touched): with a test that sleeps 60 seconds, Stop returned in 0.1 seconds, the sandbox had no `pytest` and no copy a second later, its start time did not change, which shows that it was not restarted, the app made no call that mentioned the sandbox, and the next run was served at once, in 4.2 seconds with its own 1.4 seconds of tests. 478 tests pass.
- Not measured: a sandbox built before 1.3.0, where the consequence above would show.
