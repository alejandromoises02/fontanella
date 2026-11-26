import { Paper, SimpleGrid, Text } from '@mantine/core';
import { hours, percent } from './metrics-format';
import classes from './metrics-page.module.css';
import type { Period } from './metrics-period';
import { SectionState } from './metrics-section';
import { useCompanyMetrics, useOccupancy } from './use-metrics';

function Indicator({ value, label, detail }: { value: string; label: string; detail: string }) {
  return (
    <Paper className={classes.card} radius="lg" p="md">
      <Text className={classes.value}>{value}</Text>
      <Text size="sm" c="gray.7">
        {label}
      </Text>
      <Text size="xs" c="dimmed" mt={2}>
        {detail}
      </Text>
    </Paper>
  );
}

export function SummarySection({ period }: { period: Period }) {
  const occupancy = useOccupancy(period, 'facility');
  const companies = useCompanyMetrics(period);
  const available = occupancy.data?.items.reduce((sum, item) => sum + item.availableHours, 0) ?? 0;
  const booked = occupancy.data?.items.reduce((sum, item) => sum + item.bookedHours, 0) ?? 0;
  const items = companies.data?.items ?? [];
  const bookings = items.reduce((sum, item) => sum + item.bookings, 0);
  const cancelled = items.reduce((sum, item) => sum + item.cancelledBookings, 0);

  return (
    <section aria-label="Resumen del período" className={classes.summary}>
      <SectionState query={occupancy}>
        <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm">
          <Indicator
            value={percent(available ? booked / available : 0)}
            label="Ocupación general"
            detail={`${hours(booked)} de ${hours(available)} disponibles`}
          />
          <Indicator value={hours(booked)} label="Horas reservadas" detail="Reservas confirmadas" />
          <SectionState query={companies}>
            <Indicator
              value={String(bookings)}
              label="Reservas"
              detail={`${items.length} empresas con actividad`}
            />
          </SectionState>
          <SectionState query={companies}>
            <Indicator
              value={percent(bookings ? cancelled / bookings : 0)}
              label="Cancelaciones"
              detail={`${cancelled} de ${bookings} reservas`}
            />
          </SectionState>
        </SimpleGrid>
      </SectionState>
    </section>
  );
}
