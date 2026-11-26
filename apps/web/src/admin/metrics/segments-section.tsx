import type { SEGMENTS } from '@fontanella/shared';
import { Paper, SimpleGrid, Text } from '@mantine/core';
import { hours, percent } from './metrics-format';
import classes from './metrics-page.module.css';
import type { Period } from './metrics-period';
import { SectionState } from './metrics-section';
import { useSegments } from './use-metrics';

type Segment = (typeof SEGMENTS)[number];

const SEGMENT_COPY: Record<Segment, { name: string; criterion: string; action: string }> = {
  top: {
    name: 'Top',
    criterion: 'Entre el 25 % de empresas con más horas reservadas',
    action: 'Descuento por fidelidad',
  },
  declining: {
    name: 'En caída',
    criterion: 'Usó como máximo el 70 % de sus horas del período anterior',
    action: 'Promoción de retención',
  },
  low_usage: {
    name: 'Bajo uso',
    criterion: 'Menos del 25 % del promedio de horas',
    action: 'Incentivo de reactivación',
  },
  high_cancellation: {
    name: 'Alta cancelación',
    criterion: '25 % o más de reservas canceladas',
    action: 'Revisar política de cancelación',
  },
};

const SHORT_DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie'];

interface SegmentCompany {
  id: string;
  name: string;
  bookedHours: number;
  previousBookedHours: number;
  cancellationRate: number;
}

function companyDetail(segment: Segment, company: SegmentCompany): string {
  if (segment === 'declining') {
    return `${hours(company.bookedHours)} (antes ${hours(company.previousBookedHours)})`;
  }
  if (segment === 'high_cancellation') {
    return `${hours(company.bookedHours)} · ${percent(company.cancellationRate)} canceladas`;
  }
  return hours(company.bookedHours);
}

export function SegmentsSection({ period }: { period: Period }) {
  const segments = useSegments(period);
  const slots =
    segments.data?.lowOccupancySlots
      .map((slot) => `${SHORT_DAYS[slot.weekday - 1]} ${slot.startTime}`)
      .join(', ') ?? '';

  return (
    <section aria-label="Segmentos de clientes">
      <Text fw={700} size="lg" mt="lg" mb="sm" className={classes.heading}>
        Segmentos de clientes
      </Text>
      <SectionState query={segments}>
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }} spacing="sm">
          {segments.data?.segments.map(({ segment, companies }) => {
            const copy = SEGMENT_COPY[segment];
            return (
              <Paper
                key={segment}
                component="article"
                aria-label={copy.name}
                className={classes.card}
                radius="lg"
                p="md"
              >
                <Text fw={600}>{copy.name}</Text>
                <Text size="xs" c="dimmed" mb="sm">
                  {copy.criterion}
                </Text>
                {companies.length === 0 ? (
                  <Text size="sm" c="dimmed" mb="sm">
                    Ninguna empresa en este segmento.
                  </Text>
                ) : (
                  <ul className={classes.segmentCompanies}>
                    {companies.map((company) => (
                      <li key={company.id}>
                        <Text size="sm" span>
                          {company.name}
                        </Text>{' '}
                        <Text size="xs" c="dimmed" span>
                          {companyDetail(segment, company)}
                        </Text>
                      </li>
                    ))}
                  </ul>
                )}
                <div className={classes.action}>
                  <Text size="xs" fw={700}>
                    Acción sugerida
                  </Text>
                  <Text size="sm">{copy.action}</Text>
                </div>
                {segment === 'low_usage' && slots && (
                  <Text size="xs" c="gray.7" mt="xs">
                    Ofrecer las franjas con menos ocupación: {slots}
                  </Text>
                )}
              </Paper>
            );
          })}
        </SimpleGrid>
      </SectionState>
    </section>
  );
}
