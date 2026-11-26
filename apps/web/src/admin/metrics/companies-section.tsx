import { Badge, Paper, Table, Text } from '@mantine/core';
import { useNarrowScreen } from '../../layout/use-narrow-screen';
import { hours, percent } from './metrics-format';
import classes from './metrics-page.module.css';
import type { Period } from './metrics-period';
import { SectionState } from './metrics-section';
import { useCompanyMetrics } from './use-metrics';

const HIGH_CANCELLATION = 0.25;

export function CompaniesSection({ period }: { period: Period }) {
  const companies = useCompanyMetrics(period);
  const narrow = useNarrowScreen();

  return (
    <Paper component="section" className={classes.card} radius="lg" p="md">
      <Text fw={600}>Uso por empresa</Text>
      <Text size="xs" c="dimmed" mb="sm">
        Ordenadas por horas reservadas
      </Text>
      <SectionState query={companies}>
        <Table aria-label="Uso por empresa" verticalSpacing="xs" className={classes.numbers}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Empresa</Table.Th>
              <Table.Th ta="right">Horas</Table.Th>
              {!narrow && <Table.Th ta="right">Reservas</Table.Th>}
              {!narrow && <Table.Th ta="right">Canceladas</Table.Th>}
              <Table.Th ta="right">Cancelación</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {companies.data?.items.map((company) => (
              <Table.Tr key={company.id}>
                <Table.Td>
                  {company.name}
                  {!company.active && (
                    <Badge color="gray" variant="light" tt="none" ml="xs" size="sm">
                      Dada de baja
                    </Badge>
                  )}
                </Table.Td>
                <Table.Td ta="right">{hours(company.bookedHours)}</Table.Td>
                {!narrow && <Table.Td ta="right">{company.bookings}</Table.Td>}
                {!narrow && <Table.Td ta="right">{company.cancelledBookings}</Table.Td>}
                <Table.Td ta="right">
                  <span
                    className={classes.rate}
                    data-high={company.cancellationRate >= HIGH_CANCELLATION ? '' : undefined}
                  >
                    {percent(company.cancellationRate)}
                  </span>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </SectionState>
    </Paper>
  );
}
