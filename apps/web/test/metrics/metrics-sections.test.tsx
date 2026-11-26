import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminUser, sessionHandler } from '../fixtures';
import { companyMetrics, metricsHandlers } from '../metrics-fixtures';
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

describe('Occupancy by room or facility', () => {
  it('shows each room with its facility and occupancy', async () => {
    server.use(...metricsHandlers());
    await openMetrics();

    const section = await screen.findByRole('region', { name: 'Ocupación por sala' });
    const lighthouse = await within(section).findByRole('listitem', { name: /Lighthouse/ });

    expect(lighthouse).toHaveTextContent('Riverside');
    expect(lighthouse).toHaveTextContent('11 %');
    expect(within(section).getAllByRole('listitem')).toHaveLength(5);
  });

  it('shows the occupancy by facility', async () => {
    const tracker = trackMetrics();
    server.use(...metricsHandlers(tracker.onRequest));
    const { user } = await openMetrics();
    const section = await screen.findByRole('region', { name: 'Ocupación por sala' });

    await user.click(within(section).getByRole('radio', { name: 'Instalaciones' }));

    const facilities = await screen.findByRole('region', { name: 'Ocupación por instalación' });
    await waitFor(() => expect(within(facilities).getAllByRole('listitem')).toHaveLength(2));
    expect(within(facilities).getByRole('listitem', { name: /Downtown/ })).toHaveTextContent('6 %');
    expect(within(facilities).getByRole('listitem', { name: /Riverside/ })).toHaveTextContent(
      '8 %',
    );
  });
});

describe('Company usage in the dashboard', () => {
  it('lists the companies and highlights a high cancellation rate', async () => {
    server.use(...metricsHandlers());
    await openMetrics();

    const table = await screen.findByRole('table', { name: 'Uso por empresa' });
    const rows = within(table).getAllByRole('row').slice(1);
    const driftwood = rows.find((row) => row.textContent?.includes('Driftwood Logistics'));

    expect(rows[0]).toHaveTextContent('Atlas Consulting');
    expect(driftwood).toHaveTextContent('16');
    expect(driftwood).toHaveTextContent('8');
    expect(within(driftwood as HTMLElement).getByText('50 %')).toHaveAttribute('data-high');
    expect(within(rows[0] as HTMLElement).getByText('0 %')).not.toHaveAttribute('data-high');
  });

  it('marks a company that was deleted', async () => {
    server.use(
      http.get('/api/v1/admin/metrics/companies', () =>
        HttpResponse.json({
          ...companyMetrics,
          items: companyMetrics.items.map((item, index) =>
            index === 1 ? { ...item, active: false } : item,
          ),
        }),
      ),
      ...metricsHandlers(),
    );
    await openMetrics();

    const table = await screen.findByRole('table', { name: 'Uso por empresa' });
    const brightline = within(table)
      .getAllByRole('row')
      .find((row) => row.textContent?.includes('Brightline Studio'));

    expect(brightline).toHaveTextContent('Dada de baja');
  });
});
