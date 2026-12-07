export type MeterStatus = 'ok' | 'low_balance' | 'offline' | 'leak';
export type AlertReason = 'leak' | 'offline' | 'low_balance';

export interface Meter {
  id: number;
  serial_number: string;
  customer: { id: number; name: string; phone: string | null };
  installed_at: string;
  first_reading_at: string | null;
  last_reading_at: string | null;
  last_reading_litres: number | null;
  balance_tzs: number;
  status: MeterStatus;
  reasons: AlertReason[];
}

export interface MeterListResponse {
  data: Meter[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface MeterResponse {
  data: Meter;
}

export interface ConsumptionDay {
  date: string;
  litres: number;
}

export interface ConsumptionResponse {
  data: ConsumptionDay[];
  from: string;
  to: string;
  timezone: string;
}

export interface AlertsResponse {
  data: Meter[];
  total: number;
}

export interface TopUpResponse {
  data: { id: number; meter_id: number; amount_tzs: number; created_at: string };
  balance_tzs: number;
  meter: Meter;
}
