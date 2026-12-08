---
name: add-shared-skill
description: Install a shared Chiron, Vixxo, or approved third-party skill into a named repo using native npx skills add. Use when Derek says add a skill to a repo, install shared skill, or sync a skill into another project.
---

# Add Shared Skill

Thin wrapper around the native skills CLI. Not a custom sync engine.

## Trigger

Derek asks to:

- Add skill X to repo Y
- Install a shared skill into a project
- Put a marketplace / Chiron / Vixxo skill into another repo for cloud agents

## Steps

1. Resolve the target repo under `~/Public/<name>` (or an absolute path Derek gives). Fail if it is not a git working tree.
2. Resolve the skill source:
   - Chiron shared: `dneighbors/chiron-agent-skills`
   - Vixxo: `vixxo-copilot/agent-skills` (or a skill path under it)
   - Third-party: the GitHub `owner/repo` Derek names or that appears in the skill inventory
3. From the target repo root, run:

```bash
npx skills add <source> --skill <skill-name> --agent cursor,claude-code --copy -y
```

4. Ensure Claude Code can see the skill via `.claude/skills/` (relative symlink to the canonical install under `.agents/skills/`):

```bash
mkdir -p .claude/skills
ln -sfn "../../.agents/skills/<skill-name>" ".claude/skills/<skill-name>"
```

   If the skill was installed only under `.agents/skills/` (Cursor default), still create that `.claude/skills` symlink. Do not leave Claude without a path.
5. Verify `.agents/skills/<skill-name>/SKILL.md` exists as a real file (not a broken external symlink), and `.claude/skills/<skill-name>/SKILL.md` resolves.
6. Confirm `skills-lock.json` was created or updated.
7. Show `git status` / diff for the skill files (including `.claude/skills` symlink).
8. Remind Derek: commit `.agents/skills/`, `.claude/skills/`, and `skills-lock.json` if Cloud Agents or Automations need the skill. Do not commit unless he explicitly asks.
9. Never edit gtd-life `.cursor/mcp-sync-state.json`, `.cursor/mcp.json.bak-*`, or Vixxo-managed MCP keys.

## List available Chiron skills

```bash
npx skills add dneighbors/chiron-agent-skills --list
```

## Global install (local IDE only)

```bash
npx skills add dneighbors/chiron-agent-skills --skill <skill-name> -g -y
```

Global installs help interactive Cursor/Claude on this Mac. They do not help Cloud Agents. Use project `--copy` for cloud.

## Layout reminder

| Path | Role |
|------|------|
| `.agents/skills/<name>/` | Canonical shared skill files (from `npx skills add --copy`) |
| `.claude/skills/<name>` | Relative symlink → `../../.agents/skills/<name>` for Claude Code |
| `.cursor/skills/<name>/` | Project-local skills only (not from Chiron); also symlink into `.claude/skills/` when added |
