# Contributing To Soren AI

Thank you for your interest in Soren AI. Contributions are welcome when they improve reliability, deployment, security, documentation, accessibility, or responsible-use controls.

## Development Workflow

1. Fork the repository.
2. Create a feature branch.
3. Make a focused change.
4. Run local checks where possible.
5. Open a pull request with a clear summary and testing notes.

## Project Areas

- `apps/api`: Express API, database migrations, model adapters, membership logic, QQ gateway.
- `apps/web`: React web client and admin console.
- `scripts`: Ubuntu installation and operations scripts.
- `docs`: User-facing documentation.

## Pull Request Expectations

- Keep changes scoped.
- Do not commit secrets, API keys, database dumps, activation codes, user conversations, or uploaded media.
- Include setup or migration notes for deployment changes.
- Preserve adult-consent, legality, and harm-prevention boundaries in prompts and product behavior.
- Prefer clear user-facing language and operational reliability over flashy complexity.

## Commit Style

Use concise imperative messages:

```text
Add card redemption audit log
Fix QQ activation command parsing
Improve Ubuntu installer validation
```

## License

By contributing, you agree that your contribution is licensed under AGPL-3.0-or-later.

