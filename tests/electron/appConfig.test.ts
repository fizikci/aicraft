import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";

import { afterEach, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const {
  defaultAppConfig,
  loadAppConfig,
  saveAppConfig,
  saveDirectory
} = require("../../src/electron/appConfig.cjs") as {
  defaultAppConfig(): AppConfig;
  loadAppConfig(configDirectory: string): AppConfig;
  saveAppConfig(configDirectory: string, config: AppConfig): void;
  saveDirectory(configDirectory: string, config?: AppConfig): string;
};

interface AppConfig {
  version: 1;
  llmProvider: {
    kind: string;
    model: string;
    apiKeyEnvName: string;
  };
  window: {
    width: number;
    height: number;
  };
  saves: {
    directoryName: string;
  };
}

let tempDirectories: string[] = [];

afterEach(() => {
  for (const directory of tempDirectories) {
    rmSync(directory, { recursive: true, force: true });
  }
  tempDirectories = [];
});

describe("app config", () => {
  it("loads defaults when no config file exists", () => {
    const directory = makeTempDirectory();

    expect(loadAppConfig(directory)).toEqual({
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
  });

  it("saves and reloads an LLM provider setting", () => {
    const directory = makeTempDirectory();
    const config = defaultAppConfig();
    config.llmProvider = {
      kind: "openai",
      model: "gpt-5-mini",
      apiKeyEnvName: "AICRAFT_OPENAI_API_KEY"
    };

    saveAppConfig(directory, config);

    expect(loadAppConfig(directory).llmProvider).toEqual({
      kind: "openai",
      model: "gpt-5-mini",
      apiKeyEnvName: "AICRAFT_OPENAI_API_KEY"
    });
    expect(readFileSync(join(directory, "config.json"), "utf8")).toContain(
      '"kind": "openai"'
    );
  });

  it("packages the save directory under the app config directory", () => {
    const directory = makeTempDirectory();

    expect(saveDirectory(directory)).toBe(join(directory, "saves"));
  });
});

function makeTempDirectory(): string {
  const directory = mkdtempSync(join(tmpdir(), "aicraft-config-"));
  tempDirectories.push(directory);
  return directory;
}
