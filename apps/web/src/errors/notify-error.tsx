import { Stack, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { ApiError } from '../api/api-request';
import { getErrorMessage } from './get-error-message';

export function notifyError(error: unknown) {
  const requestId = error instanceof ApiError ? error.requestId : null;

  notifications.show({
    color: 'red',
    message: (
      <Stack gap={2}>
        <Text size="sm">{getErrorMessage(error)}</Text>
        {requestId && (
          <Text size="xs" c="dimmed">
            Referencia: {requestId}
          </Text>
        )}
      </Stack>
    ),
  });
}
