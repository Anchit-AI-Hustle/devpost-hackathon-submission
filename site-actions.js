// Registers HackSprint Studio's page operations with the browser agent runtime.
// agent-manifest.json loads this module through "actions.module". Only names listed in
// "actions.agentTools" become model tools called website_<name>.
import { App } from "./script.js";
import { PHASES } from "./data.js";

class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.getSprintStateAction());
    actions.register(SiteActions.getSprintCatalogAction());
    actions.register(SiteActions.estimateSprintEffortAction());
    actions.register(SiteActions.selectTrackAction());
    actions.register(SiteActions.addMilestoneAction());
    actions.register(SiteActions.removeMilestoneAction());
    actions.register(SiteActions.updateSprintSettingsAction());
    actions.register(SiteActions.commitSprintPlanAction());
  }

  static getSprintStateAction() {
    return {
      name: "get_sprint_state",
      description: "Read the visitor's active sprint board: project title, selected track, team size, hours per builder, budget cap, active milestones, capacity summary, state version, latest committed plan receipt, and partner links. Call this before answering about the current plan or before committing.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => App.page.getState(),
    };
  }

  static getSprintCatalogAction() {
    return {
      name: "get_sprint_catalog",
      description: "Read the public catalog of hackathon track templates, default milestones, typical budgets, supported phases, partner links, and what this site cannot do. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => App.page.getCatalog(),
    };
  }

  static estimateSprintEffortAction() {
    return {
      name: "estimate_sprint_effort",
      description: "Run the deterministic sprint feasibility calculator for a given track, team size, hours per builder, and optional extra task hours. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["trackId", "teamSize", "hoursPerPerson"],
        properties: {
          trackId: {
            type: "string",
            enum: App.page.trackIds(),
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
            description: "Optional extra custom task hours beyond the track template.",
          },
        },
      },
      execute: (args) => App.page.estimateEffort(args),
    };
  }

  static selectTrackAction() {
    return {
      name: "select_track",
      description: "Switch the active sprint board to a hackathon track template from website_get_sprint_catalog. Replaces current milestones with the track's starter milestones and updates the visible page immediately.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["trackId"],
        properties: {
          trackId: {
            type: "string",
            enum: App.page.trackIds(),
            description: "Track ID to load into the workspace.",
          },
        },
      },
      execute: (args) => App.page.selectTrack(args.trackId),
    };
  }

  static addMilestoneAction() {
    return {
      name: "add_milestone",
      description: "Add a custom milestone to the active sprint board and update the visible page immediately. Returns the added milestone and updated state with the new version.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["title", "phase", "hours"],
        properties: {
          title: {
            type: "string",
            minLength: 3,
            maxLength: 100,
            description: "Short milestone title.",
          },
          phase: {
            type: "string",
            enum: PHASES,
            description: "Sprint phase for this milestone.",
          },
          hours: {
            type: "number",
            minimum: 0.5,
            maximum: 80,
            description: "Estimated hours for this milestone.",
          },
          role: {
            type: "string",
            minLength: 2,
            maxLength: 40,
            description: "Owner role, such as Frontend, Backend, or Full Stack.",
          },
        },
      },
      execute: (args) => App.page.addMilestone(args),
    };
  }

  static removeMilestoneAction() {
    return {
      name: "remove_milestone",
      description: "Remove a milestone from the active sprint board by its ID from website_get_sprint_state and update the visible page immediately.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["milestoneId"],
        properties: {
          milestoneId: {
            type: "string",
            minLength: 1,
            maxLength: 60,
            description: "Exact milestone ID from website_get_sprint_state.",
          },
        },
      },
      execute: (args) => App.page.removeMilestone(args.milestoneId),
    };
  }

  static updateSprintSettingsAction() {
    return {
      name: "update_sprint_settings",
      description: "Update one or more sprint workspace settings (projectTitle, teamSize, hoursPerPerson, budgetCapUsd) on the visible page immediately.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          projectTitle: {
            type: "string",
            minLength: 2,
            maxLength: 80,
            description: "Updated project title.",
          },
          teamSize: {
            type: "integer",
            minimum: 1,
            maximum: 10,
            description: "Number of builders (1 to 10).",
          },
          hoursPerPerson: {
            type: "number",
            minimum: 2,
            maximum: 120,
            description: "Available hours per builder (2 to 120).",
          },
          budgetCapUsd: {
            type: "number",
            minimum: 0,
            maximum: 10000,
            description: "Budget cap in USD (0 to 10000).",
          },
        },
      },
      execute: (args) => App.page.updateSettings(args),
    };
  }

  static commitSprintPlanAction() {
    return {
      name: "commit_sprint_plan",
      description: "Lock and record the current Sprint Commitment Plan with a deterministic receipt ID. Ask for the team lead name first. In the turn you call it, first call website_get_sprint_state to obtain the current version. The browser asks the visitor to confirm before executing.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["teamLeadName", "expectedVersion"],
        properties: {
          teamLeadName: {
            type: "string",
            minLength: 2,
            maxLength: 80,
            description: "The team lead name provided by the visitor.",
          },
          targetHackathon: {
            type: "string",
            maxLength: 100,
            description: "Optional hackathon name this sprint targets.",
          },
          expectedVersion: {
            type: "integer",
            minimum: 0,
            description: "The latest version from website_get_sprint_state or the most recent board edit in this turn.",
          },
        },
      },
      execute: (args) => App.page.commitPlan(args),
    };
  }
}

export const registerActions = SiteActions.registerActions;
