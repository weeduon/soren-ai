# Soren AI 中文说明

Soren AI 是一个开源、可私有部署的 AI 情感聊天平台，包含网页版聊天、管理后台、会员卡密、对话记录、图片/视频上传、QQ OneBot 接入，以及 OpenAI、xAI Grok、硅基流动等 OpenAI-compatible 模型供应商适配。

> 使用边界：Soren AI 面向成年人之间自愿、合法的情感陪伴或幻想互动。不面向未成年人、非自愿场景、骚扰、真实伤害、违法交易、隐私侵犯，也不能替代医疗、法律或金融建议。

## 主要功能

- 邮箱注册登录。
- 注册后自动获得 3 天免费试用。
- 卡密激活会员，支持月卡、季卡、年卡和自定义天数。
- 管理后台可查看用户、卡密、对话和系统统计。
- 内置角色：小奶狗、霸道总裁、温柔男、清冷学姐、元气少女、御姐、病娇恋人、知性心理咨询师。
- 支持 OpenAI、xAI Grok、硅基流动等 OpenAI-compatible Chat Completions 接口。
- Web 聊天支持图片和视频上传。
- 对话记录持久化，方便运营管理和合规审计。
- 支持通过 OneBot v11 接入 QQ 机器人。
- 支持 Ubuntu 24.04 LTS Docker Compose 一键部署。
- 深色赛博风 UI。

## 仓库地址

```text
https://github.com/weeduon/soren-ai.git
```

## Ubuntu 24.04 一键安装

在全新的 Ubuntu 24.04 LTS x64 服务器上执行：

```bash
curl -fsSL https://raw.githubusercontent.com/weeduon/soren-ai/main/scripts/install-ubuntu.sh -o /tmp/soren-install.sh && sudo SOREN_REPO_URL=https://github.com/weeduon/soren-ai.git bash /tmp/soren-install.sh
```

安装完成后访问：

- 前台和管理后台：`http://服务器IP:8080`
- API 健康检查：`http://服务器IP:4000/health`

安装脚本会输出初始管理员密码。默认管理员邮箱：

```text
admin@soren.ai
```

## 手动部署

```bash
git clone https://github.com/weeduon/soren-ai.git
cd soren-ai
cp .env.example .env
```

编辑 `.env`，填写模型密钥：

```bash
OPENAI_API_KEY=sk-...
GROK_API_KEY=xai-...
SILICONFLOW_API_KEY=sk-...
DEFAULT_PROVIDER=openai
```

启动服务：

```bash
docker compose up -d --build
```

常用管理命令：

```bash
docker compose logs -f
docker compose restart
docker compose down
```

## QQ 机器人接入

1. 使用 NapCat、Lagrange 或其他 OneBot v11 兼容网关登录 QQ。
2. 配置事件上报 URL：

```text
http://服务器IP:4000/api/qq/onebot
```

3. 添加请求头：

```text
x-soren-qq-secret: .env 中的 QQ_WEBHOOK_SECRET
```

4. 如需 Soren AI 主动调用 OneBot 发送消息，配置：

```bash
QQ_ONEBOT_HTTP_URL=http://OneBot网关地址:端口
QQ_ONEBOT_ACCESS_TOKEN=你的OneBotToken
```

QQ 指令：

```text
/帮助
/成年确认
/角色
/切换 小奶狗
/激活 SOREN-XXXX
```

## 开源协议

Soren AI 使用 **GNU Affero General Public License v3.0 or later** 开源。

相关文件：

- [LICENSE](../LICENSE)
- [NOTICE](../NOTICE)
- [OPEN_SOURCE_CERTIFICATE.md](../OPEN_SOURCE_CERTIFICATE.md)

选择 AGPL-3.0-or-later 的原因：Soren AI 是网络服务类应用。如果有人修改后以托管服务形式提供给用户，也应公开其修改部分，确保项目持续开放。

## 贡献

欢迎提交 Issue 和 Pull Request。请阅读：

- [CONTRIBUTING.md](../CONTRIBUTING.md)
- [CODE_OF_CONDUCT.md](../CODE_OF_CONDUCT.md)
- [SECURITY.md](../SECURITY.md)

## 合规提醒

部署者需要自行负责当地法律法规、年龄验证、内容审核、隐私政策、数据留存和模型供应商政策。默认角色提示词已包含成年人、自愿、合法和安全边界，但不能替代正式的合规流程。

