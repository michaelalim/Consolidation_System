/** What the desktop app (Electron preload) offers the page. Absent in a browser. */
export interface DesktopDownloadInfo {
  name: string;
  path: string;
  folder: string;
  state: 'completed' | 'cancelled' | 'interrupted';
}

export interface DesktopAutoBackupInfo {
  path: string;
  folder: string;
  at: string;
}

export interface DesktopBridge {
  onDownloadDone: (cb: (info: DesktopDownloadInfo) => void) => () => void;
  showInFolder: (path: string) => Promise<void>;
  openFile: (path: string) => Promise<void>;
  /** Added with automatic backups; older desktop builds don't have these. */
  onAutoBackupSaved?: (cb: (info: DesktopAutoBackupInfo) => void) => () => void;
  openBackupFolder?: () => Promise<void>;
  backupFolderPath?: () => Promise<string>;
  /** Added with the backup folder setting. */
  backupFolderInfo?: () => Promise<{ path: string; isDefault: boolean; defaultPath: string }>;
  chooseBackupFolder?: () => Promise<string | null>;
  resetBackupFolder?: () => Promise<string>;
  appVersion?: () => Promise<string>;
}

export const desktopBridge = (): DesktopBridge | undefined =>
  (window as unknown as { depedDesktop?: DesktopBridge }).depedDesktop;
