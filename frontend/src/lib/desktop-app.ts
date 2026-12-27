export const DESKTOP_PAGE = "/desktop";

const LATEST = "https://github.com/RLinV1/HireLoop/releases/latest/download";

export type DesktopSystem = {
  system: "mac" | "windows" | "linux";
  name: string;
  files: { label: string; href: string }[];
  firstOpen: string;
};

export const DESKTOP_DOWNLOADS: DesktopSystem[] = [
  {
    system: "mac",
    name: "Mac",
    files: [
      { label: "Apple Silicon", href: `${LATEST}/HireLoop-mac-arm64.dmg` },
      { label: "Intel", href: `${LATEST}/HireLoop-mac-x64.dmg` },
    ],
    firstOpen:
      "Drag HireLoop to Applications and open it. When macOS says it can't check the app, open System Settings > Privacy & Security and press Open Anyway.",
  },
  {
    system: "windows",
    name: "Windows",
    files: [{ label: "Installer", href: `${LATEST}/HireLoop-windows-setup.exe` }],
    firstOpen:
      "Run the installer. When Windows says it doesn't know the app, press More Info, then Run Anyway.",
  },
  {
    system: "linux",
    name: "Linux",
    files: [
      { label: "Ubuntu or Debian (.deb)", href: `${LATEST}/HireLoop-linux-amd64.deb` },
      { label: "AppImage", href: `${LATEST}/HireLoop-linux-x86_64.AppImage` },
    ],
    firstOpen:
      "Install the .deb and find HireLoop in your applications, or make the AppImage executable and open it.",
  },
];

const REPO = "https://github.com/RLinV1/HireLoop/blob/main";

export const MOBILE_APPS = [
  {
    system: "android",
    name: "Android",
    body: "Swipe right on a job to queue it for Auto Apply. It is not in the Play Store yet, so you install the app file from GitHub. Android 8 or newer.",
    href: `${REPO}/android/README.md#install-it`,
  },
  {
    system: "iphone",
    name: "iPhone",
    body: "Swipe right on a job to queue it for Auto Apply. It is not in the App Store yet, so for now you install it with a Mac and Xcode.",
    href: `${REPO}/ios/README.md#install-it`,
  },
] as const;
