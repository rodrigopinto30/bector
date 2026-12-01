# 0034. The time limit and the token limit of a run

## Context

ADR 0032 let the user choose the test command, the attempts and the error, and left the time and the cost of a run as "not done". A search for a fix can spend tokens until the limits of the system stop it, and a test that never ends holds the sandbox until its own limit, 300 seconds by default. Both limits exist in the system and were out of reach from the app.

## Decision

- **Two more options in the Options card:** **Time limit (seconds)**, a whole number from 1 to 3600, and **Token limit**, a whole number from 1000 to 1000000. Empty means the system's own, as for the others. The ranges are the system's: the sandbox does not take a request over an hour, and a limit below a thousand tokens could not hold one answer.
- **The time limit is an option of the three commands.** It is given as `--timeout N` to `healer test`, to `healer run` (for each run of the tests it makes) and to `healer apply` (the run that tests the fix again). The tests that end by being stopped print `result     timed out in 1.0s`; the app recognizes that line, at the start of a line and with its exact spacing, and then says that the tests did not end within their time limit instead of only saying that they failed.
- **The token limit is the system's setting, not an option.** `healer run` has no option for it: it reads `REPAIR_MAX_TOKENS` from its settings, which come from its environment. The app gives it to the program of the search, and only to it, with `docker compose exec -e REPAIR_MAX_TOKENS=...`, as it already gives `PYTHONUNBUFFERED`. It is a number written by the main process after the page's value was checked, never text of the page.
- **The question says it.** With either choice made, the question before asking Claude names the limits, for example `up to 2 attempts and 20000 tokens`, and says `the attempt limit in its settings` or `the token limit in its settings` for what was left empty. With neither, it says what it said before.
- **The rules are written where the others are:** in `shared/options.ts` for the main process and copied into the page, with the test that passes a table of choices through both and requires the same answer and message. The two limits, like the command and the attempts, are kept for the next time.

## Consequences

- Someone can bound the cost of a search, and keep a test that never ends from holding the sandbox, without a terminal.
- The system's own limits stay as they were for anyone who does not choose: nothing is set unless the user types it.
- Measured with the real system and the real app (Electron 45.3.2, Ubuntu with GNOME), in an isolated Compose project with its own containers, volumes and ports, and a fake Anthropic API on this computer, so no token was spent and no real key was used:
  - With a test that sleeps 30 seconds, `--timeout 1` ended it with `result     timed out in 1.0s`, and the app said that the tests were stopped for taking too long.
  - A search with the token limit set to 1000 printed `limits     3 attempts, 1000 tokens`. With a fake API whose patches never work and cost 700 tokens, it made 1 request and said `not fixed: 700 of 1000 tokens spent; another attempt would likely go over the budget`; without the limit, it made 3 requests, 2100 tokens in all.
  - 14 checks of the real window: both fields with their ranges and their help, each value just beyond a range refused and told next to the options with nothing asked of the system, the tests stopped by the time limit with the system's own line in the log, both fields locked while something runs, the question naming the tokens, and both limits back after reloading the window.
  - 480 tests pass, and seven changes that break a rule on purpose were each caught by a test: never giving the time limit, never giving the token limit, giving it to every run, applying without the time limit, taking a line that only looks like a timeout for one, accepting 999 tokens and accepting a time limit of 3601.
- Not measured: a real answer from Claude, and the native dialogs, as in the earlier steps.
