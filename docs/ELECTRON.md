# AICraft Electron Notes

## Linux Runtime Libraries

Electron needs a few desktop runtime libraries from the host OS before the
desktop shell can start. On Ubuntu 26.04, install:

```bash
sudo apt update
sudo apt install -y libnspr4 libnss3 libasound2t64
```

These packages satisfy the libraries reported missing by
`ldd node_modules/electron/dist/electron`:

- `libnspr4.so`
- `libnss3.so`
- `libnssutil3.so`
- `libsmime3.so`
- `libasound.so.2`

After installing them, run the desktop development shell with:

```bash
npm run dev
```

The command starts Vite at `http://127.0.0.1:5173` and opens that renderer in
Electron.

## Local App Data

Electron uses `app.getPath("userData")` as the app config directory. AICraft
stores:

- `config.json` for app settings.
- `saves/` for local world/save data.

The default LLM provider is the deterministic fake provider so the app remains
playable without an API key.

When configuring the OpenAI provider, store the API key in the environment and
set `llmProvider.apiKeyEnvName` to that variable name. Do not store raw API keys
in `config.json`.
