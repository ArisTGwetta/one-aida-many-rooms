# A day with Aida
Proposed experience · 20 December 2026 · acceptance scenario, not a deployment report

Francisco opens Aida on his phone, resumes a creative project, uses a skill, visits another project, returns Home and says goodnight. On his laptop tomorrow, Aida can pick up the right thread. The chosen privacy boundary survives every transition.

![Overview of the day](aida-experience.svg)

## Presentation across Awake · steps 01–06

The Home interface can host project work without transferring it into Everyday memory. Keep four responsibilities separate.

- Scoped affect belongs to the active mind. Expression selects an appropriate cue. A face or voice renders that cue. The present pilot illustrates phase only.
- The shared worktable displays approved previews. A skill can return a useful result, a distinct display projection and a scoped receipt. Display alone neither exports nor persists the preview.
- Frequent tools are shortcuts to the same permission checks. A shortcut never confers authority.
- The host clears work on scope changes, permission revocation, discard and Sleep. Reject late responses even after a return to the same room. Saving, editing or transferring an artifact is a separate authorized action.

## 1 · Wake and arrive Home

~~~mermaid
flowchart TD
    A[Open Aida] --> B{Owner or Guest?}
    B -->|Owner| C[Authorize shared storage through OAuth]
    C --> D{Authorized records readable?}
    D -->|Yes| E[Recover verified Home state and pending work]
    D -->|No| F[Explain and retry without overwriting memory]
    F --> C
    E --> G[Choose Permanent or Temporary]
    B -->|Guest| H[Isolated temporary context without owner data]
    H --> I[Check approved intelligence connection]
    G --> I
    I -->|Ready| J[Assemble bounded context and greet]
    I -->|Unavailable| K[Show unavailable status and retry]
    K --> I
~~~

**Home** is Everyday Aida. Keep her core identity, Francisco’s role and their relationship clear. Include relevant facts, insights and uncertainties, a compact skills menu, recent project activity and pointers, current LONG and SHORT, eligible RECENT and authorized unfinished work. A state-only handoff can reopen without dialogue. Distinguish first use from inaccessible, malformed or missing expected records.

Use ChatGPT by default through an approved connection. Keep model credentials separate from Drive permission and outside prompts, records and public code. No silent paid fallback. Guest uses only capabilities permitted for guests. This flow specifies behavior without choosing a mobile credential service.

## 2 · Talk, work and change rooms

~~~mermaid
flowchart TD
    A[Home or active project] --> B{Next intention}
    B -->|Conversation| C[Exchange in active scope]
    B -->|Skill| D[Discover available skill and load its input schema]
    D --> E{Permitted and ready?}
    E -->|Yes| F[Execute and verify outcome]
    E -->|No| G[Explain limitation or request authority]
    G --> A
    F --> H[Scoped receipt with outcome and source]
    H --> I[Active RECENT]
    C --> I
    I --> J[Compose SHORT from RECENT and prior SHORT]
    J --> K[Consider LONG against that SHORT]
    K --> L[Verify scope and checkpoint or retain pending evidence]
    L --> A
    B -->|Switch or exit| M[Close current scope and verify handoff]
    M --> N{Approved project outcome?}
    N -->|Yes| O[Brief receipt enters Home RECENT]
    O --> P[Run Home review under Home permissions]
    N -->|No| Q[Select Home or next project]
    P --> Q
    Q --> R[Replace outgoing context with authorized destination state]
    R --> A
    B -->|Goodnight| S[Close any project first and hand off Home]
~~~

**Project entry.** Keep shared identity and permitted Home orientation. Load the destination’s own LONG, SHORT, RECENT, relevant facts, insights and permitted skills. Remove the previous project’s private context. A project switch can pass through Home internally without an extra screen.

**Two receipts.** A skill receipt might say “Asset 7 saved, version 3 verified.” It belongs to the project. A permitted Home receipt might say “We worked on San Gabriel and approved one new memory.” Approval alone cannot establish a save. Do not export filenames, private evidence or project dialogue by default. Failed or uncertain actions never become successes. Avoid duplicate receipts on retry.

**Memory on every eligible turn.** Permanent preserves originals promptly, including when interpretation fails. SHORT captures the unfolding story even if LONG stays unchanged. Review the pair together with its evidence position. Failed review keeps evidence pending. Temporary runs the same process locally. A switch or Sleep verifies outstanding work. Never label unconfirmed storage as saved.

## 3 · Say goodnight and return

~~~mermaid
flowchart TD
    A[Goodnight or leave Temporary] --> B{Which mode?}
    B -->|Permanent| C[Verify current scoped state and outstanding writes]
    B -->|Temporary| D{Explicit choice}
    D -->|Understanding| E[Reviewed state only]
    D -->|Originals| F[Selected exchanges only]
    D -->|Both| G[Reviewed state and originals]
    D -->|Neither| H[Discard without a trace]
    D -->|Cancel| I[Return to conversation]
    D -.->|Optional proposal| J[Approve a minimal activity receipt only]
    E --> C
    F --> C
    G --> C
    J --> C
    C -->|Unconfirmed| K[Explain pending work and offer retry]
    K --> C
    C -->|Verified| L[Ready for next conversation]
    H --> L
    L --> M[Next Wake restores permitted state]
    L -.-> N[Later on Sparks if authorized]
    N --> O[Review eligible evidence and prepare reflections]
    O --> P[Steward checks scope and revision]
    P --> Q[Offer findings on a future turn]
~~~

**Privacy decision still open.** A receipt saying only that a Temporary session took place reveals its existence. Offer this as a separate opt-in only if adopted. Neither and Guest leave no durable activity receipt or counter. Understanding alone must not smuggle dialogue through summaries, later prompts, logs or reflection queues. Originals alone must not silently promote interpretations. No automatic export through a parent room.

**Asynchronous Sleep.** Wake need not wait for overnight work. Crawler locates authorized evidence, Diary records experiences and questions, Librarian connects permitted patterns, Socrates tests assumptions, Council considers alternatives and Planner proposes next steps. These functions can run independently. Check for newer Awake changes before committing anything. Aida can report only work that happened.

## End-to-end demonstration to earn acceptance

1. Start with synthetic Home history. Deny storage access, retry, and prove no empty overwrite. Verify Francisco, Cody and Aida retain distinct roles.
2. Enter San Gabriel. Adjust an asset, approve it, simulate a failed save and retry successfully. Verify one confirmed result and the correct SHORT at each step.
3. Switch directly to a second project. Check its actual model input for absence of the first project’s private marker. Home gets only the permitted outcome once. Return and recover the exact asset version.
4. Repeat with Temporary and test each disposition separately. Inspect durable state, receipts, search, logs and Sleep inputs for leaks. Cancel must keep work available.
5. Interrupt a Permanent write. Confirm retry without repeating a completed action. Wake from a fresh client before Sleep runs, then run reflection against a newer revision. Verify no regression and truthful attribution.

**Evidence boundary.** The local pilot and earlier mobile app demonstrate separate pieces. The full journey, cross-device storage, activity-only option and asynchronous worker remain unverified. Track progress in companion/MODULES.md and docs/missions/ledger.md.
