import assert from "node:assert/strict";
import { describe, it } from "node:test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { App } from "../script.js";
import { registerActions } from "../site-actions.js";
import { registerActions as registerBridgeActions } from "../bridge/bridge-actions.js";
import { AssistantMount } from "../site.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function collectActions(registrar) {
  const map = new Map();
  registrar({
    register(def) {
      map.set(def.name, def);
    },
  });
  return map;
}

describe("HackSprint Studio site actions and manifest", () => {
  const actions = collectActions(registerActions);
  const bridgeActions = collectActions(registerBridgeActions);

  it("registers every agentTool declared in agent-manifest.json", () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "agent-manifest.json"), "utf8"));
    for (const toolName of manifest.actions.agentTools) {
      assert.ok(actions.has(toolName), `Missing site action registration for ${toolName}`);
    }
    assert.equal(actions.size, manifest.actions.agentTools.length);
  });

  it("classifies read, write, and irreversible effects accurately", () => {
    assert.equal(actions.get("get_sprint_state").effect, "read");
    assert.equal(actions.get("get_sprint_catalog").effect, "read");
    assert.equal(actions.get("estimate_sprint_effort").effect, "read");
    assert.equal(actions.get("select_track").effect, "write");
    assert.equal(actions.get("add_milestone").effect, "write");
    assert.equal(actions.get("remove_milestone").effect, "write");
    assert.equal(actions.get("update_sprint_settings").effect, "write");
    assert.equal(actions.get("commit_sprint_plan").effect, "irreversible");
  });

  it("supports read, write, and irreversible commit with optimistic version check", () => {
    const initial = actions.get("get_sprint_state").execute({});
    assert.equal(initial.siteName, "HackSprint Studio");
    assert.ok(initial.milestones.length > 0);

    const switched = actions.get("select_track").execute({ trackId: "solo_weekend_mvp" });
    assert.equal(switched.ok, true);
    assert.equal(switched.state.trackId, "solo_weekend_mvp");

    const updated = actions.get("update_sprint_settings").execute({
      projectTitle: "Open Web Demo",
      teamSize: 2,
      hoursPerPerson: 20,
      budgetCapUsd: 12,
    });
    assert.equal(updated.ok, true);
    assert.equal(updated.state.budgetCapUsd, 12);

    const added = actions.get("add_milestone").execute({
      title: "Run Stage 1 conformance audit",
      phase: "Test",
      hours: 3,
      role: "QA",
    });
    assert.equal(added.ok, true);
    assert.equal(added.added.title, "Run Stage 1 conformance audit");

    const removed = actions.get("remove_milestone").execute({ milestoneId: added.added.id });
    assert.equal(removed.ok, true);
    assert.equal(removed.removed.id, added.added.id);

    const staleVersion = removed.state.version - 1;
    const staleAttempt = actions.get("commit_sprint_plan").execute({
      teamLeadName: "Priya Sharma",
      targetHackathon: "The Open Agentic Web Challenge",
      expectedVersion: staleVersion,
    });
    assert.equal(staleAttempt.ok, false);
    assert.equal(staleAttempt.field, "expectedVersion");

    const dialogDetails = AssistantMount.dialogContent({
      action: "commit_sprint_plan",
      origin: "https://devpost-hackathon-submission.pages.dev",
      effect: "irreversible",
      arguments: {
        teamLeadName: "Priya Sharma",
        targetHackathon: "The Open Agentic Web Challenge",
        expectedVersion: removed.state.version,
      },
    });
    assert.equal(dialogDetails.refusal, undefined);
    assert.equal(dialogDetails.details["Team Lead"], "Priya Sharma");
    assert.equal(dialogDetails.details["Budget Cap"], "$12 USD");

    const committed = actions.get("commit_sprint_plan").execute({
      teamLeadName: "Priya Sharma",
      targetHackathon: "The Open Agentic Web Challenge",
      expectedVersion: removed.state.version,
    });
    assert.equal(committed.ok, true);
    assert.match(committed.receipt.planId, /^HSP-\d{3}-[A-F0-9]{6}$/);
    assert.equal(App.page.getState().committedCount >= 1, true);
  });

  it("refuses invalid input without throwing", () => {
    const badTrack = actions.get("select_track").execute({ trackId: "nonexistent" });
    assert.equal(badTrack.ok, false);

    const badRemove = actions.get("remove_milestone").execute({ milestoneId: "missing-id" });
    assert.equal(badRemove.ok, false);

    const badEffort = actions.get("estimate_sprint_effort").execute({
      trackId: "open_agentic_web",
      teamSize: 0,
      hoursPerPerson: 10,
    });
    assert.equal(badEffort.ok, false);
  });

  it("exposes only public read-only actions through bridge/bridge-actions.js", () => {
    assert.deepEqual([...bridgeActions.keys()].sort(), ["estimate_sprint_effort", "get_sprint_catalog"]);
    for (const def of bridgeActions.values()) {
      assert.equal(def.effect, "read");
      assert.equal(def.availability, "bridge");
      assert.deepEqual(def.callerOrigins, ["*"]);
    }
    const catalog = bridgeActions.get("get_sprint_catalog").execute({});
    assert.equal(catalog.tracks.length, 4);
    const estimate = bridgeActions.get("estimate_sprint_effort").execute({
      trackId: "open_agentic_web",
      teamSize: 2,
      hoursPerPerson: 24,
      extraHours: 4,
    });
    assert.equal(estimate.ok, true);
    assert.equal(estimate.totalCapacityHours, 48);
    assert.equal(estimate.totalEstimatedHours, 40);
    assert.equal(estimate.feasibility, "comfortable");
  });
});
