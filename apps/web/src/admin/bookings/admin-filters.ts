import type { BLOCK_TYPES } from '@fontanella/shared';

type BlockType = (typeof BLOCK_TYPES)[number];

export const ADMIN_PAGE_SIZE = 20;

export const FILTER_KEYS = ['from', 'to', 'facility', 'room', 'company', 'status', 'type'] as const;

export type FilterKey = (typeof FILTER_KEYS)[number];

export interface AdminFilters {
  from: string | null;
  to: string | null;
  facility: string | null;
  room: string | null;
  company: string | null;
  status: string | null;
  type: string | null;
}

const QUERY_NAMES: Record<FilterKey, string> = {
  from: 'from',
  to: 'to',
  facility: 'facilityId',
  room: 'roomId',
  company: 'companyId',
  status: 'status',
  type: 'type',
};

export const BLOCK_TYPE_LABELS: Record<BlockType, string> = {
  internal_meeting: 'Reunión interna',
  maintenance: 'Mantenimiento',
  repair: 'Reparación',
  other: 'Otro',
};

export function readFilters(params: URLSearchParams, today: string): AdminFilters {
  const value = (key: FilterKey) => params.get(key) || null;
  const status = value('status');
  return {
    from: params.has('from') ? value('from') : status === 'completed' ? null : today,
    to: value('to'),
    facility: value('facility'),
    room: value('facility') ? value('room') : null,
    company: value('company'),
    status,
    type: value('type'),
  };
}

export function readPage(params: URLSearchParams): number {
  const page = Number(params.get('page'));
  return Number.isInteger(page) && page > 0 ? page : 1;
}

function withStatusRange(filters: AdminFilters, today: string): AdminFilters {
  if (filters.status === 'confirmed') {
    return { ...filters, from: filters.from && filters.from > today ? filters.from : today };
  }
  if (filters.status === 'completed') {
    const to = filters.to && filters.to < today ? filters.to : today;
    const from = filters.from && filters.from > to ? to : filters.from;
    return { ...filters, status: 'confirmed', from, to };
  }
  return filters;
}

export function toApiQuery(filters: AdminFilters, page: number, today: string): URLSearchParams {
  const query = new URLSearchParams();
  const ranged = withStatusRange(filters, today);
  for (const key of FILTER_KEYS) {
    const value = ranged[key];
    if (value) {
      query.set(QUERY_NAMES[key], value);
    }
  }
  query.set('page', String(page));
  query.set('pageSize', String(ADMIN_PAGE_SIZE));
  return query;
}

export function countActiveFilters(params: URLSearchParams, today: string): number {
  return FILTER_KEYS.filter((key) =>
    key === 'from' ? params.has('from') && params.get('from') !== today : params.has(key),
  ).length;
}

export function updateFilter(
  params: URLSearchParams,
  key: FilterKey,
  value: string | null,
): URLSearchParams {
  const next = new URLSearchParams(params);
  if (key === 'from') {
    next.set('from', value ?? '');
  } else if (value) {
    next.set(key, value);
  } else {
    next.delete(key);
  }
  if (key === 'facility') {
    next.delete('room');
  }
  next.delete('page');
  return next;
}
