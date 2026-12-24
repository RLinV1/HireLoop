import { safeStorage } from "electron";

const LINUX_KEYRINGS = new Set(["gnome_libsecret", "kwallet", "kwallet5", "kwallet6"]);

let kept = false;

export async function checkKeeping(): Promise<void> {
  kept = await systemStore();
}

export function canKeep(): boolean {
  return kept;
}

async function systemStore(): Promise<boolean> {
  if (process.platform !== "darwin" && process.platform !== "win32" && process.platform !== "linux") return false;
  if (!(await safeStorage.isAsyncEncryptionAvailable())) return false;
  // Asked after the encryptor started, so the backend is the one it chose.
  return process.platform !== "linux" || LINUX_KEYRINGS.has(safeStorage.getSelectedStorageBackend());
}
