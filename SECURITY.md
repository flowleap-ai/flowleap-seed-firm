# Security policy

## Reporting a vulnerability

Please don't report security problems in public issues, pull requests or discussions. Report them privately through GitHub instead:

1. Open the **Security** tab of this repository.
2. Click **Report a vulnerability**.
3. Describe the problem, where it is, and the impact you expect.

Only the maintainers can see your report. We'll confirm that we received it, keep you posted while we investigate, and credit you in the published advisory if you'd like.

Please give us a reasonable amount of time to fix the problem before you disclose it.

## What's in scope

- **A real credential** anywhere in the repository or its history: a token, key or password that works. The test token in `test/` is fake on purpose.
- **Personal data that shouldn't be here**: anything beyond what the European Patent Register publishes, or a fictional user that turns out to be a real person. Use a private report for this too, so the data isn't repeated in public.
- **Code in this repository**: the loader (`index.mjs`), the scripts in `fetch/` and `check/`, the tests and the CI workflows. For example, a script that could print a credential or write outside the repository.

## What's out of scope

- The content of EPO documents and register data. They are copies of public documents. Report errors in them to the European Patent Office.
- The FlowLeap CLI and the hosted MCP server that the fetch scripts use. Report those in their own repositories.
- Reports from automated scanners with no demonstrated impact.

## Supported versions

We fix security problems on the `main` branch.
