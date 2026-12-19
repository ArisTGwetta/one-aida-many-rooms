import { createSleepCycle } from "./sleep.mjs?v=recovery-1";

const byId = id => document.getElementById(id);

export function setupSleepPanel({ store, journal, run, provider, beforeRun=async()=>true }) {
  const cycle = createSleepCycle({ journal, store, provider });
  const status = byId("sleep-status");
  const report = byId("sleep-report");
  const pending = byId("sleep-pending");
  const reviewed = byId("sleep-reviewed");
  const runs = byId("sleep-run-evidence");
  const clearCards = () => [pending, reviewed, runs].forEach(group => group.replaceChildren());
  const olderEvidence = byId("sleep-older");
  const olderQueue = byId("sleep-queue-older");
  let evidenceCursor;
  let queueCursor;
  const shown = new Set();

  function reportText({ proposals: saved, ...summary }) {
    return JSON.stringify({ ...summary, newProposalIds: saved.map(item => item.id) }, null, 2);
  }

  async function showProposal(proposal) {
    if (shown.has(proposal.id)) return false;
    const latest = (await store.reviewPage(proposal.id, undefined, 1)).decisions[0];
    if (shown.has(proposal.id)) return false;
    shown.add(proposal.id);
    const card = document.createElement("article");
    card.className = "sleep-card";
    const title = document.createElement("h4");
    const text = document.createElement("p");
    const reason = document.createElement("p");
    const sources = document.createElement("p");
    const technical = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "Development Evidence";
    const body = document.createElement("pre");
    const history = document.createElement("pre");
    history.hidden = true;
    const correction = document.createElement("textarea");
    const label = document.createElement("label");
    correction.maxLength = 4000;
    correction.rows = 2;
    label.textContent = "Correction text";
    label.append(correction);
    const actions = document.createElement("div");
    actions.className = "actions";
    const button = (text, action) => {
      const control = document.createElement("button");
      control.type = "button";
      control.textContent = text;
      control.addEventListener("click", action);
      actions.append(control);
      return control;
    };
    const candidate = proposal.category === "FACT_CANDIDATE";
    const confirmFact = candidate && !proposal.synthetic;
    let decision = latest;
    async function show() {
      const effective = await store.effectiveVersion(proposal, decision);
      const committed = Boolean(decision?.canonicalFact);
      const needsCommit = proposal.destination === "aida/fact" && !proposal.synthetic && decision?.status === "accepted" && !committed;
      const commitLabel = committed ? " · committed to Drive" : needsCommit ? " · awaiting FACT commit" : "";
      title.textContent = `${candidate ? "Fact candidate" : proposal.category} · ${decision?.status ?? "pending"}${commitLabel}${proposal.synthetic ? " · synthetic" : ""}`;
      text.textContent = effective.text;
      reason.textContent = proposal.reason ? "Why: " + proposal.reason : "";
      sources.textContent = "Sources: " + (proposal.sources?.join(", ") || "Unavailable");
      if (candidate) {
        sources.style.whiteSpace = "pre-wrap";
        sources.textContent = "Your original words\n" + proposal.evidence.map(e => "“" + e.text + "”").join("\n\n");
      }
      const bucket = decision && !(candidate && decision.status === "corrected") ? reviewed : pending;
      if (card.parentNode !== bucket) bucket.append(card);
      body.textContent = JSON.stringify({
        ...proposal, status: decision?.status ?? "pending", effectiveText: effective.text,
        canonicalCommitVerified: committed, latestReview: decision ?? null
      }, null, 2);
    }
    await show();
    for (const [actionLabel, choice] of [[confirmFact ? "Confirm as fact" : "Accept", "accepted"], ["Correct", "corrected"], ["Reject", "rejected"], ["Defer", "deferred"]]) {
      button(actionLabel, () => run("Saving review…", async () => {
        const confirming = confirmFact && choice === "accepted";
        if (confirming && correction.value.trim()) throw new Error("Save your correction with Correct before confirming.");
        try {
          decision = await store.review({
            proposalId: proposal.id, status: choice, confirmedText: confirming ? text.textContent : undefined,
            correction: choice === "corrected" ? correction.value : "",
            previous: decision?.id ?? null
          });
        } catch (error) {
          decision = (await store.reviewPage(proposal.id, undefined, 1)).decisions[0];
          await show();
          throw error;
        }
        correction.value = "";
        history.hidden = true;
        moreHistory.hidden = true;
        await show();
        return decision.canonicalFact ? "FACT committed and verified in Drive." : "Review recorded in Drive.";
      }, status));
    }
    let historyCursor;
    async function loadHistory(cursor) {
      const page = await store.reviewPage(proposal.id, cursor);
      const content = JSON.stringify(page.decisions, null, 2);
      history.textContent = cursor ? `${history.textContent}\n\n${content}` : content;
      history.hidden = false;
      technical.open = true;
      historyCursor = page.next;
      moreHistory.hidden = !historyCursor;
      return "Review history loaded from Drive.";
    }
    button("Review history", () => run("Reading review history…", () => loadHistory(), status));
    const moreHistory = button("Older decisions", () => run("Reading older decisions…", () => loadHistory(historyCursor), status));
    moreHistory.hidden = true;
    technical.append(summary, body, history);
    card.append(title, text, reason, sources, label, actions, technical);
    return card.parentNode === pending;
  }

  async function loadQueue(cursor) {
    if (!cursor) {
      clearCards();
      shown.clear();
    }
    const page = await store.queue(cursor);
    let pendingCount = 0;
    for (const saved of page.runs) {
      const details = document.createElement("details");
      const title = document.createElement("summary");
      const body = document.createElement("pre");
      title.textContent = `Sleep run · ${saved.createdAt}`;
      body.textContent = reportText(saved);
      details.append(title, body);
      runs.append(details);
      for (const item of saved.proposals) {
        if (await showProposal(item)) pendingCount++;
      }
    }
    queueCursor = page.next;
    olderQueue.hidden = !queueCursor;
    return `${pendingCount} pending proposal(s) in this queue page.`;
  }

  async function runCycle(cursor, showCards = true) {
    if (!await beforeRun()) return;
    let result;
    try {
      result = await cycle(cursor);
    } catch (error) {
      if (error.diagnostic === 'drive_transport') {
        error.message = 'Session handoff completed. Sleep reflection is unfinished. ' + error.message;
      }
      throw error;
    }
    evidenceCursor = result.next;
    olderEvidence.hidden = !evidenceCursor;
    const { proposals: saved } = result.run;
    report.textContent = reportText(result.run);
    report.hidden = false;
    const count = saved.length + result.run.existingProposalIds.length;
    if (showCards) {
      for (const item of saved) await showProposal(item);
      for (const id of result.run.existingProposalIds) {
        const item = await store.findProposal(id);
        if (item) await showProposal(item);
      }
    }
    return `${result.reused ? "Recovered saved run" : "Saved sleep run"}. ${count} proposal(s).`;
  }

  byId("sleep-done").addEventListener("click", () => {
    const panel = byId("sleep-panel");
    panel.open = false;
    panel.querySelector("summary").focus();
  });
  async function runInteractiveCycle(cursor) {
    return await runCycle(cursor) ?? "Sleep cancelled; no provider call or archive write.";
  }

  byId("sleep-run").addEventListener("click", () => run("Examining eligible Drive evidence…", () => runInteractiveCycle(), status));
  olderEvidence.addEventListener("click", () => run("Examining older Drive evidence…", () => runInteractiveCycle(evidenceCursor), status));
  byId("sleep-queue").addEventListener("click", () => run("Loading review queue…", () => loadQueue(), status));
  olderQueue.addEventListener("click", () => run("Loading older proposals…", () => loadQueue(queueCursor), status));
  function clear() {
    evidenceCursor = queueCursor = undefined;
    olderEvidence.hidden = olderQueue.hidden = report.hidden = true;
    status.textContent = report.textContent = "";
    clearCards();
    shown.clear();
  }

  return { clear, runQuietCycle: () => runCycle(undefined, false) };
}
