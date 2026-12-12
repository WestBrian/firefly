<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- convex-ai-start -->

This project uses [Convex](https://convex.dev) as its backend.

When working on Convex code, **always read
`convex/_generated/ai/guidelines.md` first** for important guidelines on
how to correctly use Convex APIs and patterns. The file contains rules that
override what you may have learned about Convex from training data.

Convex agent skills for common tasks can be installed by running
`npx convex ai-files install`.

<!-- convex-ai-end -->

## pstack models

Per-role model overrides for pstack skills live in [`.agents/pstack-models.md`](.agents/pstack-models.md). Read that file before spawning role-model subagents (`arena`, `swarm`, `interrogate`, `thermos`, `no-comments`, and poteto-mode code/judgment roles). `/setup-pstack` writes and updates it.

This repo uses a skills-only pstack install (no SessionStart routing hook). The sheet has harness sections: use `## cursor` when running in Cursor, and `## codex` when running in Codex. Do not use the other section's slugs.

## Browser tools

For browser-based work, prefer your environment’s built-in browser when it is available.

## UI components

Before implementing a dropdown, dialog, or other standard UI control, check `src/shared/components/ui` for an existing component. If a component is missing, search the shadcn registry with the shadcn MCP.

Preview a registry match with `npx shadcn add <component> --dry-run` to confirm it supports the style in `components.json`. Use the preview as the fallback when the MCP is unavailable. Install and compose the registry component when it fits the design and behavior. For example, use `DropdownMenu` for a list of actions that opens from a button. If a custom control is needed, explain what the registry options could not provide.

## Agent login

Shared email/password login for agents. Source of truth: `AGENT_TEST_USER` in `src/shared/lib/agent-test-user.ts`.
