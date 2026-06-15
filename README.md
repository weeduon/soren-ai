# Soren AI

Soren AI 是一套可私有部署的 AI 情感聊天产品骨架，包含网页版、管理后台、会员卡密、对话记录、图片/视频上传和 QQ OneBot 接入。

## 已内置能力

- 邮箱注册登录，注册后自动获得 3 天试用。
- 卡密激活会员，支持月卡、季卡、年卡和自定义天数。
- 管理后台可查看用户、对话、卡密和系统统计。
- 支持 OpenAI、xAI Grok、硅基流动等 OpenAI-compatible Chat Completions 接口。
- 内置角色：小奶狗、霸道总裁、温柔男、清冷学姐、元气少女、御姐、病娇恋人、知性心理咨询师。
- Web 聊天支持上传图片和视频。图片会尽量传给多模态模型，视频会先作为附件上下文记录。
- QQ OneBot v11 兼容入口，适合配合 NapCat、Lagrange 或其他 OneBot 网关。
- Ubuntu 24.04 一键安装脚本，使用 Docker Compose 部署。

## 部署

在 Ubuntu 24.04 服务器上，把项目上传到任意目录后执行：

```bash
sudo bash scripts/install-ubuntu.sh
```

脚本会安装 Docker、复制项目到 `/opt/soren-ai`、生成 `.env`、构建并启动服务。

如果代码已经同步到 GitHub，可以在 Ubuntu 24.04 服务器上用这一条命令安装，把仓库地址替换成你的实际 GitHub 仓库：

```bash
curl -fsSL https://raw.githubusercontent.com/OWNER/REPO/main/scripts/install-ubuntu.sh -o /tmp/soren-install.sh && sudo SOREN_REPO_URL=https://github.com/OWNER/REPO.git bash /tmp/soren-install.sh
```

启动后访问：

- 前台与管理后台：`http://服务器IP:8080`
- API 健康检查：`http://服务器IP:4000/health`

管理账号会在安装脚本输出中显示，默认邮箱是 `admin@soren.ai`。

## 配置模型

编辑 `/opt/soren-ai/.env`：

```bash
OPENAI_API_KEY=sk-...
GROK_API_KEY=xai-...
SILICONFLOW_API_KEY=sk-...
DEFAULT_PROVIDER=openai
```

然后重启：

```bash
cd /opt/soren-ai
docker compose restart api
```

## 生成卡密

登录管理后台，进入“卡密”，选择套餐和数量生成。用户在前台“会员”入口输入卡密即可激活。

## QQ 机器人接入

1. 使用 NapCat、Lagrange 或其他 OneBot v11 网关登录 QQ。
2. 设置事件上报 URL：

```text
http://服务器IP:4000/api/qq/onebot
```

3. 请求头添加：

```text
x-soren-qq-secret: .env 中的 QQ_WEBHOOK_SECRET
```

4. 如果需要 Soren AI 主动调用 OneBot 发送消息，配置：

```bash
QQ_ONEBOT_HTTP_URL=http://onebot网关地址:端口
QQ_ONEBOT_ACCESS_TOKEN=你的 OneBot token
```

QQ 指令：

- `/帮助`
- `/成年确认`
- `/角色`
- `/切换 小奶狗`
- `/激活 SOREN-XXXX`

## 安全边界

Soren AI 支持成年人之间自愿、合法的情感和成人向幻想互动，但不会支持未成年人、非自愿、胁迫、违法交易、真实伤害等内容。不同模型供应商也可能有各自的内容政策，实际输出会受供应商接口约束。
