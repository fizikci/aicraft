const fs = require("node:fs");
const path = require("node:path");

const CONFIG_FILE_NAME = "config.json";

const DEFAULT_APP_CONFIG = Object.freeze({
  version: 1,
  llmProvider: {
    kind: "fake",
    model: "fake-director-v1",
    apiKeyEnvName: "OPENAI_API_KEY"
  },
  window: {
    width: 1280,
    height: 800
  },
  saves: {
    directoryName: "saves"
  }
});

function defaultAppConfig() {
  return cloneConfig(DEFAULT_APP_CONFIG);
}

function configPath(configDirectory) {
  return path.join(configDirectory, CONFIG_FILE_NAME);
}

function saveDirectory(configDirectory, config = DEFAULT_APP_CONFIG) {
  return path.join(configDirectory, config.saves.directoryName);
}

function loadAppConfig(configDirectory) {
  const filePath = configPath(configDirectory);

  if (!fs.existsSync(filePath)) {
    return defaultAppConfig();
  }

  const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
  return normalizeAppConfig(parsed);
}

function saveAppConfig(configDirectory, config) {
  fs.mkdirSync(configDirectory, { recursive: true });
  fs.writeFileSync(
    configPath(configDirectory),
    `${JSON.stringify(normalizeAppConfig(config), null, 2)}\n`,
    "utf8"
  );
}

function normalizeAppConfig(config) {
  const input = config && typeof config === "object" ? config : {};

  return {
    ...defaultAppConfig(),
    ...input,
    llmProvider: {
      ...DEFAULT_APP_CONFIG.llmProvider,
      ...input.llmProvider
    },
    window: {
      ...DEFAULT_APP_CONFIG.window,
      ...input.window
    },
    saves: {
      ...DEFAULT_APP_CONFIG.saves,
      ...input.saves
    }
  };
}

function cloneConfig(config) {
  return JSON.parse(JSON.stringify(config));
}

module.exports = {
  CONFIG_FILE_NAME,
  DEFAULT_APP_CONFIG,
  configPath,
  defaultAppConfig,
  loadAppConfig,
  saveAppConfig,
  saveDirectory
};
