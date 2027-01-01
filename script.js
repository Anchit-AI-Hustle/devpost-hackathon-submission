// HackSprint Studio page state and UI controller.
// All mutations live on App.page so both manual UI interactions and website_* actions
// execute identical business rules and keep the visible DOM synchronized.

import { PARTNERS, PHASES, SprintCatalog, TRACKS } from "./data.js";

function cloneMilestones(milestones) {
  return milestones.map((item) => ({ ...item }));
}

function deterministicHash(text) {
  // Fast deterministic 64-bit hex fingerprint (FNV-1a pair) so commit receipts are
  // synchronous, testable in Node and browser, and never fabricate random server IDs.
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= code + i;
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`;
}

export class SprintWorkspace {
  constructor(doc = typeof document !== "undefined" ? document : null) {
    this.doc = doc;
    this.version = 0;
    this.nextCustomId = 1;
    this.committedPlans = [];
    const defaultTrack = TRACKS[0];
    this.state = {
      projectTitle: "Open Agentic Web Demo",
      trackId: defaultTrack.id,
      teamSize: defaultTrack.recommendedTeamSize,
      hoursPerPerson: 24,
      budgetCapUsd: defaultTrack.typicalBudgetUsd,
      milestones: cloneMilestones(defaultTrack.milestones),
    };
  }

  trackIds() {
    return SprintCatalog.trackIds();
  }

  getCatalog() {
    return SprintCatalog.getCatalog();
  }

  estimateEffort(args) {
    return SprintCatalog.estimateEffort(args);
  }

  _totals() {
    const totalEstimatedHours = Math.round(
      this.state.milestones.reduce((sum, item) => sum + item.hours, 0) * 10
    ) / 10;
    const totalCapacityHours = Math.round(this.state.teamSize * this.state.hoursPerPerson * 10) / 10;
    const bufferHours = Math.round((totalCapacityHours - totalEstimatedHours) * 10) / 10;
    const utilizationPct = totalCapacityHours > 0
      ? Math.round((totalEstimatedHours / totalCapacityHours) * 100)
      : 999;
    let status = "comfortable";
    if (utilizationPct > 100) status = "overloaded";
    else if (utilizationPct > 85) status = "tight";
    return {
      milestoneCount: this.state.milestones.length,
      totalEstimatedHours,
      totalCapacityHours,
      bufferHours,
      utilizationPct,
      feasibility: status,
    };
  }

  getState() {
    const track = SprintCatalog.getTrack(this.state.trackId);
    const totals = this._totals();
    const latestCommit = this.committedPlans.length > 0
      ? { ...this.committedPlans[this.committedPlans.length - 1] }
      : null;

    return {
      siteName: "HackSprint Studio",
      version: this.version,
      projectTitle: this.state.projectTitle,
      trackId: this.state.trackId,
      trackName: track ? track.name : this.state.trackId,
      teamSize: this.state.teamSize,
      hoursPerPerson: this.state.hoursPerPerson,
      budgetCapUsd: this.state.budgetCapUsd,
      milestones: cloneMilestones(this.state.milestones),
      summary: totals,
      latestCommittedPlan: latestCommit,
      committedCount: this.committedPlans.length,
      partners: PARTNERS.map((p) => ({ ...p })),
      tracks: TRACKS.map((t) => ({
        id: t.id,
        name: t.name,
        recommendedTeamSize: t.recommendedTeamSize,
        recommendedSprintHours: t.recommendedSprintHours,
        typicalBudgetUsd: t.typicalBudgetUsd,
      })),
    };
  }

  selectTrack(trackId) {
    const track = SprintCatalog.getTrack(trackId);
    if (!track) {
      return {
        ok: false,
        reason: `Unknown track "${trackId}". Choose one of: ${SprintCatalog.trackIds().join(", ")}.`,
        field: "trackId",
      };
    }
    this.state.trackId = track.id;
    this.state.teamSize = track.recommendedTeamSize;
    this.state.budgetCapUsd = track.typicalBudgetUsd;
    this.state.milestones = cloneMilestones(track.milestones);
    this.version += 1;
    this.render();
    return { ok: true, state: this.getState() };
  }

  updateSettings({ projectTitle, teamSize, hoursPerPerson, budgetCapUsd }) {
    if (projectTitle !== undefined) {
      const cleaned = String(projectTitle).trim();
      if (cleaned.length < 2 || cleaned.length > 80) {
        return { ok: false, reason: "projectTitle must be between 2 and 80 characters.", field: "projectTitle" };
      }
      this.state.projectTitle = cleaned;
    }
    if (teamSize !== undefined) {
      if (!Number.isInteger(teamSize) || teamSize < 1 || teamSize > 10) {
        return { ok: false, reason: "teamSize must be an integer between 1 and 10.", field: "teamSize" };
      }
      this.state.teamSize = teamSize;
    }
    if (hoursPerPerson !== undefined) {
      if (typeof hoursPerPerson !== "number" || !Number.isFinite(hoursPerPerson) || hoursPerPerson < 2 || hoursPerPerson > 120) {
        return { ok: false, reason: "hoursPerPerson must be between 2 and 120.", field: "hoursPerPerson" };
      }
      this.state.hoursPerPerson = Math.round(hoursPerPerson * 10) / 10;
    }
    if (budgetCapUsd !== undefined) {
      if (typeof budgetCapUsd !== "number" || !Number.isFinite(budgetCapUsd) || budgetCapUsd < 0 || budgetCapUsd > 10000) {
        return { ok: false, reason: "budgetCapUsd must be between 0 and 10000.", field: "budgetCapUsd" };
      }
      this.state.budgetCapUsd = Math.round(budgetCapUsd * 100) / 100;
    }
    this.version += 1;
    this.render();
    return { ok: true, state: this.getState() };
  }

  addMilestone({ title, phase, hours, role }) {
    const cleanTitle = String(title || "").trim();
    if (cleanTitle.length < 3 || cleanTitle.length > 100) {
      return { ok: false, reason: "Milestone title must be between 3 and 100 characters.", field: "title" };
    }
    if (!PHASES.includes(phase)) {
      return { ok: false, reason: `Phase must be one of: ${PHASES.join(", ")}.`, field: "phase" };
    }
    if (typeof hours !== "number" || !Number.isFinite(hours) || hours < 0.5 || hours > 80) {
      return { ok: false, reason: "Milestone hours must be between 0.5 and 80.", field: "hours" };
    }
    const cleanRole = String(role || "Full Stack").trim();
    if (cleanRole.length < 2 || cleanRole.length > 40) {
      return { ok: false, reason: "Role must be between 2 and 40 characters.", field: "role" };
    }
    if (this.state.milestones.length >= 25) {
      return { ok: false, reason: "A sprint plan can hold at most 25 milestones.", field: "title" };
    }

    const milestone = {
      id: `m-custom-${this.nextCustomId++}`,
      title: cleanTitle,
      phase,
      hours: Math.round(hours * 10) / 10,
      role: cleanRole,
    };
    this.state.milestones.push(milestone);
    this.version += 1;
    this.render();
    return { ok: true, added: milestone, state: this.getState() };
  }

  removeMilestone(milestoneId) {
    const index = this.state.milestones.findIndex((item) => item.id === milestoneId);
    if (index === -1) {
      return { ok: false, reason: `Milestone "${milestoneId}" was not found in the active sprint.`, field: "milestoneId" };
    }
    const [removed] = this.state.milestones.splice(index, 1);
    this.version += 1;
    this.render();
    return { ok: true, removed, state: this.getState() };
  }

  checkCommitPlan({ teamLeadName, targetHackathon = "", expectedVersion }) {
    const cleanLead = String(teamLeadName || "").trim();
    if (cleanLead.length < 2 || cleanLead.length > 80) {
      return { ok: false, reason: "Please provide a team lead name between 2 and 80 characters.", field: "teamLeadName" };
    }
    const cleanHackathon = String(targetHackathon || "").trim();
    if (cleanHackathon.length > 100) {
      return { ok: false, reason: "Target hackathon name must be 100 characters or fewer.", field: "targetHackathon" };
    }
    if (this.state.milestones.length === 0) {
      return { ok: false, reason: "Add at least one milestone before committing the sprint plan.", field: "milestones" };
    }
    if (expectedVersion !== undefined && expectedVersion !== this.version) {
      return {
        ok: false,
        reason: `The sprint board changed (expected version ${expectedVersion}, current version ${this.version}). Read the latest state and try again.`,
        field: "expectedVersion",
      };
    }

    const totals = this._totals();
    return {
      ok: true,
      preview: {
        teamLeadName: cleanLead,
        targetHackathon: cleanHackathon || "General Hackathon Sprint",
        projectTitle: this.state.projectTitle,
        trackId: this.state.trackId,
        milestoneCount: totals.milestoneCount,
        totalEstimatedHours: totals.totalEstimatedHours,
        totalCapacityHours: totals.totalCapacityHours,
        utilizationPct: totals.utilizationPct,
        feasibility: totals.feasibility,
        budgetCapUsd: this.state.budgetCapUsd,
        version: this.version,
      },
    };
  }

  commitPlan(args) {
    const check = this.checkCommitPlan(args);
    if (!check.ok) {
      return check;
    }
    const snapshot = {
      ...check.preview,
      milestones: cloneMilestones(this.state.milestones),
      committedAt: new Date().toISOString(),
    };
    const digest = deterministicHash(
      JSON.stringify({
        projectTitle: snapshot.projectTitle,
        trackId: snapshot.trackId,
        teamLeadName: snapshot.teamLeadName,
        budgetCapUsd: snapshot.budgetCapUsd,
        milestones: snapshot.milestones,
        count: this.committedPlans.length + 1,
      })
    );
    const receipt = {
      planId: `HSP-${String(this.committedPlans.length + 1).padStart(3, "0")}-${digest.slice(0, 6).toUpperCase()}`,
      fingerprint: digest,
      ...snapshot,
    };
    this.committedPlans.push(receipt);
    this.version += 1;
    this.render();
    return { ok: true, receipt, version: this.version };
  }

  mountDom() {
    if (!this.doc) return;
    const trackGrid = this.doc.getElementById("track-grid");
    const settingsForm = this.doc.getElementById("settings-form");
    const milestoneForm = this.doc.getElementById("milestone-form");
    const milestoneList = this.doc.getElementById("milestone-list");
    const commitForm = this.doc.getElementById("commit-form");

    if (trackGrid) {
      trackGrid.addEventListener("click", (event) => {
        const button = event.target.closest("[data-track-id]");
        if (!button) return;
        this.selectTrack(button.dataset.trackId);
      });
    }

    if (settingsForm) {
      settingsForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const formData = new FormData(settingsForm);
        const result = this.updateSettings({
          projectTitle: String(formData.get("projectTitle") || ""),
          teamSize: Number.parseInt(String(formData.get("teamSize") || "1"), 10),
          hoursPerPerson: Number.parseFloat(String(formData.get("hoursPerPerson") || "24")),
          budgetCapUsd: Number.parseFloat(String(formData.get("budgetCapUsd") || "0")),
        });
        this._setStatus("settings-status", result.ok ? "Sprint settings updated." : result.reason, !result.ok);
      });
    }

    if (milestoneForm) {
      milestoneForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const formData = new FormData(milestoneForm);
        const result = this.addMilestone({
          title: String(formData.get("title") || ""),
          phase: String(formData.get("phase") || "Build"),
          hours: Number.parseFloat(String(formData.get("hours") || "2")),
          role: String(formData.get("role") || "Full Stack"),
        });
        if (result.ok) {
          milestoneForm.reset();
          this._setStatus("milestone-status", `Added "${result.added.title}".`, false);
        } else {
          this._setStatus("milestone-status", result.reason, true);
        }
      });
    }

    if (milestoneList) {
      milestoneList.addEventListener("click", (event) => {
        const button = event.target.closest("[data-remove-milestone]");
        if (!button) return;
        const result = this.removeMilestone(button.dataset.removeMilestone);
        if (result.ok) {
          this._setStatus("milestone-status", `Removed "${result.removed.title}".`, false);
        }
      });
    }

    if (commitForm) {
      commitForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const formData = new FormData(commitForm);
        const result = this.commitPlan({
          teamLeadName: String(formData.get("teamLeadName") || ""),
          targetHackathon: String(formData.get("targetHackathon") || ""),
          expectedVersion: this.version,
        });
        if (result.ok) {
          this._setStatus("commit-status", `Sprint Commitment locked: ${result.receipt.planId}`, false);
        } else {
          this._setStatus("commit-status", result.reason, true);
        }
      });
    }

    this.render();
  }

  _setStatus(id, message, isError) {
    if (!this.doc) return;
    const el = this.doc.getElementById(id);
    if (!el) return;
    el.textContent = message;
    el.className = isError ? "form-status is-error" : "form-status is-ok";
  }

  render() {
    if (!this.doc) return;
    const state = this.getState();

    const trackGrid = this.doc.getElementById("track-grid");
    if (trackGrid) {
      trackGrid.replaceChildren();
      for (const track of TRACKS) {
        const card = this.doc.createElement("button");
        card.type = "button";
        card.className = `track-card${track.id === state.trackId ? " is-active" : ""}`;
        card.dataset.trackId = track.id;
        card.setAttribute("aria-pressed", String(track.id === state.trackId));

        const title = this.doc.createElement("strong");
        title.textContent = track.name;
        const tagline = this.doc.createElement("span");
        tagline.className = "track-tagline";
        tagline.textContent = track.tagline;
        const meta = this.doc.createElement("span");
        meta.className = "track-meta";
        const builderLabel = track.recommendedTeamSize === 1 ? "builder" : "builders";
        meta.textContent = `${track.recommendedTeamSize} ${builderLabel} | ~${track.recommendedSprintHours}h | $${track.typicalBudgetUsd} typical budget`;

        card.append(title, tagline, meta);
        trackGrid.append(card);
      }
    }

    const titleInput = this.doc.getElementById("project-title-input");
    const teamInput = this.doc.getElementById("team-size-input");
    const hoursInput = this.doc.getElementById("hours-per-person-input");
    const budgetInput = this.doc.getElementById("budget-cap-input");
    if (titleInput && this.doc.activeElement !== titleInput) titleInput.value = state.projectTitle;
    if (teamInput && this.doc.activeElement !== teamInput) teamInput.value = String(state.teamSize);
    if (hoursInput && this.doc.activeElement !== hoursInput) hoursInput.value = String(state.hoursPerPerson);
    if (budgetInput && this.doc.activeElement !== budgetInput) budgetInput.value = String(state.budgetCapUsd);

    const summaryEl = this.doc.getElementById("capacity-summary");
    if (summaryEl) {
      summaryEl.replaceChildren();
      const metrics = [
        { label: "Estimated Work", value: `${state.summary.totalEstimatedHours} h` },
        { label: "Team Capacity", value: `${state.summary.totalCapacityHours} h` },
        { label: "Utilization", value: `${state.summary.utilizationPct}% (${state.summary.feasibility})` },
        { label: "Budget Cap", value: `$${state.budgetCapUsd}` },
      ];
      for (const metric of metrics) {
        const box = this.doc.createElement("div");
        box.className = `metric-box${metric.label === "Utilization" ? ` status-${state.summary.feasibility}` : ""}`;
        const dt = this.doc.createElement("span");
        dt.className = "metric-label";
        dt.textContent = metric.label;
        const dd = this.doc.createElement("strong");
        dd.className = "metric-value";
        dd.textContent = metric.value;
        box.append(dt, dd);
        summaryEl.append(box);
      }
    }

    const listEl = this.doc.getElementById("milestone-list");
    if (listEl) {
      listEl.replaceChildren();
      if (state.milestones.length === 0) {
        const empty = this.doc.createElement("li");
        empty.className = "milestone-empty";
        empty.textContent = "No milestones yet. Select a track or add a milestone below.";
        listEl.append(empty);
      } else {
        for (const item of state.milestones) {
          const li = this.doc.createElement("li");
          li.className = "milestone-item";

          const left = this.doc.createElement("div");
          left.className = "milestone-main";
          const badge = this.doc.createElement("span");
          badge.className = `phase-badge phase-${item.phase.toLowerCase()}`;
          badge.textContent = item.phase;
          const title = this.doc.createElement("span");
          title.className = "milestone-title";
          title.textContent = item.title;
          left.append(badge, title);

          const right = this.doc.createElement("div");
          right.className = "milestone-actions";
          const meta = this.doc.createElement("span");
          meta.className = "milestone-meta";
          meta.textContent = `${item.hours}h | ${item.role}`;
          const removeBtn = this.doc.createElement("button");
          removeBtn.type = "button";
          removeBtn.className = "btn-remove";
          removeBtn.dataset.removeMilestone = item.id;
          removeBtn.textContent = "Remove";
          removeBtn.setAttribute("aria-label", `Remove ${item.title}`);
          right.append(meta, removeBtn);

          li.append(left, right);
          listEl.append(li);
        }
      }
    }

    const receiptEl = this.doc.getElementById("commit-receipt");
    if (receiptEl) {
      receiptEl.replaceChildren();
      if (state.latestCommittedPlan) {
        const plan = state.latestCommittedPlan;
        receiptEl.hidden = false;
        const heading = this.doc.createElement("h3");
        heading.textContent = `Locked Sprint Plan: ${plan.planId}`;
        const details = this.doc.createElement("p");
        details.textContent = `${plan.projectTitle} (${plan.targetHackathon}) led by ${plan.teamLeadName}. ${plan.milestoneCount} milestones totaling ${plan.totalEstimatedHours}h of ${plan.totalCapacityHours}h capacity, budget cap $${plan.budgetCapUsd}. Fingerprint: ${plan.fingerprint}`;
        receiptEl.append(heading, details);
      } else {
        receiptEl.hidden = true;
      }
    }
  }
}

export class App {
  static page = new SprintWorkspace();
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => App.page.mountDom());
  } else {
    App.page.mountDom();
  }
}
