# Aida module register
20 December 2026 · first baseline · companion pilot

Read with docs/architecture/aida-target.md. These are responsibility boundaries. Several still share files. A planned boundary gives no assurance of runtime isolation. Never infer mobile parity from pilot tests.

## How to change a module

1. Identify affected IDs, inputs, outputs, consumers and permissions before editing. If a shared type, prompt, storage format or scope rule changes, identify every affected caller and add compatibility, migration and rollback checks first.
2. Record the decision and a failing example. Preserve accepted cases. When replacing a test, record which successor still proves the old guarantee. A known gap stays visible until fixed.
3. Run the focused checks, adjacent consumers and full suite. Reopen from storage when behavior depends on persistence. Report simulations, provider observations, device runs and Francisco’s acceptance separately.
4. Update this register, the target when intent changes, and the ledger with evidence and open gaps. Checkpoint the scoped diff. Never promote on counts alone.

## Ownership and proof

| ID and owner | Contract and consumers | Current location and evidence |
|---|---|---|
| M1 Identity and compartments | Role, room and mode determine eligible input, lifetime and exports for every caller. No implicit sharing. | mind.mjs and app.mjs. Guest, Privacy and Rias fixtures. Speaker confusion and live shared-device protection open. |
| M2 Evidence and retrieval | Eligible originals → scoped RECENT, matches and pending evidence for chat and review. Preserve source order. | mind.mjs context/find. Number fixture proves lookup despite empty SHORT. RECENT+ and bounded relevance open in pilot. |
| M3 SHORT | Prior SHORT and M2 → current story, exact details and unresolved work for M4 and chat. May evolve without LONG changing. | Shared Review in contracts.ts, provider.mjs and sparks.mjs. Sword fixture proves persistence of supplied summaries. Actual model composition and San Gabriel save-status test open. |
| M4 LONG | Consider every M3 result before displacement. Require evidence through SHORT for new conversational claims. | Same joint review. Gandalf fixture covers incomplete proposals. Number bypass reproduced, strict check fails. No independent evaluator yet. |
| M5 Steward | Validate proposals, permissions, sources and revision before advancing both views and cursor. Never confuse coverage with comprehension. | mind.mjs applyReview/commit. Invalid-source and retry fixtures. M4 enforcement open. |
| M6 Storage | RoomStorage read and conditional write → verified recovery for M5. No inference, scope expansion or silent overwrite. | store.mjs. Recovery and Drive simulations. Concurrent initialization and live multi-device recovery open. |
| M7 Intelligence and context | Authorized compact input → attributed reply and proposals. No tool execution authority. Replace providers behind Model. | provider.mjs, sparks.mjs, server.mjs. Pilot local observations only for number incident. ChatGPT default target, context budget and provider parity open. |
| M8 Skills and receipts | Filter catalog by scope and availability. Execute through authorized adapters. Return scoped outcomes to M2. | Pilot registry open. Preserve earlier Glasses, Snail Mini and Library cabinets at 3b22179. Require disabled-tool, locked-note and actual mobile checks before migration. |
| M9 Presentation | Render approved views. Face receives phase only. Changing expression cannot change memory. | app.mjs and view.mjs. Face replacement fixture. Full phone acceptance open. |
| M10 Sleep and reflection | Reconcile authorized evidence after Awake. Advisory output returns through M5. No new authority. | mind.mjs handoff only. Independent Crawler, Diary, Librarian, Socrates, Council and Planner remain planned. |

## Verification on Sparks

Run from the canonical root in PowerShell. Tests use synthetic data. The strict command below covers the two new examples only.

~~~powershell
node --test companion/modules.test.mjs
node --test
$env:AIDA_STRICT_TARGETS = "1"
try { node --test companion/modules.test.mjs } finally { Remove-Item Env:AIDA_STRICT_TARGETS }
~~~

