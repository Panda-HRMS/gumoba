/**
 * Google Drive backup in the app's hidden folder (appDataFolder, scope drive.appdata).
 * The user can't see or edit the file in Drive, and the app can't see the user's other files.
 * Free of React Native imports so it can be tested in Node.
 */
import { ApiError, request } from "../data/http";

const API = "https://www.googleapis.com/drive/v3/files";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3/files";

export type BackupFile = { id: string; modifiedTime: string; size?: string };
export type BackupData = { format: "mobile-builder-backup"; version: 1; app: string; createdAt: string; sources: Record<string, Record<string, unknown>[]> };

export const backupName = (slug: string) => `${slug}-backup.json`;

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

function driveError(e: unknown): Error {
  if (e instanceof ApiError) {
    if (e.status === 401) return new Error("Google sign-in expired. Sign in again.");
    if (e.status === 403 && /insufficient|scope|permission/i.test(e.message)) return new Error("Drive access was not allowed. Sign out, sign in again and allow Drive.");
    if (e.status === 403 && /not been used|disabled|accessNotConfigured/i.test(JSON.stringify(e.body))) {
      return new Error("The Google Drive API is turned off in the Google Cloud project. Enable it there.");
    }
    if (e.status === 403 && /storageQuota|quota/i.test(JSON.stringify(e.body))) return new Error("The Google Drive is full.");
  }
  return e instanceof Error ? e : new Error(String(e));
}

export async function findBackup(token: string, slug: string): Promise<BackupFile | null> {
  try {
    const q = encodeURIComponent(`name = '${backupName(slug).replace(/'/g, "\\'")}' and trashed = false`);
    const r = await request({
      method: "GET",
      url: `${API}?spaces=appDataFolder&q=${q}&fields=files(id,modifiedTime,size)&orderBy=modifiedTime desc&pageSize=1`,
      headers: auth(token),
    });
    const files = (r.data as { files?: BackupFile[] })?.files ?? [];
    return files[0] ?? null;
  } catch (e) {
    throw driveError(e);
  }
}

export async function uploadBackup(token: string, slug: string, data: BackupData): Promise<BackupFile> {
  try {
    const existing = await findBackup(token, slug);
    const json = JSON.stringify(data);
    if (existing) {
      const r = await request({
        method: "PATCH",
        url: `${UPLOAD}/${existing.id}?uploadType=media&fields=id,modifiedTime,size`,
        headers: { ...auth(token), "Content-Type": "application/json" },
        body: json,
      });
      return r.data as BackupFile;
    }
    const boundary = `mb${Date.now().toString(36)}`;
    const meta = JSON.stringify({ name: backupName(slug), parents: ["appDataFolder"], mimeType: "application/json" });
    const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${json}\r\n--${boundary}--`;
    const r = await request({
      method: "POST",
      url: `${UPLOAD}?uploadType=multipart&fields=id,modifiedTime,size`,
      headers: { ...auth(token), "Content-Type": `multipart/related; boundary=${boundary}` },
      body,
    });
    return r.data as BackupFile;
  } catch (e) {
    throw driveError(e);
  }
}

export async function downloadBackup(token: string, slug: string): Promise<{ file: BackupFile; data: BackupData } | null> {
  try {
    const file = await findBackup(token, slug);
    if (!file) return null;
    const r = await request({ method: "GET", url: `${API}/${file.id}?alt=media`, headers: auth(token) });
    const data = (typeof r.data === "string" ? JSON.parse(r.data) : r.data) as BackupData;
    if (data?.format !== "mobile-builder-backup") throw new Error("The backup file is not one this app made.");
    return { file, data };
  } catch (e) {
    throw driveError(e);
  }
}
