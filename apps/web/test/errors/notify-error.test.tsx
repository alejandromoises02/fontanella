import { MantineProvider } from '@mantine/core';
import { Notifications, notifications } from '@mantine/notifications';
import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ApiError } from '../../src/api/api-request';
import { notifyError } from '../../src/errors/notify-error';

function renderNotifications() {
  render(
    <MantineProvider env="test">
      <Notifications />
    </MantineProvider>,
  );
}

describe('notifyError', () => {
  afterEach(() => {
    act(() => {
      notifications.clean();
    });
  });

  it('shows the translated message and the request reference', async () => {
    renderNotifications();

    act(() => {
      notifyError(new ApiError({ status: 409, code: 'ROOM_NOT_AVAILABLE', requestId: 'b6f1c2e0' }));
    });

    expect(
      await screen.findByText('La sala ya está reservada en ese horario.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Referencia: b6f1c2e0')).toBeInTheDocument();
  });

  it('omits the reference when the error has no request id', async () => {
    renderNotifications();

    act(() => {
      notifyError(new ApiError({ status: 502, code: null, requestId: null }));
    });

    expect(
      await screen.findByText('Ocurrió un error inesperado. Vuelva a intentarlo más tarde.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Referencia:/)).not.toBeInTheDocument();
  });
});
