// Public read-only actions shared with other Open Agentic Websites through the action bridge.
// Runs in a hidden frame on this origin with no page DOM and zero visitor workspace state.
import { SprintCatalog } from "../data.js";

class BridgeActions {
  // Confirmed by site owner: both shared actions return only public catalog data and
  // deterministic public calculations, with zero visitor-specific state.
  static EVERY_SITE = ["*"];

  static registerActions(actions) {
    actions.register(BridgeActions.getSprintCatalogAction());
    actions.register(BridgeActions.estimateSprintEffortAction());
  }

  static getSprintCatalogAction() {
    return {
      name: "get_sprint_catalog",
      description: "Read HackSprint Studio's public catalog of hackathon track templates, starter milestones, typical budgets, and supported phases. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => SprintCatalog.getCatalog(),
    };
  }

  static estimateSprintEffortAction() {
    return {
      name: "estimate_sprint_effort",
      description: "Run HackSprint Studio's deterministic sprint feasibility calculator for a track, team size, hours per builder, and optional extra hours. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["trackId", "teamSize", "hoursPerPerson"],
        properties: {
          trackId: {
            type: "string",
            enum: SprintCatalog.trackIds(),
            description: "Track ID from website_get_sprint_catalog.",
          },
          teamSize: {
            type: "integer",
            minimum: 1,
            maximum: 10,
            description: "Number of builders on the team.",
          },
          hoursPerPerson: {
            type: "number",
            minimum: 2,
            maximum: 120,
            description: "Available sprint hours per builder.",
          },
          extraHours: {
            type: "number",
            minimum: 0,
            maximum: 200,
            description: "Optional extra custom task hours.",
          },
        },
      },
      execute: (args) => SprintCatalog.estimateEffort(args),
    };
  }
}

export const registerActions = BridgeActions.registerActions;
