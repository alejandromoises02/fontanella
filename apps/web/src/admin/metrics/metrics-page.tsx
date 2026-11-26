import { Container, Group, SegmentedControl, SimpleGrid, Text, Title } from '@mantine/core';
import { DatePickerInput } from '@mantine/dates';
import { useSearchParams } from 'react-router';
import { addDays, formatLongDate, todayInArgentina } from '../../booking/time';
import { CompaniesSection } from './companies-section';
import classes from './metrics-page.module.css';
import {
  type Period,
  periodFor,
  periodLabel,
  type PeriodPreset,
  previousPeriod,
} from './metrics-period';
import { HeatmapSection } from './heatmap-section';
import { OccupancySection } from './occupancy-section';
import { SegmentsSection } from './segments-section';
import { SummarySection } from './summary-section';

const PRESETS = [
  { value: '7d', label: '7 días' },
  { value: '4w', label: '4 semanas' },
  { value: '3m', label: '3 meses' },
  { value: 'custom', label: 'Personalizado' },
];

const MAX_RANGE_DAYS = 366;

function readPeriod(params: URLSearchParams, today: string): { choice: string; period: Period } {
  const choice = params.get('period') ?? '4w';
  const from = params.get('from');
  const to = params.get('to');
  if (choice === 'custom' && from && to && from <= to) {
    return { choice, period: { from, to } };
  }
  const preset = (['7d', '4w', '3m'].includes(choice) ? choice : '4w') as PeriodPreset;
  return { choice: preset, period: periodFor(preset, today) };
}

export function MetricsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const today = todayInArgentina();
  const { choice, period } = readPeriod(searchParams, today);
  const previous = previousPeriod(period);

  const choose = (value: string) => {
    setSearchParams(
      value === 'custom'
        ? new URLSearchParams({ period: 'custom', from: period.from, to: period.to })
        : new URLSearchParams({ period: value }),
    );
  };

  const changeDate = (key: 'from' | 'to', value: string | null) => {
    if (!value) {
      return;
    }
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.set(key, value);
      return next;
    });
  };

  return (
    <Container size="lg" py={{ base: 'md', sm: 'xl' }}>
      <Group justify="space-between" align="flex-end" className={classes.intro}>
        <div>
          <Title order={1}>Métricas</Title>
          <Text className={classes.subtitle}>Uso de las salas y de las empresas clientes.</Text>
        </div>
        <SegmentedControl data={PRESETS} value={choice} onChange={choose} />
      </Group>

      {choice === 'custom' && (
        <Group mb="sm" className={classes.custom}>
          <DatePickerInput
            label="Desde"
            value={period.from}
            onChange={(value) => changeDate('from', value)}
            maxDate={period.to}
            getDayAriaLabel={formatLongDate}
            highlightToday
          />
          <DatePickerInput
            label="Hasta"
            value={period.to}
            onChange={(value) => changeDate('to', value)}
            minDate={period.from}
            maxDate={addDays(period.from, MAX_RANGE_DAYS - 1)}
            getDayAriaLabel={formatLongDate}
            highlightToday
          />
        </Group>
      )}

      <Text className={classes.range}>
        {periodLabel(period)}, comparado con el {periodLabel(previous)}
      </Text>

      <SummarySection period={period} />

      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="sm" mb="sm">
        <OccupancySection period={period} />
        <CompaniesSection period={period} />
      </SimpleGrid>

      <HeatmapSection period={period} />

      <SegmentsSection period={period} />
    </Container>
  );
}
