import { Button, Select } from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import { addDays, argentinaDateTime, formatLongDate, formatShortDate } from '../../booking/time';
import { useFacilities } from '../../booking/use-availability';
import { useCompanies } from '../companies/use-companies';
import type { AdminFilters, FilterKey } from './admin-filters';
import classes from './admin-bookings-page.module.css';

const MAX_RANGE_DAYS = 366;

function shortDate({ date }: { date: unknown }): string {
  return typeof date === 'string' && date
    ? formatShortDate(argentinaDateTime(date.slice(0, 10), '12:00'))
    : '';
}

const STATUS_OPTIONS = [
  { value: 'confirmed', label: 'Confirmada' },
  { value: 'completed', label: 'Realizada' },
  { value: 'cancelled', label: 'Cancelada' },
];

const TYPE_OPTIONS = [
  { value: 'booking', label: 'Reserva' },
  { value: 'block', label: 'Bloqueo' },
];

interface AdminFiltersBarProps {
  filters: AdminFilters;
  canClear: boolean;
  stacked: boolean;
  onChange: (key: FilterKey, value: string | null) => void;
  onClear: () => void;
}

export function AdminFiltersBar({
  filters,
  canClear,
  stacked,
  onChange,
  onClear,
}: AdminFiltersBarProps) {
  const facilities = useFacilities();
  const companies = useCompanies();
  const facility = facilities.data?.find((item) => item.id === filters.facility);

  return (
    <div className={classes.filters} data-stacked={stacked ? '' : undefined}>
      <DatePickerInput
        label="Desde"
        placeholder="Sin límite"
        valueFormatter={shortDate}
        getDayAriaLabel={formatLongDate}
        highlightToday
        classNames={{ day: classes.day }}
        value={filters.from}
        onChange={(value) => onChange('from', value)}
        maxDate={filters.to ?? undefined}
        clearable
        clearButtonProps={{ 'aria-label': 'Borrar Desde' }}
        className={classes.dateFilter}
      />
      <DatePickerInput
        label="Hasta"
        placeholder="Sin límite"
        valueFormatter={shortDate}
        getDayAriaLabel={formatLongDate}
        highlightToday
        classNames={{ day: classes.day }}
        value={filters.to}
        onChange={(value) => onChange('to', value)}
        minDate={filters.from ?? undefined}
        maxDate={filters.from ? addDays(filters.from, MAX_RANGE_DAYS - 1) : undefined}
        clearable
        clearButtonProps={{ 'aria-label': 'Borrar Hasta' }}
        className={classes.dateFilter}
      />
      <Select
        label="Instalación"
        placeholder="Todas"
        data={facilities.data?.map((item) => ({ value: item.id, label: item.name })) ?? []}
        value={filters.facility}
        onChange={(value) => onChange('facility', value)}
        clearable
        className={classes.selectFilter}
      />
      <Select
        label="Sala"
        placeholder="Todas"
        data={facility?.rooms.map((room) => ({ value: room.id, label: room.name })) ?? []}
        value={filters.room}
        onChange={(value) => onChange('room', value)}
        disabled={!facility}
        clearable
        className={classes.selectFilter}
      />
      <Select
        label="Empresa"
        placeholder="Todas"
        data={companies.data?.items.map((item) => ({ value: item.id, label: item.name })) ?? []}
        value={filters.company}
        onChange={(value) => onChange('company', value)}
        searchable
        clearable
        className={classes.companyFilter}
      />
      <Select
        label="Estado"
        placeholder="Todos"
        data={STATUS_OPTIONS}
        value={filters.status}
        onChange={(value) => onChange('status', value)}
        clearable
        className={classes.shortFilter}
      />
      <Select
        label="Tipo"
        placeholder="Todos"
        data={TYPE_OPTIONS}
        value={filters.type}
        onChange={(value) => onChange('type', value)}
        clearable
        className={classes.shortFilter}
      />
      {canClear && (
        <Button variant="subtle" onClick={onClear} className={classes.clear}>
          Limpiar filtros
        </Button>
      )}
    </div>
  );
}
