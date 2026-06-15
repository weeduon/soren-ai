# Soren AI

[![License: AGPL v3](https://img.shields.io/badge/License-AGPLv3-blue.svg)](LICENSE)
[![Ubuntu](https://img.shields.io/badge/Ubuntu-24.04%20LTS-E95420.svg)](https://ubuntu.com/)
[![Docker](https://img.shields.io/badge/Deploy-Docker%20Compose-2496ED.svg)](docker-compose.yml)

Soren AI is an open-source, self-hosted emotional companion chat platform. It includes a polished web chat experience, an admin console, activation-code memberships, conversation logging, media uploads, QQ bot integration through OneBot v11, and adapters for OpenAI-compatible model providers such as OpenAI, xAI Grok, and SiliconFlow.

> Responsible-use note: Soren AI is designed for consenting adults and lawful emotional companionship or fantasy role-play. It is not intended for minors, non-consensual scenarios, harassment, real-world harm, illegal transactions, privacy violations, or medical/legal/financial advice.

## Features

- Email registration and login.
- Automatic 3-day free trial after registration.
- Activation-code membership system for monthly, quarterly, yearly, and custom-duration plans.
- Admin console for users, cards, conversations, and system statistics.
- Built-in role presets such as Puppy Boyfriend, Dominant CEO, Gentle Man, Cool Senior Sister, Energetic Girl, Mature Sister, Intense Lover, and Reflective Counselor.
- OpenAI-compatible model provider layer for OpenAI, xAI Grok, and SiliconFlow.
- Web chat with image and video uploads.
- Conversation persistence for compliance review and product operations.
- QQ bot gateway through OneBot v11-compatible clients such as NapCat, Lagrange, or go-cqhttp-compatible bridges.
- Docker Compose deployment for Ubuntu 24.04 LTS.
- Cyberpunk-inspired dark UI.

## Repository

```text
https://github.com/weeduon/soren-ai.git
```

## Quick Install On Ubuntu 24.04

Run this command on a fresh Ubuntu 24.04 LTS x64 server:

```bash
curl -fsSL https://raw.githubusercontent.com/weeduon/soren-ai/main/scripts/install-ubuntu.sh -o /tmp/soren-install.sh && sudo SOREN_REPO_URL=https://github.com/weeduon/soren-ai.git bash /tmp/soren-install.sh
```

After installation, open:

- Web app and admin console: `http://YOUR_SERVER_IP:8080`
- API health check: `http://YOUR_SERVER_IP:4000/health`

The installer prints the initial admin password. The default admin email is:

```text
admin@soren.ai
```

## Manual Deployment

```bash
git clone https://github.com/weeduon/soren-ai.git
cd soren-ai
cp .env.example .env
```

Edit `.env` and set your secrets:

```bash
OPENAI_API_KEY=sk-...
GROK_API_KEY=xai-...
SILICONFLOW_API_KEY=sk-...
DEFAULT_PROVIDER=openai
```

Then start the stack:

```bash
docker compose up -d --build
```

Useful commands:

```bash
docker compose logs -f
docker compose restart
docker compose down
```

## Configuration

Important environment variables:

| Variable | Description |
| --- | --- |
| `APP_DOMAIN` | Public app URL. |
| `DATABASE_URL` | PostgreSQL connection string used by the API. |
| `JWT_SECRET` | Secret used to sign login sessions. |
| `ADMIN_EMAIL` | Initial admin email. |
| `ADMIN_PASSWORD` | Initial admin password. The install script generates one automatically. |
| `OPENAI_API_KEY` | OpenAI API key. |
| `GROK_API_KEY` | xAI Grok API key. |
| `SILICONFLOW_API_KEY` | SiliconFlow API key. |
| `QQ_WEBHOOK_SECRET` | Shared secret for OneBot event callbacks. |
| `QQ_ONEBOT_HTTP_URL` | Optional OneBot HTTP API endpoint for proactive replies. |
| `QQ_ONEBOT_ACCESS_TOKEN` | Optional OneBot HTTP access token. |

## QQ Bot Integration

1. Log in with a OneBot v11-compatible gateway such as NapCat or Lagrange.
2. Configure the event callback URL:

```text
http://YOUR_SERVER_IP:4000/api/qq/onebot
```

3. Add this request header:

```text
x-soren-qq-secret: YOUR_QQ_WEBHOOK_SECRET
```

4. Optional proactive send configuration:

```bash
QQ_ONEBOT_HTTP_URL=http://YOUR_ONEBOT_GATEWAY:PORT
QQ_ONEBOT_ACCESS_TOKEN=YOUR_ONEBOT_TOKEN
```

Supported QQ commands:

```text
/帮助
/成年确认
/角色
/切换 小奶狗
/激活 SOREN-XXXX
```

## Open Source License

Soren AI is released under the **GNU Affero General Public License v3.0 or later**.

See:

- [LICENSE](LICENSE)
- [NOTICE](NOTICE)
- [Open Source Certificate](OPEN_SOURCE_CERTIFICATE.md)

Why AGPL-3.0-or-later? Soren AI is a networked application. AGPL keeps the project open when modified versions are offered as a hosted service.

## Contributing

Contributions are welcome. Please read:

- [CONTRIBUTING.md](CONTRIBUTING.md)
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)
- [SECURITY.md](SECURITY.md)

## Safety And Compliance

Deployers are responsible for local laws, age-gating, content moderation, privacy notices, data retention policies, and model-provider policies. The default role prompts include boundaries for adult consent, legality, and harm prevention, but they do not replace operational compliance work.

## Chinese Documentation

中文说明见 [docs/README.zh-CN.md](docs/README.zh-CN.md).

