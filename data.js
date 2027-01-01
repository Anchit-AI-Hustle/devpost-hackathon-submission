// Pure public catalog and deterministic sprint effort calculations.
// Imported by both script.js (page UI) and bridge/bridge-actions.js (cross-origin bridge).
// Contains no DOM access and no visitor-specific state.

export const PARTNERS = [
  {
    id: "deadline_desk",
    name: "Deadline Desk",
    url: "https://deadline-desk-agent.vercel.app/",
    networkUrl: "https://deadline-desk-agent.vercel.app/deadline_desk",
    purpose: "Find open hackathons and prize contests by category, deadline, or prize.",
  },
  {
    id: "pricing_beacon",
    name: "Pricing Beacon",
    url: "https://pricing-beacon-hub.github.io/",
    networkUrl: "https://pricing-beacon-hub.github.io/pricing_beacon",
    purpose: "Check live AI model token pricing and verified cloud compute rate cards.",
  },
];

export const TRACKS = [
  {
    id: "open_agentic_web",
    name: "Open Agentic Web App",
    tagline: "Browser-native multi-agent website with BYOK inference and cross-site linking.",
    recommendedTeamSize: 2,
    recommendedSprintHours: 36,
    typicalBudgetUsd: 15,
    stackNotes: "Static HTML/CSS/JS, Neuro SAN HOCON, BYOK LLM router, Cloudflare Pages or GitHub Pages.",
    milestones: [
      { id: "m-oaw-1", title: "Define site actions and JSON schemas", phase: "Design", hours: 4, role: "Architect" },
      { id: "m-oaw-2", title: "Build responsive UI and centralized state module", phase: "Build", hours: 10, role: "Frontend" },
      { id: "m-oaw-3", title: "Author HOCON network, manifest, and action bridge", phase: "Build", hours: 8, role: "Agent Engineer" },
      { id: "m-oaw-4", title: "Wire partner consent flow and confirmation modal", phase: "Build", hours: 6, role: "Frontend" },
      { id: "m-oaw-5", title: "Run automated tests, conformance check, and demo video", phase: "Ship", hours: 8, role: "Full Stack" },
    ],
  },
  {
    id: "ai_dev_tool",
    name: "AI Developer Tool",
    tagline: "CLI, IDE plugin, or browser workbench that accelerates engineering workflows.",
    recommendedTeamSize: 2,
    recommendedSprintHours: 40,
    typicalBudgetUsd: 25,
    stackNotes: "TypeScript or Python core, deterministic analyzer, lightweight web playground.",
    milestones: [
      { id: "m-dev-1", title: "Design input parser and deterministic rule engine", phase: "Design", hours: 6, role: "Backend" },
      { id: "m-dev-2", title: "Implement core analyzer and structured JSON output", phase: "Build", hours: 14, role: "Backend" },
      { id: "m-dev-3", title: "Build interactive browser playground and diff viewer", phase: "Build", hours: 10, role: "Frontend" },
      { id: "m-dev-4", title: "Add unit test suite and sample fixtures", phase: "Test", hours: 6, role: "QA" },
      { id: "m-dev-5", title: "Package docs, README, and live walkthrough", phase: "Ship", hours: 4, role: "Full Stack" },
    ],
  },
  {
    id: "civic_data_app",
    name: "Civic & Public Data App",
    tagline: "Public-interest dashboard powered by open government or environmental datasets.",
    recommendedTeamSize: 3,
    recommendedSprintHours: 48,
    typicalBudgetUsd: 10,
    stackNotes: "Public CORS APIs, client-side charts, accessible mobile-first layout.",
    milestones: [
      { id: "m-civ-1", title: "Audit public dataset schemas and source citations", phase: "Design", hours: 6, role: "Data" },
      { id: "m-civ-2", title: "Build data normalization and filter pipeline", phase: "Build", hours: 12, role: "Data" },
      { id: "m-civ-3", title: "Create accessible comparison views and summary cards", phase: "Build", hours: 12, role: "Frontend" },
      { id: "m-civ-4", title: "Verify edge cases and offline fallback data", phase: "Test", hours: 8, role: "QA" },
      { id: "m-civ-5", title: "Write impact summary and publish static site", phase: "Ship", hours: 10, role: "Full Stack" },
    ],
  },
  {
    id: "solo_weekend_mvp",
    name: "Solo Weekend Micro-MVP",
    tagline: "Focused single-purpose utility designed to ship cleanly in 24 hours.",
    recommendedTeamSize: 1,
    recommendedSprintHours: 20,
    typicalBudgetUsd: 5,
    stackNotes: "Zero-backend static bundle, local state, instant static hosting.",
    milestones: [
      { id: "m-sol-1", title: "Scope core user flow and cut non-essential features", phase: "Design", hours: 2, role: "Solo Builder" },
      { id: "m-sol-2", title: "Build core interactive workflow", phase: "Build", hours: 10, role: "Solo Builder" },
      { id: "m-sol-3", title: "Polish mobile responsiveness and error handling", phase: "Test", hours: 4, role: "Solo Builder" },
      { id: "m-sol-4", title: "Deploy HTTPS bundle and record 2-minute demo", phase: "Ship", hours: 4, role: "Solo Builder" },
    ],
  },
];

