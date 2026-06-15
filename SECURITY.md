# Security Policy

## Supported Versions

The `main` branch is the active development branch. Security fixes should target `main` unless a maintained release branch exists.

## Reporting A Vulnerability

Please do not disclose security vulnerabilities publicly before a fix is available.

Open a private security advisory on GitHub if available, or contact the maintainers through the repository owner.

Include:

- Affected component.
- Steps to reproduce.
- Expected and actual behavior.
- Impact assessment.
- Logs or screenshots with secrets removed.

## Sensitive Data

Never share:

- API keys or model provider tokens.
- JWT secrets.
- Database passwords.
- Activation cards.
- User conversation logs.
- Uploaded images or videos from real users.
- QQ bot tokens or webhook secrets.

## Deployment Responsibilities

Deployers are responsible for:

- HTTPS termination.
- Firewall rules.
- Secure `.env` handling.
- Database backups and access control.
- Privacy policy and data retention.
- Age-gating and abuse response.
- Model provider terms and content policies.

