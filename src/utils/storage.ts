import { Preferences } from '@capacitor/preferences';
import type { BackupData, ClientGroup, SentHistoryItem, WorkEntry } from '../types';

const ENTRIES_KEY = 'calenriq_entries_v1';
const APARTMENTS_KEY = 'calenriq_apartments_v1';
const CLIENTS_KEY = 'calenriq_clients_v1';
const HISTORY_KEY = 'calenriq_history_v1';
const ZOOM_KEY = 'calenriq_zoom_v1';

export const DEFAULT_APARTMENTS = ['T2 402', 'T7 402'];

async function getItem(key: string): Promise<string | null> {
  try {
    const { value } = await Preferences.get({ key });
    if (value !== null) return value;
  } catch {
    // Fallback a localStorage si Preferences no está disponible
  }
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

async function setItem(key: string, value: string): Promise<void> {
  try {
    await Preferences.set({ key, value });
  } catch {
    // Ignorar si falla en entorno web sin plugin
  }
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignorar si localStorage no está disponible
  }
}

export async function loadEntries(): Promise<WorkEntry[]> {
  const raw = await getItem(ENTRIES_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveEntries(entries: WorkEntry[]): Promise<void> {
  await setItem(ENTRIES_KEY, JSON.stringify(entries));
}

export async function loadApartments(): Promise<string[]> {
  const raw = await getItem(APARTMENTS_KEY);
  if (!raw) return [...DEFAULT_APARTMENTS];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return [...DEFAULT_APARTMENTS];
  } catch {
    return [...DEFAULT_APARTMENTS];
  }
}

export async function saveApartments(apartments: string[]): Promise<void> {
  await setItem(APARTMENTS_KEY, JSON.stringify(apartments));
}

export async function loadClients(): Promise<ClientGroup[]> {
  const raw = await getItem(CLIENTS_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveClients(clients: ClientGroup[]): Promise<void> {
  await setItem(CLIENTS_KEY, JSON.stringify(clients));
}

export async function loadHistory(): Promise<SentHistoryItem[]> {
  const raw = await getItem(HISTORY_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveHistory(history: SentHistoryItem[]): Promise<void> {
  await setItem(HISTORY_KEY, JSON.stringify(history));
}

export async function loadZoomScale(): Promise<number> {
  const raw = await getItem(ZOOM_KEY);
  if (!raw) return 1;
  const num = Number(raw);
  return Number.isFinite(num) && num >= 0.85 && num <= 1.6 ? num : 1;
}

export async function saveZoomScale(scale: number): Promise<void> {
  await setItem(ZOOM_KEY, String(scale));
}

export function buildBackupPayload(
  entries: WorkEntry[],
  apartments: string[],
  clients: ClientGroup[] = [],
  history: SentHistoryItem[] = []
): BackupData {
  return {
    version: 3,
    exportedAt: new Date().toISOString(),
    apartments,
    entries,
    clients,
    history,
  };
}

export function parseBackupPayload(jsonText: string): BackupData {
  const data = JSON.parse(jsonText) as Partial<BackupData>;
  if (!data || !Array.isArray(data.entries)) {
    throw new Error('El archivo no tiene el formato de copia de seguridad válido.');
  }
  const apartments =
    Array.isArray(data.apartments) && data.apartments.length > 0
      ? data.apartments
      : [...DEFAULT_APARTMENTS];

  // Asegurar que todos los apartamentos de los registros existan en la lista
  const aptSet = new Set(apartments);
  for (const e of data.entries) {
    if (e.apartment) aptSet.add(e.apartment);
  }

  const clients = Array.isArray(data.clients) ? data.clients : [];
  const history = Array.isArray(data.history) ? data.history : [];

  return {
    version: data.version ?? 1,
    exportedAt: data.exportedAt ?? new Date().toISOString(),
    apartments: Array.from(aptSet),
    entries: data.entries,
    clients,
    history,
  };
}
