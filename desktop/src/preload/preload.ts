// The window's only door to the main process: a fixed set of calls, each a
// named channel with plain arguments. No Electron or Node object reaches the
// page (contextIsolation and the sandbox are on).

import { contextBridge, ipcRenderer } from "electron";
import { Channels, type HireLoopBridge, type Tab, type WebStatus } from "../shared/ipc.ts";

const bridge: HireLoopBridge = {
  state: () => ipcRenderer.invoke(Channels.state),
  signIn: (address, email, password) => ipcRenderer.invoke(Channels.signIn, { address, email, password }),
  signOut: () => ipcRenderer.invoke(Channels.signOut),
  matches: (postedWithin, filters) => ipcRenderer.invoke(Channels.matches, { postedWithin, filters }),
  queue: (jobId) => ipcRenderer.invoke(Channels.queue, { jobId }),
  dequeue: (jobId) => ipcRenderer.invoke(Channels.dequeue, { jobId }),
  pass: (jobId) => ipcRenderer.invoke(Channels.pass, { jobId }),
  unpass: (jobId) => ipcRenderer.invoke(Channels.unpass, { jobId }),
  applications: () => ipcRenderer.invoke(Channels.applications),
  logo: (domain) => ipcRenderer.invoke(Channels.logo, { domain }),
  setDatePosted: (days) => ipcRenderer.invoke(Channels.setDatePosted, { days }),
  setFilters: (filters) => ipcRenderer.invoke(Channels.setFilters, { filters }),
  filterOptions: () => ipcRenderer.invoke(Channels.filterOptions),
  showWebsite: (show) => ipcRenderer.invoke(Channels.showWebsite, { show }),
  setWebAddress: (address) => ipcRenderer.invoke(Channels.setWebAddress, { address }),
  openPosting: (url) => ipcRenderer.invoke(Channels.openPosting, { url }),
  openAutoApply: () => ipcRenderer.invoke(Channels.openAutoApply),
  onSignedOut: (fn) => {
    ipcRenderer.on(Channels.signedOut, () => fn());
  },
  onWebStatus: (fn) => {
    ipcRenderer.on(Channels.webStatus, (_e, s: WebStatus) => fn(s));
  },
  onGoTo: (fn) => {
    ipcRenderer.on(Channels.goTo, (_e, tab: Tab) => fn(tab));
  },
  onSwipe: (fn) => {
    ipcRenderer.on(Channels.swipe, (_e, on: boolean) => fn(on === true));
  },
  ready: () => ipcRenderer.send(Channels.ready),
};

contextBridge.exposeInMainWorld("hireloop", bridge);
