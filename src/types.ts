export interface WorkEntry {
  id: string;
  /** Formato interno YYYY-MM-DD */
  date: string;
  apartment: string;
  /** Formato interno HH:mm (24h) */
  startTime: string;
  /** Formato interno HH:mm (24h) */
  endTime: string;
  description: string;
  amount: number;
  createdAt: number;
  updatedAt: number;
}

export interface ClientGroup {
  id: string;
  name: string;
  apartments: string[];
}

export interface BackupData {
  version: number;
  exportedAt: string;
  apartments: string[];
  entries: WorkEntry[];
  clients?: ClientGroup[];
}
