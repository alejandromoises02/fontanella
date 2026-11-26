import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { adminUser, sessionHandler } from '../fixtures';
import { metricsHandlers, segments } from '../metrics-fixtures';
import { server } from '../msw-server';
import { simulateNarrowScreen } from '../narrow-screen';
import { openMetrics } from './metrics-helpers';

async function segmentCard(name: string) {
  const section = await screen.findByRole('region', { name: 'Segmentos de clientes' });
  return within(section).findByRole('article', { name });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-26T15:00:00.000Z'));
  server.use(sessionHandler(adminUser));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Segments in the dashboard', () => {
  it('shows each segment with its companies and suggested action', async () => {
    server.use(...metricsHandlers());
    await openMetrics();

    const top = await segmentCard('Top');
    const declining = await segmentCard('En caída');
    const lowUsage = await segmentCard('Bajo uso');
    const cancellation = await segmentCard('Alta cancelación');

    expect(top).toHaveTextContent('Atlas Consulting');
    expect(top).toHaveTextContent('Descuento por fidelidad');
    expect(declining).toHaveTextContent('Brightline Studio');
    expect(declining).toHaveTextContent('17 h (antes 40 h)');
    expect(declining).toHaveTextContent('Cedar Legal');
    expect(declining).toHaveTextContent('Promoción de retención');
    expect(lowUsage).toHaveTextContent('Cedar Legal');
    expect(lowUsage).toHaveTextContent('Incentivo de reactivación');
    expect(cancellation).toHaveTextContent('Driftwood Logistics');
    expect(cancellation).toHaveTextContent('50 % canceladas');
    expect(cancellation).toHaveTextContent('Revisar política de cancelación');
  });

  it('says when a segment has no companies', async () => {
    server.use(
      http.get('/api/v1/admin/metrics/segments', () =>
        HttpResponse.json({
          ...segments,
          segments: segments.segments.map((segment) =>
            segment.segment === 'top' ? { ...segment, companies: [] } : segment,
          ),
        }),
      ),
      ...metricsHandlers(),
    );
    await openMetrics();

    expect(await segmentCard('Top')).toHaveTextContent('Ninguna empresa en este segmento.');
  });
});

describe('Cross suggestion in the dashboard', () => {
  it('offers the least occupied slots in the low usage card', async () => {
    server.use(...metricsHandlers());
    await openMetrics();

    expect(await segmentCard('Bajo uso')).toHaveTextContent(
      'Ofrecer las franjas con menos ocupación: Lun 08:00, Lun 08:30, Lun 13:30',
    );
  });
});

describe('Dashboard on narrow screens', () => {
  let restoreScreen: () => void;

  beforeEach(() => {
    restoreScreen = simulateNarrowScreen();
  });

  afterEach(() => {
    restoreScreen();
  });

  it('shows the days as columns of the heatmap', async () => {
    server.use(...metricsHandlers());
    await openMetrics();

    const grid = await screen.findByRole('grid', { name: 'Ocupación por día y horario' });

    expect(
      within(grid)
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual(['Lun', 'Mar', 'Mié', 'Jue', 'Vie']);
    expect(within(grid).getAllByRole('row')).toHaveLength(25);
  });
});
