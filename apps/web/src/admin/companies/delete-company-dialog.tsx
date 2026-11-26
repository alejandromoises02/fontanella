import type { CompanyResponse } from '@fontanella/shared';
import { Alert, Button, Center, Group, Loader, Modal, Stack, Text } from '@mantine/core';
import { formatShortDate, formatTime } from '../../booking/time';
import { getErrorMessage } from '../../errors/get-error-message';
import classes from './companies-page.module.css';
import { useDeleteCompany, useDeletionPreview } from './use-companies';

interface DeleteCompanyDialogProps {
  company: CompanyResponse;
  onClose: () => void;
}

export function DeleteCompanyDialog({ company, onClose }: DeleteCompanyDialogProps) {
  const preview = useDeletionPreview(company.id);
  const deleteCompany = useDeleteCompany();

  return (
    <Modal opened onClose={onClose} title={`Dar de baja ${company.name}`} centered>
      {preview.isError ? (
        <Alert color="red">{getErrorMessage(preview.error)}</Alert>
      ) : !preview.data ? (
        <Center py="lg">
          <Loader aria-label="Cargando" />
        </Center>
      ) : (
        <Stack>
          {preview.data.count === 0 ? (
            <Text>No tiene reservas futuras.</Text>
          ) : (
            <>
              <Alert color="orange" variant="light">
                <Text span fw={600} size="sm">
                  {preview.data.count === 1
                    ? 'Se cancelará 1 reserva futura.'
                    : `Se cancelarán ${preview.data.count} reservas futuras.`}
                </Text>{' '}
                Las reservas pasadas se conservan.
              </Alert>
              <ul className={classes.affected} aria-label="Reservas que se cancelarán">
                {preview.data.bookings.map((booking) => (
                  <li key={booking.id}>
                    <span>{booking.room.name}</span>
                    <Text span size="sm" c="dimmed" className={classes.numbers}>
                      {formatShortDate(booking.startsAt)} · {formatTime(booking.startsAt)} a{' '}
                      {formatTime(booking.endsAt)}
                    </Text>
                  </li>
                ))}
              </ul>
            </>
          )}
          <Text size="sm" c="dimmed">
            Sus usuarios ya no podrán iniciar sesión.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              Volver
            </Button>
            <Button
              color="red"
              loading={deleteCompany.isPending}
              onClick={() => deleteCompany.mutate(company.id, { onSuccess: onClose })}
            >
              Dar de baja
            </Button>
          </Group>
        </Stack>
      )}
    </Modal>
  );
}
