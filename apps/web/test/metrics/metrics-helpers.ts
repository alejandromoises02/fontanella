import { screen } from '@testing-library/react';
import { renderApp } from '../render-app';

export function trackMetrics() {
  const requests: { endpoint: string; query: Record<string, string> }[] = [];
  return {
    requests,
    last: (endpoint: string) =>
      [...requests].reverse().find((request) => request.endpoint === endpoint)?.query,
    onRequest: (endpoint: string, query: URLSearchParams) =>
      requests.push({ endpoint, query: Object.fromEntries(query.entries()) }),
  };
}

export async function openMetrics(path = '/admin/metrics') {
  const rendered = renderApp(path);
  await screen.findByRole('heading', { name: 'Métricas' });
  return rendered;
}
