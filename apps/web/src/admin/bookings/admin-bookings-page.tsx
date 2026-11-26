import type { AdminBookingResponse } from '@fontanella/shared';
import {
  Alert,
  Button,
  Center,
  Container,
  Drawer,
  Group,
  Loader,
  Pagination,
  Paper,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { todayInArgentina } from '../../booking/time';
import { useNow } from '../../booking/use-now';
import { getErrorMessage } from '../../errors/get-error-message';
import { useNarrowScreen } from '../../layout/use-narrow-screen';
import {
  ADMIN_PAGE_SIZE,
  countActiveFilters,
  type FilterKey,
  readFilters,
  readPage,
  updateFilter,
} from './admin-filters';
import { AdminBlockDialog } from './admin-block-dialog';
import { AdminCancelDialog } from './admin-cancel-dialog';
import { AdminFiltersBar } from './admin-filters-bar';
import classes from './admin-bookings-page.module.css';
import { canCancel, OwnerLabel, recordWhen, StatusLabel } from './admin-record';
import { useAdminBookings } from './use-admin-bookings';

export function AdminBookingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const narrow = useNarrowScreen();
  const now = useNow();
  const [filtersOpened, { open: openFilters, close: closeFilters }] = useDisclosure(false);
  const today = todayInArgentina(now);
  const filters = readFilters(searchParams, today);
  const page = readPage(searchParams);
  const bookings = useAdminBookings(filters, page, today);
  const activeFilters = countActiveFilters(searchParams, today);
  const [cancelling, setCancelling] = useState<AdminBookingResponse | null>(null);
  const [blocking, setBlocking] = useState(false);

  const changeFilter = (key: FilterKey, value: string | null) => {
    setSearchParams((current) => updateFilter(current, key, value));
  };

  const changePage = (next: number) => {
    setSearchParams((current) => {
      const params = new URLSearchParams(current);
      params.set('page', String(next));
      return params;
    });
  };

  const clearFilters = () => setSearchParams(new URLSearchParams());

  const filtersBar = (
    <AdminFiltersBar
      filters={filters}
      canClear={activeFilters > 0}
      stacked={narrow}
      onChange={changeFilter}
      onClear={clearFilters}
    />
  );

  const totalPages = bookings.data ? Math.ceil(bookings.data.total / ADMIN_PAGE_SIZE) : 0;

  return (
    <Container size="lg" py={{ base: 'md', sm: 'xl' }}>
      <Group justify="space-between" align="flex-end" className={classes.intro}>
        <div>
          <Title order={1}>Reservas</Title>
          <Text className={classes.subtitle}>Reservas y bloqueos de todas las empresas.</Text>
        </div>
        {!narrow && <Button onClick={() => setBlocking(true)}>Bloquear sala</Button>}
      </Group>

      {narrow && (
        <Group mb="sm" grow>
          <Button variant="light" onClick={openFilters}>
            {activeFilters > 0 ? `Filtros (${activeFilters})` : 'Filtros'}
          </Button>
          <Button onClick={() => setBlocking(true)}>Bloquear sala</Button>
        </Group>
      )}

      <Paper className={classes.card} radius="lg">
        {!narrow && filtersBar}
        {bookings.isError ? (
          <Stack align="flex-start" p="md">
            <Alert color="red" w="100%">
              {getErrorMessage(bookings.error)}
            </Alert>
            <Button onClick={() => void bookings.refetch()}>Reintentar</Button>
          </Stack>
        ) : !bookings.data ? (
          <Center py="xl">
            <Loader aria-label="Cargando" />
          </Center>
        ) : bookings.data.items.length === 0 ? (
          <Text c="dimmed" p="lg">
            No hay reservas que coincidan con los filtros.
          </Text>
        ) : (
          <>
            {narrow ? (
              <RecordList records={bookings.data.items} now={now} onCancel={setCancelling} />
            ) : (
              <RecordTable records={bookings.data.items} now={now} onCancel={setCancelling} />
            )}
            {totalPages > 1 && (
              <Group justify="center" p="md" className={classes.pager}>
                <Pagination total={totalPages} value={page} onChange={changePage} />
              </Group>
            )}
          </>
        )}
      </Paper>

      {blocking && <AdminBlockDialog onClose={() => setBlocking(false)} />}

      {cancelling && <AdminCancelDialog record={cancelling} onClose={() => setCancelling(null)} />}

      {narrow && (
        <Drawer
          opened={filtersOpened}
          onClose={closeFilters}
          title="Filtros"
          position="bottom"
          size="auto"
        >
          {filtersBar}
        </Drawer>
      )}
    </Container>
  );
}

interface RecordsProps {
  records: AdminBookingResponse[];
  now: Date;
  onCancel: (record: AdminBookingResponse) => void;
}

function RecordTable({ records, now, onCancel }: RecordsProps) {
  return (
    <Table aria-label="Reservas" verticalSpacing="sm" horizontalSpacing="md">
      <Table.Thead>
        <Table.Tr>
          <Table.Th className={classes.nowrap}>Fecha y horario</Table.Th>
          <Table.Th>Sala</Table.Th>
          <Table.Th>Empresa</Table.Th>
          <Table.Th>Estado</Table.Th>
          <Table.Th />
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {records.map((record) => {
          const when = recordWhen(record);
          return (
            <Table.Tr key={record.id}>
              <Table.Td className={classes.nowrap}>
                <Text size="sm" fw={600} className={classes.numbers}>
                  {when.date}
                </Text>
                <Text size="xs" c="dimmed" className={classes.numbers}>
                  {when.time}
                </Text>
              </Table.Td>
              <Table.Td>
                <Text size="sm">{record.room.name}</Text>
                <Text size="xs" c="dimmed">
                  {record.facility.name}
                </Text>
              </Table.Td>
              <Table.Td>
                <OwnerLabel record={record} />
                <Text size="xs" c="dimmed">
                  por {record.createdBy.name}
                </Text>
              </Table.Td>
              <Table.Td className={classes.statusCell}>
                <StatusLabel record={record} now={now} />
              </Table.Td>
              <Table.Td ta="right" className={classes.nowrap}>
                {canCancel(record, now) && (
                  <Button size="xs" variant="light" color="red" onClick={() => onCancel(record)}>
                    Cancelar
                  </Button>
                )}
              </Table.Td>
            </Table.Tr>
          );
        })}
      </Table.Tbody>
    </Table>
  );
}

function RecordList({ records, now, onCancel }: RecordsProps) {
  return (
    <ul className={classes.list} aria-label="Reservas">
      {records.map((record) => {
        const when = recordWhen(record);
        return (
          <li key={record.id} className={classes.item}>
            <Group justify="space-between" wrap="nowrap" align="flex-start">
              <Text size="sm" fw={600} className={classes.numbers}>
                {when.date} · {when.time}
              </Text>
              <div className={classes.status}>
                <StatusLabel record={record} now={now} />
              </div>
            </Group>
            <Text size="sm">
              {record.room.name}{' '}
              <Text span size="sm" c="dimmed">
                · {record.facility.name}
              </Text>
            </Text>
            <OwnerLabel record={record} />
            <Text size="xs" c="dimmed">
              por {record.createdBy.name}
            </Text>
            {canCancel(record, now) && (
              <Button variant="light" color="red" mt={4} onClick={() => onCancel(record)}>
                Cancelar
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
