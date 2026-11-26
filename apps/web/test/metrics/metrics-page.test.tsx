import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminUser, sessionHandler } from '../fixtures';
import { metricsHandlers } from '../metrics-fixtures';
import { server } from '../msw-server';
import { openMetrics, trackMetrics } from './metrics-helpers';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-26T15:00:00.000Z'));
  server.use(sessionHandler(adminUser));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Dashboard period', () => {
  it('opens with the last four weeks up to yesterday and describes it', async () => {
    const tracker = trackMetrics();
    server.use(...metricsHandlers(tracker.onRequest));
    await openMetrics();

    await waitFor(() => {
      for (const endpoint of ['occupancy', 'companies', 'heatmap', 'segments']) {
        expect(tracker.last(endpoint)).toMatchObject({ from: '2026-10-29', to: '2026-11-25' });
      }
    });
    expect(
      screen.getByText('29 de octubre al 25 de noviembre, comparado con el 1 al 28 de octubre'),
    ).toBeInTheDocument();
  });

  it('requests the last seven days', async () => {
    const tracker = trackMetrics();
    server.use(...metricsHandlers(tracker.onRequest));
    const { user } = await openMetrics();

    await user.click(screen.getByRole('radio', { name: '7 días' }));

    await waitFor(() =>
      expect(tracker.last('companies')).toMatchObject({ from: '2026-11-19', to: '2026-11-25' }),
    );
  });

  it('requests a custom period', async () => {
    const tracker = trackMetrics();
    server.use(...metricsHandlers(tracker.onRequest));
    await openMetrics('/admin/metrics?period=custom&from=2026-11-01&to=2026-11-15');

    await waitFor(() =>
      expect(tracker.last('companies')).toMatchObject({ from: '2026-11-01', to: '2026-11-15' }),
    );
    expect(screen.getByRole('button', { name: 'Desde' })).toBeInTheDocument();
  });
});

describe('Period indicators', () => {
  it('shows occupancy, booked hours, bookings and cancellations', async () => {
    server.use(...metricsHandlers());
    await openMetrics();

    const summary = await screen.findByRole('region', { name: 'Resumen del período' });

    await waitFor(() => expect(summary).toHaveTextContent('7 %'));
    expect(summary).toHaveTextContent('Ocupación general');
    expect(summary).toHaveTextContent('78 h');
    expect(within(summary).getByText('44')).toBeInTheDocument();
    expect(summary).toHaveTextContent('18 %');
    expect(summary).toHaveTextContent('8 de 44 reservas');
  });
});
