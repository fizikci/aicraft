const { contextBridge } = require("electron");

contextBridge.exposeInMainWorld("aicraft", {
  version: "0.1.0"
});
