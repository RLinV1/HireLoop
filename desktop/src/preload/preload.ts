// The window's only door to the main process: a fixed set of calls, each a
// named channel with plain arguments. No Electron or Node object reaches the
// page (contextIsolation and the sandbox are on).

import { contextBridge, ipcRenderer } from "electron";
import { Channels, type HireLoopBridge, type WebStatus } from "../shared/ipc.ts";

const bridge: HireLoopBridge = {
  state: () => ipcRenderer.invoke(Channels.state),
  connect: (address) => ipcRenderer.invoke(Channels.connect, { address }),
  onStatus: (fn) => {
    ipcRenderer.on(Channels.status, (_e, s: WebStatus) => fn(s));
  },
  ready: () => ipcRenderer.send(Channels.ready),
};

contextBridge.exposeInMainWorld("hireloop", bridge);