The ordinary suite flags the M4 gap as TODO. Strict mode must fail until the unsupported claim is blocked. Once fixed, remove the TODO and keep the assertion permanently. Verify with a deliberately broken provider as well as valid SHORT-only and SHORT-to-LONG updates. No test here proves a model understands the story.

## Cross-module acceptance · Wake to next Wake

Use docs/architecture/aida-experience.md as the integrated scenario. M1/M6/M7 own authorized startup, M2–M5 own the active review, M8 supplies scoped results, M1/M5/M6 govern handoff, M9 shows verified status and M10 revisits only eligible evidence. Test both project switching and Temporary disposal through the entire path. Open, no integrated pass claimed.

## Extension changes

Use docs/architecture/extension-design.md for the proposed registration contract and step-to-module map. Log flow steps, module owners, affected consumers, inputs, outputs, authority, tests and rollback for each addition. The earlier registry discovery probe is separate from the pilot. Run node --test companion/discovery.test.mjs with AIDA_STRICT_TARGETS=1 to expose the missing-binding gap. When adopting an adapter, exercise its actual callable menu instead of weakening the assertion.

## M9 · Presentation across steps 01–06

See docs/architecture/aida-experience.md. M1 owns session and audience, M8 the authorized result, M9 the preview. Host must clear on revocation, exit or Sleep. companion/worktable.mjs is a detached text-only experiment with a per-session callback. It trusts the host to bind the right authorized task. No live wiring. Affect, expression selection, voice, shortcuts and editing are separate open contracts.

## Foundation 001 · community rehearsal

One Aida across her rooms, within a community of distinct identities. Each person owns her support context, including future separate Librarian and Socrates histories and permissions. Sharing implementation never implies sharing records. Separate advisors remain unimplemented.

Steps 02–05, M1/M8/M9. community.mjs and community.template.html isolate settings and counts by person and room object in one page. Only registered, permitted bindings appear. discovery.test.mjs now exercises the pilot hub, superseding the historical M8 TODO above. Earlier app registry remains unchanged. No general authorization boundary or durable identity keys yet. Before real use test authenticated identity, scoped persistence, actual presentation adapters and host permission revocation.

## Mobile-first acceptance · Foundation 002

Mark a skill phone-ready only after actual device verification. For steps 01–07 test phone access with Sparks unavailable, including authorization, expiry, failure and recovery. Keep private outputs out of model inputs unless separately authorized. Do not advertise local paths as remotely openable documents.

| Capability | Browser work | Dependency for real use |
|---|---|---|
| Snail Mini | Decode gzip and search title, alias or path | Authorized current catalog accessible from phone. A recorded location does not prove file access. |
| Uncle Chatt | Prepare editable question without history by default | Sending needs an approved transport and explicit consent. |
| Glasses | Local image preparation | PDF assets, phone memory limits and authorized model analysis require separate checks. |
| Sleep | Handoff while Awake | Later work needs separately scoped evidence and destination storage on Sparks. Never mix legacy aida/diary labels in a shared queue. |
| Home continuity | Private rehearsal stores per identity | Authenticated identity binding and shared storage still open. |

Verify exchanged secrets in both directions. Inspect actual supplied evidence, SHORT, LONG, stored runs, proposals, room changes, temporary discard, caches, and recovered context. Keep real secrets out of tests. Physical device, shared authority, scheduled runs, proposal adoption and advisor isolation remain open.

## Foundation 003 checkpoint

Shared change in mind.mjs rejects changed LONG with unchanged SHORT. The former M4 TODO is now a required test. This blocks the observed bypass only. Full claim attribution and independent evaluation remain open. Two new IndexedDB test namespaces avoid mixing earlier rehearsals. Verify M1 through M9 using foundation/verify.cjs and cloud.test.mjs. Frozen identity.mjs is from the existing OAuth continuity lab. Preserve its original deployment. Conditional replacement has no unconditional fallback. No live personal material.

