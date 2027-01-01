# HackSprint Studio

An Open Agentic Website for **The Open Agentic Web Challenge** (DevPost Hackathon), built to **MVP Profile 0.3** using `cognizant-ai-labs/agentic-web`.

HackSprint Studio helps hackathon teams and solo builders pick a project track, size milestones against team capacity, consult live partner agentic websites for open contests and AI/cloud pricing, and lock a deterministic Sprint Commitment Plan directly in the browser.

## Key Capabilities

- **100% Browser-Native Execution (BYOK):** Runs completely in the visitor's browser with zero backend proxy. Supports hosted Otari (`https://api.otari.ai/api/v1` with `alibaba/qwen3.8-flash`), OpenRouter, and custom OpenAI-compatible providers. Visitor keys stay in the browser and go only to their chosen LLM router.
- **Synchronized UI + Site Actions (`site-actions.js`):** All 8 `website_*` tools call the exact same `App.page.*` methods in `script.js` as the manual UI.
  - `read`: `get_sprint_state`, `get_sprint_catalog`, `estimate_sprint_effort`
  - `write`: `select_track`, `add_milestone`, `remove_milestone`, `update_sprint_settings`
  - `irreversible`: `commit_sprint_plan` (optimistic version check + mandatory human confirmation modal showing full plan details before executing)
- **Cross-Site Peer Composition:**
  - **Deadline Desk** (`https://deadline-desk-agent.vercel.app/deadline_desk`): Ask about open hackathons and prize contests after an explicit visitor consent card.
  - **Pricing Beacon** (`https://pricing-beacon-hub.github.io/pricing_beacon`): Ask about live AI model token pricing and verified cloud compute rate cards after an explicit visitor consent card.
- **Callable by Other Agentic Websites (`bridge/bridge-actions.js`):** Shares two public read-only actions (`get_sprint_catalog` and `estimate_sprint_effort`) with `callerOrigins: ["*"]` via `bridge/action-bridge.html`, exposing zero visitor state.

## Run Locally

Requires Node.js 22 or newer and a local clone of `cognizant-ai-labs/agentic-web`.

```bash
# Serve locally with CORS headers on all public agent artifacts
node ../agentic-web/skills/agentify-website/scripts/serve_site.mjs . --host 127.0.0.1 --port 8080
```

## Validate & Test

```bash
# Rebuild and verify generated artifacts are up to date
node ../agentic-web/skills/agentify-website/scripts/build_network.mjs \
  hacksprint_studio.hocon --manifest agent-manifest.json --check

# Run automated unit tests
node --test "tests/*.test.mjs"

# Run Stage 1 judge conformance check against local server
node ../agentic-web/conformance/check_site.mjs http://127.0.0.1:8080/ --local-site
```

## Static Hosting & CORS Headers

Deploy this repository root as a static HTTPS site (Cloudflare Pages, GitHub Pages, or Netlify). The included `_headers` file sets `Access-Control-Allow-Origin: *` on:

- `/agent-manifest.json`
- `/hacksprint_studio.network.json`
- `/links.json`
- `/agent-mcp.json`
- `/.well-known/*`
- `/bridge/*`
