# trainheroic-unofficial

Connect your [TrainHeroic](https://www.trainheroic.com) account to Claude or another AI assistant. Athletes can ask about their next workout or training history. Coaches can review their roster and preview workouts before creating drafts.

## Get started

Use the hosted connector with your existing TrainHeroic account. There’s nothing from this repository to install.

### Claude.ai

1. Open [Settings → Connectors → Add custom connector](https://claude.ai/customize/connectors?modal=add-custom-connector).
2. Name it **TrainHeroic** and paste this URL:

   ```text
   https://mcp.trainheroic-unofficial.com/mcp
   ```

3. Sign in with your TrainHeroic email and password on the connector’s sign-in page. Start a chat and try one of the prompts below.

### Claude Code

Run this in your terminal:

```bash
claude mcp add trainheroic --transport http https://mcp.trainheroic-unofficial.com/mcp
```

Open Claude Code, try one of the prompts below, and complete the TrainHeroic sign-in when prompted.

### Other agents

If your agent supports remote MCP servers with HTTP and OAuth, add `https://mcp.trainheroic-unofficial.com/mcp` as a server URL and follow its sign-in prompts. See the [MCP setup guide](https://trainheroic-unofficial.com/developers/mcp) for example configuration.

## What you can do

Start with a read-only question to check the connection:

- **Athlete:** “What’s my next scheduled TrainHeroic workout? Show me the date and exercises.”
- **Coach:** “Which athletes on my TrainHeroic roster haven’t trained in the last seven days?”

Ask follow-up questions about lift history, PRs, or team programming. Coaches can also preview, draft, and publish workouts, and coach accounts can access their own training history. Publishing workouts, sending messages, deleting data, and logging athlete-facing results require confirmation.

[See all capabilities](https://trainheroic-unofficial.com/capabilities) · [Get help](https://trainheroic-unofficial.com/support) · [Privacy](https://trainheroic-unofficial.com/privacy)

## Skill

The Claude Code skill is an alternative that uses the local CLI. Install it with:

```bash
npx skills add alandotcom/trainheroic-unofficial
```

Follow the [skill setup guide](https://trainheroic-unofficial.com/developers/skill) to set your credentials, then type `/trainheroic-unofficial` in Claude Code.

## MCP server

Use the default hosted URL for both roles. To limit a hosted connection to one set of tools, use the [coach-only or athlete-only endpoint](https://trainheroic-unofficial.com/developers/mcp#role-aware-tools). If you prefer to keep your credentials on your own machine, follow the [local MCP server guide](https://trainheroic-unofficial.com/developers/mcp/local).

## CLI

For scripts and automation, install the CLI and set `TRAINHEROIC_EMAIL` and `TRAINHEROIC_PASSWORD` as shown in the [CLI setup guide](https://trainheroic-unofficial.com/developers/cli). Keep credentials out of shell history.

```bash
npm install -g @trainheroic-unofficial/cli

trainheroic whoami            # confirm auth (shared)
trainheroic coach athletes    # coach: list your roster
trainheroic athlete profile   # athlete: lifetime totals + profile
trainheroic athlete export    # athlete: dump training history to JSON
trainheroic help
```

## Packages

| Package                                                                            | Description                   | Source                         |
| ---------------------------------------------------------------------------------- | ----------------------------- | ------------------------------ |
| [`dto`](https://www.npmjs.com/package/@trainheroic-unofficial/dto)                 | API schemas and types         | [Source](packages/dto)         |
| [`js`](https://www.npmjs.com/package/@trainheroic-unofficial/js)                   | TypeScript SDK                | [Source](packages/js)          |
| [`core`](https://www.npmjs.com/package/@trainheroic-unofficial/core)               | Shared MCP tools              | [Source](packages/core)        |
| [`coach-mcp`](https://www.npmjs.com/package/@trainheroic-unofficial/coach-mcp)     | Local MCP server for coaches  | [Source](packages/coach-mcp)   |
| [`athlete-mcp`](https://www.npmjs.com/package/@trainheroic-unofficial/athlete-mcp) | Local MCP server for athletes | [Source](packages/athlete-mcp) |
| [`cli`](https://www.npmjs.com/package/@trainheroic-unofficial/cli)                 | Command-line tool             | [Source](packages/cli)         |
| `cloudflare`                                                                       | Hosted MCP server             | [Source](packages/cloudflare)  |
| `website`                                                                          | Documentation site            | [Source](packages/website)     |

## Documentation site

Static site at [trainheroic-unofficial.com](https://trainheroic-unofficial.com), served from Cloudflare Workers static assets. The old GitHub Pages address redirects there:

```bash
pnpm website:dev     # http://localhost:4321
pnpm website:build
```

The home page walks through the Claude.ai connector. `/developers` branches into dedicated
skill, CLI, SDK, and MCP guides, and Blume publishes the same corpus as AI-readable Markdown.

## Disclaimer

Unofficial, not affiliated with or endorsed by TrainHeroic. Use against your own account at your own risk. The TrainHeroic API is undocumented and may change.

## License

MIT
