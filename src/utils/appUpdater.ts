import { Capacitor, registerPlugin } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';

/**
 * Cambia esto por tu usuario y repositorio de GitHub, por ejemplo: 'juanperez/calenriq'
 * Cada vez que subas un Release en GitHub con un tag mayor (ej. v1.2) y adjuntes el archivo .apk,
 * la app detectará la actualización automáticamente al abrirse con internet.
 */
export const GITHUB_REPO = 'Enr1queMC/Calenriq';

interface AppInstallerPlugin {
  getAppVersion(): Promise<{ versionCode: number; versionName: string }>;
  installApk(options: { filePath: string }): Promise<void>;
}

const AppInstaller = registerPlugin<AppInstallerPlugin>('AppInstaller');

export interface UpdateInfo {
  version: string;
  downloadUrl: string;
  notes: string;
}

function compareVersions(remote: string, local: string): number {
  const clean = (v: string) =>
    v
      .replace(/^v/i, '')
      .split('.')
      .map((n) => parseInt(n, 10) || 0);
  const r = clean(remote);
  const l = clean(local);
  const len = Math.max(r.length, l.length);
  for (let i = 0; i < len; i++) {
    const rv = r[i] ?? 0;
    const lv = l[i] ?? 0;
    if (rv > lv) return 1;
    if (rv < lv) return -1;
  }
  return 0;
}

export async function checkForUpdates(): Promise<UpdateInfo | null> {
  if (!Capacitor.isNativePlatform()) return null;
  if (!GITHUB_REPO || GITHUB_REPO.includes('TU_USUARIO')) return null;

  try {
    const { versionName } = await AppInstaller.getAppVersion();
    const res = await fetch(
      `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`,
      { headers: { Accept: 'application/vnd.github+json' } }
    );
    if (!res.ok) return null;

    const release = (await res.json()) as {
      tag_name?: string;
      body?: string;
      assets?: Array<{ name?: string; browser_download_url?: string }>;
    };

    const remoteVersion = (release.tag_name || '').replace(/^v/i, '').trim();
    if (!remoteVersion) return null;
    if (compareVersions(remoteVersion, versionName) <= 0) return null;

    const apkAsset = release.assets?.find(
      (a) => a.name?.toLowerCase().endsWith('.apk') && a.browser_download_url
    );
    if (!apkAsset?.browser_download_url) return null;

    return {
      version: remoteVersion,
      downloadUrl: apkAsset.browser_download_url,
      notes: release.body?.trim() || '',
    };
  } catch {
    // Sin internet o error de red: continuar sin molestar al usuario
    return null;
  }
}

export async function downloadAndInstallUpdate(
  downloadUrl: string
): Promise<void> {
  const targetFile = 'calenriq-update.apk';
  const result = await Filesystem.downloadFile({
    url: downloadUrl,
    path: targetFile,
    directory: Directory.Cache,
  });

  let filePath = result.path;
  if (!filePath) {
    const uriRes = await Filesystem.getUri({
      path: targetFile,
      directory: Directory.Cache,
    });
    filePath = uriRes.uri;
  }

  await AppInstaller.installApk({ filePath });
}
