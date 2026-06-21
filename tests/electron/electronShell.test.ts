import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Script } from "node:vm";
import { describe, expect, it } from "vitest";

describe("Electron shell contracts", () => {
  it("preload exposes only the approved app API surface", () => {
    const exposed: Record<string, unknown> = {};
    const source = readFileSync(
      join(process.cwd(), "src/electron/preload.cjs"),
      "utf8"
    );
    const script = new Script(source);

    script.runInNewContext({
      require(moduleName: string) {
        if (moduleName !== "electron") {
          throw new Error(`Unexpected preload require: ${moduleName}`);
        }

        return {
          contextBridge: {
            exposeInMainWorld(name: string, api: unknown) {
              exposed[name] = api;
            }
          }
        };
      }
    });

    expect(exposed).toEqual({
      aicraft: {
        version: "0.1.0"
      }
    });
  });

  it("creates windows with context isolation enabled and Node integration disabled", () => {
    const source = readFileSync(
      join(process.cwd(), "src/electron/main.cjs"),
      "utf8"
    );

    expect(source).toContain('require("./appConfig.cjs")');
    expect(source).toContain(
      'fs.mkdirSync(saveDirectory(app.getPath("userData"))'
    );
    expect(source).toContain(
      'app.commandLine.appendSwitch("ignore-gpu-blocklist")'
    );
    expect(source).toContain("contextIsolation: true");
    expect(source).toContain("nodeIntegration: false");
  });

  it("runs Electron in desktop mode and keeps Vite on the waited port", () => {
    const packageJson = JSON.parse(
      readFileSync(join(process.cwd(), "package.json"), "utf8")
    ) as { scripts: { dev: string } };

    expect(packageJson.scripts.dev).toContain("--strictPort");
    expect(packageJson.scripts.dev).toContain("wait-on http://127.0.0.1:5173");
    expect(packageJson.scripts.dev).toContain(
      "env -u ELECTRON_RUN_AS_NODE electron ."
    );
  });
});