### M6 Foundation 03B
The mobile lab now adds linked revisions instead of replacing a Drive file. Old clients cannot resolve multiple records. Use 03B on both devices. Each revision includes the entire bounded rehearsal record. Refuse incomplete listings and forked histories. Small synthetic trials only, no compaction or automatic conflict resolution. Verify readback, stale-writer rejection and cross-device correction. See cloud.test.mjs.

### M7 · Optional participant prompt builder (proposed)
Steps 02–05. M1/M5 enforce audience and source access before and after M7 selection. M8 exposes authorized retrieval options. M10 preserves participant boundaries. See living target revision 5 for contract and open tests. Ordinary turns require no extra model call.

### M2/M7 · Recall and research
Living target revision 6. M7 assesses in-context evidence, M2 supplies scoped pointers, M10 follows authorized dated evidence and M8 handles separately authorized external investigation. M1/M5 enforce audience, source and retention throughout. Proposed behavior, no extra mandatory model calls.

### Search our memories · steps 02–07
M8 exposes one search skill. M2 retrieves evidence, M7 evaluates sufficiency, M3/M4 supply views, M5/M6 preserve authorized version history and M10 provides dated Diary access. M1 limits every stage. Contract 1.7, target revision 7. Design only.

### Foundation 004/005 · target revision 8
M7 emits structured results. M9 consumes scoped presentation cues. M8 resolves capability-specific operations and participant options behind stable entry points. M5 gates side effects. M10 exchanges versioned handoffs with Awake. Proposed interfaces, no runtime change.

### M2/M5/M6/M10 · complete evidence and handoff
Target revision 9 separates bounded prompt, full permitted journal, pinned session close, per-reviewer progress and delivery. 03E room records retain original notes but do not implement the complete archive or asynchronous protocol.

### M2/M6/M10 · overnight review
Target revision 10. Keep event origin and session checkpoints across a single scoped overnight review period. Cadence is proposed, no task installed.

### Revision 11 · Return and review

Foundation returning.mjs accepts elapsed milliseconds and returns optional scripted display text. Aida Home uses its own last recorded exchange as a proxy on entry. Clear on switch. Keep out of logs and prompts. Future session timing, sourced Sleep suggestions and time-aware fact review follow target revision 11. Test repeated snapshots, historical changes, stale preferences and scope boundaries before enabling longitudinal review.

### M8 · Inherited skills and rooms

See [Awake catalog](../docs/architecture/awake-catalog.md) for Post-its, Remember, Snail, Theater and Uncle Chatt. Design inventory only. Preserve the shared cabinet and Theater PIN dependency.

### Awake 01 · local rehearsal

[Contract, limitations and rollback](awake/README.md). M6 adds only the awake01 namespace. M8 calculator and M9 Worktable use explicit controls. M7 remains scripted. Test core.test.mjs and verify.cjs in companion/awake.

### Awake 03 · room review history

M2–M4/M6/M7/M9. [Rehearsal and recovery](awake/README.md). AwakeMind adds optional evolution snapshots to local reviews. Consumers are the room drawer and synthetic tests only. Keep Home out of child review and child state out of Home. Run awake/evolution.test.mjs, awake/verify.cjs and optional awake/probe.mjs from companion paths. Sparks local review guidance defaults to empty. No change to ordinary provider selection.

### Awake 04 · opt-in local Phi-4

M1/M6 separate awake04. M7 loopback adapter and review trace. M3/M4 check first project objective against user evidence alone when SHORT changes with empty LONG. M8 calculator scoped to two integers and operation. M9 drawer and explicit handoff. See [run, verification and rollback](awake/README.md). Check connected.test.mjs, verify04.cjs, offline verify.cjs and Foundation. No remote device or live personal acceptance.

### Awake 05 · local keypad and closing checkpoint

M1, M6, M7, M9, M10. See [entry, boundaries and rollback](awake/README.md). Keep route selection separate from credential assembly, and separate local stores across identities and demo/live. Test verify05.cjs and existing mobile cases. The closing checkpoint is local evidence, not a completed Sleep run.
