import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from './client';
import type {
  AlertsResponse,
  ConsumptionResponse,
  MeterListResponse,
  MeterResponse,
  TopUpResponse,
} from './types';

export interface MeterListParams {
  search: string;
  status: string;
  page: number;
  pageSize: number;
}

export function useMeters(params: MeterListParams) {
  const query = new URLSearchParams();
  if (params.search) query.set('search', params.search);
  if (params.status) query.set('status', params.status);
  query.set('page', String(params.page));
  query.set('pageSize', String(params.pageSize));

  return useQuery({
    queryKey: ['meters', params],
    queryFn: () => apiFetch<MeterListResponse>(`/api/meters?${query}`),
    // Keep showing the previous page while the next one loads, so the table does not flash empty.
    placeholderData: keepPreviousData,
  });
}

export function useMeter(id: number) {
  return useQuery({
    queryKey: ['meter', id],
    queryFn: () => apiFetch<MeterResponse>(`/api/meters/${id}`),
  });
}

export function useConsumption(id: number, from: string, to: string, enabled: boolean) {
  return useQuery({
    queryKey: ['consumption', id, from, to],
    queryFn: () => apiFetch<ConsumptionResponse>(`/api/meters/${id}/consumption?from=${from}&to=${to}`),
    enabled,
  });
}

export function useAlerts() {
  return useQuery({
    queryKey: ['alerts'],
    queryFn: () => apiFetch<AlertsResponse>('/api/alerts'),
  });
}

export function useTopUp(meterId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (amountTzs: number) =>
      apiFetch<TopUpResponse>(`/api/meters/${meterId}/topups`, {
        method: 'POST',
        body: JSON.stringify({ amount_tzs: amountTzs }),
      }),
    onSuccess: (result) => {
      // The API returns the updated meter. Put it straight into the cache, so the balance
      // and status on the page change immediately, with no reload and no extra request.
      queryClient.setQueryData<MeterResponse>(['meter', meterId], { data: result.meter });
      // Other screens that show this meter are now out of date: refetch them when next shown.
      queryClient.invalidateQueries({ queryKey: ['meters'] });
      queryClient.invalidateQueries({ queryKey: ['alerts'] });
    },
  });
}