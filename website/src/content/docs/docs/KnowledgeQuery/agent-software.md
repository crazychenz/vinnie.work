---
title: Agent Software
slug: docs/KnowledgeQuery/agent-software
sidebar:
  order: 3
---

## Claude

Provider: Anthropic

```sh
# Install
curl -fsSL https://claude.ai/install.sh | bash
```

My example status line:

```text
agent@localhost / claude-user@email.com / Opu5.6med / 99%h / 98%d / Last: Jan 01 01:44:50
```

<details>

<summary>My Status Line settings.json</summary>

```json
{
  "model": "opus",
  "statusLine": {
    "type": "command",
    "command": "j=$(cat); t=$(cat \"$HOME/.claude/last-prompt/$(printf '%s' \"$j\" | jq -r '.session_id // \"none\"')\" 2>/dev/null); m=$(printf '%s' \"$j\" | jq -r '(.model.display_name // \"unknown model\" | sub(\"^Claude \"; \"\") | sub(\"^(?<a>[A-Za-z]{3})[A-Za-z]*\"; .a) | sub(\" context\\\\)\"; \")\") | gsub(\" \"; \"\") | gsub(\"\\\\(\"; \"-\") | gsub(\"\\\\)\"; \"\")) + (if .effort.level then .effort.level[0:3] else \"\" end)'); r=$(printf '%s' \"$j\" | jq -r 'def c(n): if n >= 80 then \"220;80;80\" elif n >= 50 then \"220;170;60\" else \"80;180;100\" end; def f(l; w): (w.used_percentage // empty) | \"\\u001b[38;2;\" + c(.) + \"m\" + (round|tostring) + \"%\" + l + \"\\u001b[0m\"; [f(\"h\"; .rate_limits.five_hour), f(\"d\"; .rate_limits.seven_day)] | join(\" / \")' 2>/dev/null); u=$(id -un); l=$(id -un \"$(cat /proc/self/loginuid 2>/dev/null)\" 2>/dev/null); s=\"$u@$(hostname -s)\"; [ -n \"$l\" ] && [ \"$l\" != \"$u\" ] && s=\"$s (login: $l)\"; a=$(jq -r '.oauthAccount.emailAddress // \"unknown account\"' \"${CLAUDE_CONFIG_DIR:-$HOME}/.claude.json\"); printf '\\033[38;2;80;180;100m%s\\033[0m / \\033[38;2;178;74;52m%s\\033[0m / \\033[38;2;160;110;220m%s\\033[0m%s%s\\n' \"$s\" \"$a\" \"$m\" \"${r:+ / $r}\" \"${t:+ / Last: $t}\""
  },
  "modelSettings": {
    "claude-opus-5-6": {
      "effortLevel": "medium"
    }
  },
  "theme": "auto",
  "agentPushNotifEnabled": true,
  "tui": "fullscreen",
  "switchModelsOnFlag": true,
  "agentPushNotifEnabled": true,
  "hooks": {
    "UserPromptSubmit": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "id=$(jq -r '.session_id // empty'); [ -n \"$id\" ] && mkdir -p \"$HOME/.claude/last-prompt\" && date '+%b %d %H:%M:%S' > \"$HOME/.claude/last-prompt/$id\"; exit 0"
          }
        ]
      }
    ]
  }
}
```

</details>

## Codex

Provider: OpenAI / ChatGPT

```sh
# Install
curl -fsSL https://chatgpt.com/codex/install.sh | sh
```

## Antigravity

Provider: Google

```sh
# Install
curl -fsSL https://antigravity.google/cli/install.sh | bash
```

## Moshi

All of the agent things, mobile focused. (I've not used this one yet.)

```sh
# Install
curl -fsSL https://getmoshi.app/install.sh | sh
```

## Ollama

Host local models.

```sh
# Install
curl -fsSL https://ollama.com/install.sh | sh
```

`/etc/systemd/system/ollama.service`:

```ini
[Unit]
Description=Ollama Service
After=network-online.target

[Service]
ExecStart=/usr/local/bin/ollama serve
User=ollama
Group=ollama
Restart=always
RestartSec=3
Environment="PATH=/usr/local/bin:/usr/bin:/bin:/usr/local/games:/usr/games:/home/agent/bin"
Environment="OLLAMA_HOST=0.0.0.0:11434"
Environment="OLLAMA_CONTEXT_LENGTH=131072"

[Install]
WantedBy=default.target
```

```sh
# Apply changes to ollama.service
sudo systemctl daemon-reload
sudo systemctl restart ollama
# Optionally monitor
sudo journalctl -u ollama -f
```

Fetch Qwen 4:

```sh
ollama pull qwen4:35b-a3b
```

## OpenCode

Note: OpenCode is the only terminal agent with decent remote control support.

```sh
# Install
curl -fsSL https://opencode.ai/install | bash
```

`~/.config/opencode/opencode.json`:

```json
{
    "$schema": "https://opencode.ai/config.json",
    "providers": {
        "ollama": {
            "settings": {
                "baseURL": "http://127.0.0.1:11434/v1"
            }
        }
    }
}
```

```sh
# Start the service
opencode service set hostname 0.0.0.0
opencode service set port 4096
opencode service set password 'mypassword'
opencode service start

# Get the local server URL
opencode service status

# Connect to opencode from QR Code
opencode pair

# Connect to opencode from terminal
OPENCODE_PASSWORD='mypassword' opencode --server http://0.0.0.0:4096
```

## Pi

A standard in simplicity for AI agents. Probably a go to when Rex is released.

_Problems:_

- Remote control requires a decent Android terminal (but there are none).
- Requires npm.

```sh
# Install
curl -fsSL https://pi.dev/install.sh | sh
```

## Node Version Manager (nvm)

In case you need `npm` or `node`:

```sh
# Install
curl -fsSL https://raw.githubusercontent.com/nvm-sh/nvm/HEAD/install.sh | bash

# Immediately activate
bash

# Install and use recent LTS node and npm.
nvm install --lts
nvm use --lts
```

## Happy

BLUF: I hate this tool as of Dec 2026. Tmux is a better option.

Terminal wrapper around other agents for remote control (but not local control!)

_Problems:_

- You can't access the agent happy is controlling locally.
- No `curl|sh` install, requires npm.

```sh
# Install
npm install -g happy
# Install pi bridge
npm install -g pi-acp
# Launch pi with Happy
happy acp -- pi-acp
```

Install Happy Coder and connect with happy terminal information.
