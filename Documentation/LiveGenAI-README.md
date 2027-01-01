# LiveGenAI with Ollama

The application backend hosts the authenticated `/api/AI` endpoints and sends
model requests to Ollama. The browser does not call Ollama directly. By default,
the backend uses `http://192.168.0.99:11434/v1/models` and model
`qwen2.5-coder:7b`.

## Install on Ubuntu Server

Install Ollama from its official installer:

```bash
curl -fsSL https://ollama.com/install.sh | sh
sudo systemctl enable --now ollama
```

Download the current model:

```bash
ollama pull qwen2.5-coder:7b
```

Check that Ollama is running and the model is available:

```bash
systemctl status ollama --no-pager
ollama list
curl http://192.168.0.99:11434/v1/models
```

The backend uses Ollama's OpenAI-compatible chat-completions endpoint. Test it
locally on the Ubuntu server:

```bash
curl http://192.168.0.99:11434/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -d '{
    "model": "qwen2.5-coder:7b",
    "messages": [
      { "role": "user", "content": "Reply with a short greeting." }
    ]
  }'
```

## Configure the application backend

The defaults are in `appsettings.json`. For production, override them using
environment variables rather than editing deployment files:

```text
LiveGenAI__BaseUrl=http://192.168.0.99:11434/v1/models
LiveGenAI__Model=qwen2.5-coder:7b
```

For a systemd-hosted ASP.NET application, add the variables to that application's
systemd service override. In the editor, add:

```bash
sudo systemctl edit <your-api-service>.service
```

```ini
[Service]
Environment="LiveGenAI__BaseUrl=http://192.168.0.99:11434/v1/models"
Environment="LiveGenAI__Model=qwen2.5-coder:7b"
```

Then reload systemd and restart the application:

```bash
sudo systemctl daemon-reload
sudo systemctl restart <your-api-service>.service
```

If Ollama and the backend run in separate containers, `127.0.0.1` points to the
backend container, not the Ollama container. Put both services on a private
container network and set `LiveGenAI__BaseUrl` to Ollama's private service name,
for example `http://ollama:11434/v1`.

## Network and data

- Keep Ollama bound to loopback or a private container network.
- Do not expose port `11434` to the public internet.
- Allow the backend host to reach Ollama; only expose the normal application API
  to users.
- Ollama stores downloaded model files outside this repository. Ensure the
  Ubuntu server has enough persistent disk space and memory for the chosen model.
  Qwen2.5-Coder 7B is smaller than the previous 30B model; allow sufficient RAM/VRAM for
  inference.
- For NVIDIA GPU acceleration, install a compatible Ubuntu NVIDIA driver and
  verify it with `nvidia-smi` before running the model.

The optional `LiveGenAI__ApiKey` setting can be used if the OpenAI-compatible
endpoint is protected by a private gateway. It is not required for a local
Ollama instance.
