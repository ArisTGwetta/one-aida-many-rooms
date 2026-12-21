# Aida on Sparks · start here

Local milestone, December 19, 2026. Canonical source in One-Aida-Many-Rooms-Canonical on aida-v1. Read AGENTS.md, [the intent and open boundaries](CONTRACT.md), docs/architecture/memory-contract-v1.md and docs/missions/ledger.md. Run git log -1 -- companion to identify the exact local revision. The live UI Facelift at 3b22179 is a separate reference. No publication or migration is implied.

## Meet Aida

Double-click Start-Aida.cmd on Sparks. Leave its window open during the conversation. Use the same browser profile and http://127.0.0.1:8796/companion/ to come back. Ctrl+C stops the server. Node 24 is installed. The default when the local model is present is Sparks · Qwen 3B. Offline rehearsal uses scripted replies and a separate store. Settings can switch between them. There is no model API charge on the local path.

Try an invented story, ask Aida for a twist and give her an unusual number to remember. Talk about at least four other subjects. Reload, ask for the number and inspect Recent. Expand an exchange to see the older search matches supplied to the model. They are inputs, not proof the answer is true. Search the original text if in doubt.

- Blue Permanent saves to this browser profile on this computer. Site data deletion, a private window or another browser can lose or hide it. No cloud sync, application encryption or sign-in yet. Treat this as a pilot for invented material.
- Amber Temporary can use the current room's prior understanding. Discard to drop new work. Guest has no incoming personal context, but it is not an access-control lock. Do not leave a guest unattended with an unlocked device.
- Sleep checks for unresolved reviews and closes the current working state. It is not an overnight worker. Retry save reuses the result, while Review pending asks the model to reconsider evidence. If the browser is closed before readback, a pending reply can be lost.
- Ask for help prepares an editable brief for Cody or Chatt. Including an exchange is explicit. Copying leaves a clipboard trace. Returned advice is quoted into a draft for review. No external conversation, purchase, tool action or automatic message is started.
- Room names are exact, case-sensitive keys. Open the same name again to return. Projects receive Everyday SHORT/LONG. Never use these prototype boundaries as a security control.

## Engineering handoff

The original number incident was reproducible under synthetic selective retention. It predated the original mode toggle. Do not carry that assumption into new tests. Legacy cross-branch fixture failures in Aida-evidence.md were not the canonical branch's 221-test baseline.

