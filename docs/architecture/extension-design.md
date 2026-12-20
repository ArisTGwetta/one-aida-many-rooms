# How Aida gains a capability
Architecture proposal · 20 December 2026 · applies to the companion pilot

**Recommendation.** Keep a modular application using the existing browser ES modules, typed interfaces and Node tests. Use a common catalog format with distinct contracts for each kind of extension. Keep policy, lifecycle and storage in the host. Start by adapting one existing capability in isolation. No runtime adoption implied.

## Map changes to a day with Aida

01 Wake · 02 Home · 03 work · 04 review · 05 switch · 06 resume · 07 reflection.
M numbers refer to companion/MODULES.md. Steps identify behavior to verify, not permission to run.

| Addition | Steps | Owners | Input → output | Acceptance example |
|---|---|---|---|---|
| Skill, e.g. Snail | 02,03,04 | M8,M1,M2 | Authorized query → matching recorded locations and scoped outcome | Disable the adapter. Remove it from callable options and reject stale calls. No invented results. |
| Face | 02,03,05 | M9 | Phase and display preferences → rendered expression | Swap faces mid-session. No new history access, model calls, writes or lost function if an asset fails. |
| Persona, e.g. Felicity | 01,02,03,05,06 | M1,M6,M7 | Explicit identity choice and permitted state → scoped session | Separate continuity, projects, Post-its and protocols. Never inherit owner history merely by selecting a face. |
| Project, e.g. San Gabriel | 02,03,04,05,06 | M1–M6 | Stable project ID and allowed Home context → local state and optional approved exit receipt | Reopen exact version. No neighboring project data. Creating another ordinary project takes data only. |
| Memory evaluator | 04,05,06 | M2–M7 | Prior views and scoped evidence → sourced SHORT then LONG proposals | Preserve sword sequence and reject unsupported LONG. New evaluator cannot skip review or write directly. |
| Provider | 01,03,04 | M7,M1,M5 | Bounded permitted request → reply or proposal | Keep identity and evidence. No silent fallback, spending or disclosure. |
| Sleep advisor | 07,06 | M10,M1,M5 | Eligible evidence and revision → attributed findings | Skip discarded sessions. Reject stale writes. Never imply unperformed work. |

## One registration, several views

1. An owner supplies a stable ID, kind, version, title, purpose, step IDs, module IDs, compatible contract version, required resources, allowed scopes, permissions, effects, output policy and test examples. Menus, discovery and change reports derive from these records. Check duplicate IDs, unknown steps and incompatible versions before activation.
2. The host resolves a trusted implementation key. Approved code can live in a bundled browser module, an authenticated Sparks adapter or an authorized provider adapter. Ordinary projects and personas are validated configuration with independent state keys. Never execute paths, URLs or instructions supplied by a model, memory or project record.
3. Filter by audience before discovery. Distinguish known, configured, ready, needs consent, offline and unavailable. Display only appropriate entries in each menu. The model gets compact discovery and the chosen interface on demand. A face or persona is never automatically a callable skill.
4. Recheck access, readiness, cost and arguments on use. Pass only the allowed payload. Validate the result, including failure or unknown outcome. Apply kind-specific effects. A skill may produce a scoped receipt. A facial expression produces no memory write. The host owns handoffs and persistence. An interface alone does not isolate untrusted code.
5. Disable or roll back by selecting a previous compatible implementation. Preserve the stable data identity. A storage change requires separate migration, compatibility and recovery tests before rollout.

**Change record for every addition** — ID/version · step(s) · M owner and affected consumers · contract and adapter · access and output policy · failure behavior · regression evidence · rollback. A new kind or permission is an architecture change. A routine instance should not require edits to the conversation engine.

## Alternatives evaluated

| Approach | Benefit | Cost and decision |
|---|---|---|
| Continue direct wiring | Few abstractions | Pilot face and asset list already span app.mjs, view.mjs and server.mjs. Repeated manual edits risk divergence. Keep only as migration baseline. |
| Typed catalog and trusted adapters | Matches current stack and supports incremental replacement | Requires explicit validators and lifecycle tests. Recommended now. |
| Independent services for every module | Independent deployment and strong isolation when configured | Adds authentication, latency, availability and version coordination even for simple local changes. Reserve for actual remote or isolation requirements. |

## First proof before wider migration

At 7404ee6 the earlier root skill-registry.mjs supports versioned dispatch, input and result checks, authorization and bounded composition. It imports memory-bridge.mjs. Reuse tested behavior without connecting a second memory system. The pilot has a phase-only Presenter interface and a fixed local asset allowlist. Keep those protections.

A synthetic probe passed an available descriptor to an empty registry. The available list included it, while dispatch rejected it. This demonstrates a discrepancy in that API, not the cause of Qwen’s invented menu. Run the companion discovery test in strict mode as described in companion/MODULES.md.

1. Use a synthetic Snail catalog. Register, find, invoke, revoke and replace one lookup with no real Drive access. Test unknown versions, stale menus, missing implementations, malformed results and scope leaks.
2. Add a second face using the same discovery conventions and a different contract. Verify that changing the face cannot change skills or memory. Then create two projects from configuration and prove isolated recovery.
3. Compare diffs. If a routine addition still requires changes to prompts, the Director, persistence or unrelated menus, identify the missing boundary before migrating more features. Run the complete day and retain previous acceptance cases.
