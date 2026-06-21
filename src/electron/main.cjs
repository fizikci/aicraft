const { app, BrowserWindow } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

const { loadAppConfig, saveDirectory } = require("./appConfig.cjs");

const isDev = process.env.NODE_ENV !== "production";

app.commandLine.appendSwitch("ignore-gpu-blocklist");

function createWindow() {
  const config = loadAppConfig(app.getPath("userData"));

  const window = new BrowserWindow({
    width: config.window.width,
    height: config.window.height,
    backgroundColor: "#101820",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(__dirname, "preload.cjs")
    }
  });

  if (isDev) {
    window.loadURL("http://127.0.0.1:5173");
  } else {
    window.loadFile(path.join(__dirname, "../../dist/renderer/index.html"));
  }
}

app.whenReady().then(() => {
  fs.mkdirSync(saveDirectory(app.getPath("userData")), { recursive: true });
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
