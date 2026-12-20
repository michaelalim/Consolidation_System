import { useCallback, useEffect, useState } from 'react';

/**
 * "Is there a newer version?" — compares the GitHub build that made this copy of the app
 * with the build that made the installers now on the download page. The download page
 * records its build number in a hidden line of the release notes (see build-desktop.yml).
 */
export const RELEASES_REPO =
  typeof __APP_RELEASES_REPO__ === 'string' && __APP_RELEASES_REPO__ ? __APP_RELEASES_REPO__ : 'michaelalim/Revamped-version';
const REPO = RELEASES_REPO;
export const DOWNLOAD_PAGE_URL = `https://github.com/${REPO}/releases/latest`;
/** A public project that only carries the newest build number (optional; see build-desktop.yml). */
export const UPDATES_REPO =
  typeof __APP_UPDATES_REPO__ === 'string' && __APP_UPDATES_REPO__ ? __APP_UPDATES_REPO__ : '';
const API_URL = `https://api.github.com/repos/${UPDATES_REPO || REPO}/releases/latest`;
const STORAGE_KEY = 'deped_ro6_update_check_v1';
const CHANGE_EVENT = 'deped-ro6:update-check';
const RECHECK_AFTER_MS = 6 * 60 * 60 * 1000;

export const APP_BUILD_ID = typeof __APP_BUILD_ID__ === 'string' ? __APP_BUILD_ID__ : '';
export const APP_BUILD_TIME = typeof __APP_BUILD_TIME__ === 'string' ? __APP_BUILD_TIME__ : '';
/** The app's version number (desktop/package.json), for example 1.1.0. */
export const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '';
export const IS_DESKTOP_APP = typeof navigator !== 'undefined' && /Electron/i.test(navigator.userAgent);

export type UpdateStatus = 'available' | 'current' | 'unknown';
export interface UpdateCheckResult {
  status: UpdateStatus;
  /** When the installers on the download page were published. */
  latestPublishedAt: string | null;
  checkedAt: string;
  forBuild: string;
}

function readSaved(): UpdateCheckResult | null {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    // A check made by an older copy of the app does not apply after updating
    return raw && raw.forBuild === APP_BUILD_ID ? raw : null;
  } catch {
    return null;
  }
}

async function fetchLatest(): Promise<UpdateCheckResult> {
  const res = await fetch(API_URL, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
  if (res.status === 404 || res.status === 401 || res.status === 403) {
    // GitHub hides a private project's download page from anyone not logged in
    throw new UpdateCheckError('private');
  }
  if (!res.ok) throw new UpdateCheckError('offline');
  const release = await res.json();
  const latestId = /build-id:\s*(\d+)/.exec(String(release.body || ''))?.[1] || '';
  const publishedAt: string | null = release.published_at || null;

  let status: UpdateStatus = 'unknown';
  if (APP_BUILD_ID && latestId) {
    status = Number(latestId) > Number(APP_BUILD_ID) ? 'available' : 'current';
  } else if (APP_BUILD_ID && publishedAt && APP_BUILD_TIME) {
    // Older download pages have no build number: compare dates, allowing for build time
    status =
      new Date(publishedAt).getTime() - new Date(APP_BUILD_TIME).getTime() > 60 * 60 * 1000 ? 'available' : 'current';
  }
  return { status, latestPublishedAt: publishedAt, checkedAt: new Date().toISOString(), forBuild: APP_BUILD_ID };
}

class UpdateCheckError extends Error {
  constructor(public reason: 'private' | 'offline') {
    super(reason);
  }
}

let inFlight: Promise<UpdateCheckResult> | null = null;

/** Shared by the Settings button (dot) and the Settings page (Check for updates box). */
export function useUpdateCheck(autoCheck = true) {
  const [result, setResult] = useState<UpdateCheckResult | null>(() => readSaved());
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onChange = () => setResult(readSaved());
    window.addEventListener(CHANGE_EVENT, onChange);
    return () => window.removeEventListener(CHANGE_EVENT, onChange);
  }, []);

  const check = useCallback(async () => {
    setChecking(true);
    setError(null);
    try {
      inFlight ||= fetchLatest();
      const r = await inFlight;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(r));
      } catch {
        // storage can be blocked; the answer still shows for this visit
      }
      setResult(r);
      window.dispatchEvent(new Event(CHANGE_EVENT));
    } catch (e) {
      setError(
        e instanceof UpdateCheckError && e.reason === 'private'
          ? 'The app cannot read the download page, because the GitHub project is private. Open it in your browser instead.'
          : 'Could not reach GitHub. Check the internet connection and try again.'
      );
    } finally {
      inFlight = null;
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    if (!autoCheck) return;
    const saved = readSaved();
    const stale = !saved || Date.now() - new Date(saved.checkedAt).getTime() > RECHECK_AFTER_MS;
    if (stale && navigator.onLine !== false) void check();
  }, [autoCheck, check]);

  return { result, checking, error, check };
}
