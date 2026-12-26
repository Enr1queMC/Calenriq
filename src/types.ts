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

export type PaymentStatus = 'pendiente' | 'parcial' | 'pagado';

export interface ApartmentBreakdown {
  apartment: string;
  amount: number;
}

export interface SentHistoryItem {
  id: string;
  sentAt: number;
  recipientName: string;
  startDate: string;
  endDate: string;
  apartments: string[];
  apartmentBreakdown: ApartmentBreakdown[];
  entryCount: number;
  totalAmount: number;
  paymentStatus: PaymentStatus;
  paidAmount: number;
  paidApartments: string[];
  note: string;
}

export interface BackupData {
  version: number;
  exportedAt: string;
  apartments: string[];
  entries: WorkEntry[];
  clients?: ClientGroup[];
  history?: SentHistoryItem[];
}
