# Architecture documentation

Reference documents for the software architecture: the PWA, Sync and the Self-hosted Server.
Each file brings together what the code and the ADRs have decided.

When these documents and the code disagree, the code and the ADRs win; fix the document.
The chapters 01, 03, 04, 05, 06 and 08 are on the site, for developers; the others are background kept with the code.
Domain terms are canonical in [`CONTEXT.md`](../../CONTEXT.md) and are capitalized here (Note, Body, Revision, ...).

| Document | Covers |
|---|---|
| [01-architecture.md](./01-architecture.md) | System context, frontend layering, state model, PWA shell |
| [02-use-cases.md](./02-use-cases.md) | Actors and use cases, local and with a server |
| [03-database.md](./03-database.md) | IndexedDB/Dexie schema, versions, migrations, sync metadata |
| [04-sync.md](./04-sync.md) | The sync model: Revisions, conflicts, Tombstones, Live Update, the cursor |
| [05-server.md](./05-server.md) | The server: deployment, auth, accounts, API style |
| [06-technology.md](./06-technology.md) | Every package and technology used, with rationale |
| [07-requirements.md](./07-requirements.md) | Functional + non-functional requirements with traceability to the brief |
| [08-testing.md](./08-testing.md) | Testing strategy: why the tests are shaped as they are, and what stays manual |
| [09-evaluation.md](./09-evaluation.md) | User-testing plan (DRAFT - open methodology questions) |
| [10-related-work.md](./10-related-work.md) | Research: Keep baseline, self-hosted competitors, the gap analysis |

Primary sources, in reading order for a newcomer:
`PRODUCT.md` (who it is for),
[`CONTEXT.md`](../../CONTEXT.md) (the language),
`PLAN.md` (the roadmap),
[`docs/adr/`](../adr/) (the decisions),
`DESIGN.md` (the visual contract).
`PRODUCT.md`, `PLAN.md` and `DESIGN.md` are working documents kept outside the repository.
