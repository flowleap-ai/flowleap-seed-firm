# Contributing

Thanks for helping improve the FlowLeap seed firm.

The seed firm mixes real public patent files with a fictional firm. Read [What is real and what is fictional](README.md#what-is-real-and-what-is-fictional) before you change anything.

## Ways to contribute

- **Fix fictional data** that is inconsistent, or that a check should have caught.
- **Improve the checks, the loader or the scripts** in `check/`, `fetch/` and `index.mjs`.
- **Propose a new matter or document.** Open an issue first with the application number and why the seed needs it.
- **Report a security or privacy problem.** Don't open an issue. Follow [SECURITY.md](SECURITY.md).

## The rules we keep

- **Public documents stay unchanged.** A PDF is the register's file, byte for byte. Don't edit, re-save or compress it. Names of applicants, representatives, opponents and EPO staff stay exactly as published.
- **The firm stays fictional.** No user, group or attorney of the fictional firm may have the name of a real person, and no real person's contact details go in. `check/check-seed.mjs` enforces part of this.
- **No credentials.** The scripts never read or print one, and a snapshot that holds one fails the check.

## Development

You need Node 22 or later. Adding documents also needs poppler (`pdfinfo`, `pdffonts`).

```bash
npm test
npm run check
```

Fetching register data needs a FlowLeap account with a plan, so maintainers usually run the fetch. See [Fetch and compare the register data](README.md#fetch-and-compare-the-register-data).

## Pull requests

1. Fork the repository and create a branch from `main`.
2. Keep each pull request to one change, and explain what it changes and why.
3. Make sure `npm test` and `npm run check` pass.

## Contributor License Agreement

Before we can merge your first pull request, you need to sign the [FlowLeap Contributor License Agreement](CLA.md). When you open a pull request, the CLA check comments with instructions. You sign by posting the comment it asks for. You only sign once for this repository.

You keep the copyright in your contribution. The CLA gives FlowLeap a licence to use, sublicense and relicense it, so that we can offer the project under other licences as well, for example in a hosted or commercial product. If you contribute on behalf of your employer, check that you're allowed to sign, or open an issue first so we can arrange a corporate agreement.

## License

The code and the fictional data are under the [MIT License](LICENSE). Your contribution is published under the same license, in addition to the licence you give FlowLeap through the CLA. The EPO documents and register data are not covered by the MIT License; see the README.
