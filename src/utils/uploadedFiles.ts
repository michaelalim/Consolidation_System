/**
 * Remembers which Excel files were already saved into the app (by their content, not their name),
 * so uploading the very same file again can be pointed out. Region VI app.
 */
const KEY = 'deped_ro6_uploaded_files_v1';
const LIMIT = 300;

export interface UploadedFileRecord {
  hash: string;
  fileName: string;
  officeName: string;
  savedAt: string;
}

function readAll(): UploadedFileRecord[] {
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export async function fileFingerprint(buffer: ArrayBuffer): Promise<string> {
  try {
    const digest = await crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return '';
  }
}

export function findUploadedFile(hash: string): UploadedFileRecord | undefined {
  if (!hash) return undefined;
  return readAll().find((r) => r.hash === hash);
}

export function rememberUploadedFile(record: Omit<UploadedFileRecord, 'savedAt'>): void {
  if (!record.hash) return;
  try {
    const rest = readAll().filter((r) => r.hash !== record.hash);
    const next = [{ ...record, savedAt: new Date().toISOString() }, ...rest].slice(0, LIMIT);
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage full or blocked: the warning is only a help */
  }
}