- mind.mjs is the authoritative pilot session and review logic. store.mjs includes the browser store and a simulation-tested Drive adapter that is not connected to the UI. The adapter uses conditional readback but does not yet solve simultaneous first-file creation, scale or offline synchronization. Do not connect it to real data without those gates.
- The server accepts only loopback requests, serves an explicit allowlist and keeps model credentials off the page. sparks.mjs starts a private portable llama.cpp child with an ephemeral access key and disabled prompt cache. Local generation and review run sequentially. The structured provider adapter supports separately configured Ollama or an explicitly selected server-side OpenAI model. Hosted calls can cost money and have separate retention rules. No hosted request was used here.
- Browser ES modules preserve the existing no-build workflow. contracts.ts describes the boundaries. This is not a full TypeScript conversion. The face receives a phase only. Presentation tone is illustrative, not inferred emotion.
- Local installation outside Git under %USERPROFILE%/AppData/Local/Aida/SparksModel. Qwen/Qwen2.5-3B-Instruct-GGUF revision 7dabda4d13d513e3e842b20f0d435c732f172cbe, qwen2.5-3b-instruct-q4_k_m.gguf stored as beacon.gguf, SHA256 626b4a6678b86442240e33df819e00132d3ba7dddfe1cdc4fbb18e0a9615c62d. ggml-org/llama.cpp release b13526 Windows CPU x64 zip SHA256 143ba3c139075cff930f65b2a8a042e4fdfbb1494df7d594e785d2d8a5477be2, extracted to llama-b13526. No weights, keys, chats or third-party binaries belong in Git. Consult upstream licenses before redistribution.
- From the canonical root, run node --test companion/*.test.mjs for fast checks and node --test for the entire repository. To rerun local-model acceptance with synthetic data only, set AIDA_PLAYWRIGHT to the installed Playwright module directory and run node companion/verify-local.cjs. On Sparks the bundled module lives under %USERPROFILE%/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright. Requires Chrome. No paid models. Inspect answers as well as exit status.

## What passed and what did not

The first local JSON-only design repeated an earlier answer and produced Null. It was replaced. A small-model run answered seven plus five with 22. Another answered 12. This is a model limitation. Do not trust it blindly for technical judgment. A later local Chrome run on a narrow viewport confirmed exact number recovery after four intervening turns, a reload, older-match inspection, Sleep and Wake, and absence of a discarded Temporary marker in the recovered log. The local model repeated the prior Permanent beacon when asked about a distinct temporary submarine, illustrating that Temporary receives incoming context. No iPhone or real Drive test. Synthetic tests cover a failed LONG review, source coverage, retry, conflicts and all transfer choices. No human product acceptance yet.

## Next work, in order

1. Verify fresh-chat recovery from these records. Test comprehension, original evidence and corrections over longer realistic conversations. Keep the model replaceable. Handle unknown provider outcomes and browser termination during generation. Harden guest access and ensure shared device privacy before real use.
2. Design the shared Drive record initialization, paging and conflict strategy using synthetic records. Decide how an authenticated phone obtains a reply when Sparks sleeps. Do not expose the desktop server. Keep static Pages and Drive, with scheduled reflection on Sparks, as the preferred low-cost direction. No new hosting, scheduled task, real data, paid call or publishing without appropriate authorization.
3. Close cross-device acceptance before migrating tools. Add permissioned skills, receipts, locked Post-its, Snail, Glasses, reflection and separately scoped Felicity according to CONTRACT.md. Preserve existing accepted routes. When authorized only CANDIDATE is eligible for publication.
4. Keep Francisco above the loop. Report evidence, unresolved cases and decisions needed. Never present a fixture test as a live result or a live result as his acceptance.

## Foundation 001 · isolated community rehearsal

From the repository root run node companion/build-community.mjs PATH_TO_NEW_HTML then open that file offline. With AIDA_PLAYWRIGHT configured as above, run node companion/verify-community.cjs PATH_TO_NEW_HTML. This uses fictional rooms and lookups. No production server routes, model or Drive. Room activity resets on refresh. It is a routing exercise, never an access control boundary.

## Foundation 002 · mobile Room keys
Run node companion/build-mobile.mjs NEW_HTML_PATH from the root. With AIDA_PLAYWRIGHT set as above, run node companion/verify-mobile.cjs NEW_HTML_PATH. Use only fictional numeric beacons. The offline HTML includes selected owned browser functions, no real catalog, Drive identifiers, API credentials or live transports. Requires browser support for script modules, IndexedDB, crypto and gzip decompression. Local file handling varies on phones. Test under an approved HTTPS origin before mobile acceptance.

The browser uses new mobile-test-aida and mobile-test-felicity namespaces. The switch is a demonstration, not a login. A tab reload restores local records. Sleep here only closes the pilot session. The independent Node test in mobile-scope.test.mjs exercises the earlier Sleep proposal engine with synthetic journal, provider and partitioned in-memory queues.

## Foundation 003 · mobile Home

Build with node companion/foundation/build.mjs NEW_OUTPUT_DIRECTORY. Test with AIDA_PLAYWRIGHT configured as above and node companion/foundation/verify.cjs NEW_OUTPUT_DIRECTORY. A third argument such as ?v=BUILD runs the same tests on the public page in a clean browser. Only use synthetic PIN fixtures in automation. The served build expects ../portraits/ beside its directory.

Steps 01–06. M1 separates people by local DB or private lab folder, then room. M2–M5 use explicit short test notes. M6 adapts Drive to the existing conditional storage contract. M7 is disconnected. M8 uses actual browser functions on sample data. M9 reuses Aida portraits and a Felicity monogram. M10 only hands off.

Google sign-in is opt-in, inherits the lab binding from OAuth continuity 9da204c and requests the same scopes. Only use the registered secondary test account. Create each missing folder once on one device. Disconnect to forget the access token in the page. Local and cloud histories stay distinct. No scheduled work or cleanup. Never assume a missing folder proves first use. Duplicate folders fail closed. Simulated conditional updates require an exposed strong ETag. Check actual Drive behavior before accepting a correction. A missing tag blocks replacement. Simultaneous initialization, account allowlisting, offline synchronization and large histories remain open.

The route checker is a standalone offline download with no network, storage or provider use. It assembles the private route transiently for a format check. No real route, fragment or key belongs in the repo or published assets. Never treat a three-digit selection as encryption. Do not migrate private records or provider credentials through this rehearsal.