export const PHASES = ["Design", "Build", "Test", "Ship"];

export class SprintCatalog {
  static trackIds() {
    return TRACKS.map((track) => track.id);
  }

  static getTrack(trackId) {
    return TRACKS.find((track) => track.id === trackId) || null;
  }

  static getCatalog() {
    return {
      siteName: "HackSprint Studio",
      tagline: "Plan your hackathon build, budget your AI and cloud stack, and lock a milestone commitment in your browser.",
      phases: [...PHASES],
      tracks: TRACKS.map((track) => ({
        ...track,
        totalMilestoneHours: track.milestones.reduce((sum, item) => sum + item.hours, 0),
        milestones: track.milestones.map((item) => ({ ...item })),
      })),
      partners: PARTNERS.map((partner) => ({ ...partner })),
      cannotDo: [
        "Register on DevPost or submit a hackathon entry on your behalf",
        "Create GitHub repositories or deploy code automatically",
        "Process payments, buy API credits, or provision cloud accounts",
        "Send emails, calendar invites, or chat notifications",
        "Edit or delete a Sprint Commitment Plan after it is locked",
      ],
    };
  }

  static estimateEffort({ trackId, teamSize, hoursPerPerson, extraHours = 0 }) {
    const track = SprintCatalog.getTrack(trackId);
    if (!track) {
      return { ok: false, reason: `Unknown trackId "${trackId}". Choose one of: ${SprintCatalog.trackIds().join(", ")}.`, field: "trackId" };
    }
    if (!Number.isInteger(teamSize) || teamSize < 1 || teamSize > 10) {
      return { ok: false, reason: "teamSize must be an integer between 1 and 10.", field: "teamSize" };
    }
    if (typeof hoursPerPerson !== "number" || !Number.isFinite(hoursPerPerson) || hoursPerPerson < 2 || hoursPerPerson > 120) {
      return { ok: false, reason: "hoursPerPerson must be a number between 2 and 120.", field: "hoursPerPerson" };
    }
    if (typeof extraHours !== "number" || !Number.isFinite(extraHours) || extraHours < 0 || extraHours > 200) {
      return { ok: false, reason: "extraHours must be a number between 0 and 200.", field: "extraHours" };
    }

    const baseHours = track.milestones.reduce((sum, item) => sum + item.hours, 0);
    const totalEstimatedHours = Math.round((baseHours + extraHours) * 10) / 10;
    const totalCapacityHours = Math.round(teamSize * hoursPerPerson * 10) / 10;
    const bufferHours = Math.round((totalCapacityHours - totalEstimatedHours) * 10) / 10;
    const utilizationPct = totalCapacityHours > 0 ? Math.round((totalEstimatedHours / totalCapacityHours) * 100) : 999;

    let feasibility = "comfortable";
    let advice = "Scope fits within your team capacity with healthy buffer for testing and demo polish.";
    if (utilizationPct > 100) {
      feasibility = "overloaded";
      advice = "Estimated work exceeds team capacity. Trim milestones, add hours, or pick a leaner track.";
    } else if (utilizationPct > 85) {
      feasibility = "tight";
      advice = "Schedule is tight (over 85% utilization). Protect at least 15% buffer for integration and submission.";
    }

    return {
      ok: true,
      trackId: track.id,
      trackName: track.name,
      teamSize,
      hoursPerPerson,
      baseHours,
      extraHours,
      totalEstimatedHours,
      totalCapacityHours,
      bufferHours,
      utilizationPct,
      feasibility,
      typicalBudgetUsd: track.typicalBudgetUsd,
      advice,
    };
  }
}
