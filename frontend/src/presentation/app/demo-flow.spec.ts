import { act, createElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { loginWithPassword } from '../../infrastructure/api/auth-api';
import { fetchReportingOverview } from '../../infrastructure/api/reporting-api';
import {
  createRequest,
  searchTickets,
} from '../../infrastructure/api/ticketing-api';
import { readStoredAuthSession } from '../../infrastructure/auth/session-storage';
import { demoAccessToken } from '../../infrastructure/demo/demo-api';
import { navigateTo } from '../../infrastructure/routing/browser-router';
import { App } from './app';

it('opens and resets the agent demo without sending network requests', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.stubEnv('VITE_SUPABASE_URL', 'https://supabase.example.invalid');
  vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'test-key');
  const fetch = vi.fn().mockRejectedValue(new Error('Network disabled'));
  vi.stubGlobal('fetch', fetch);
  window.history.replaceState({}, '', '/login');
  const container = document.createElement('div');
  document.body.append(container);
  let root = createRoot(container);
  const app = createElement(StrictMode, null, createElement(App));

  function button(label: string) {
    const element = [...container.querySelectorAll('button')].find(
      (candidate) => candidate.textContent?.trim() === label,
    );
    if (!element) throw new Error(`Missing button: ${label}`);
    return element;
  }

  try {
    await act(async () => root.render(app));
    await act(async () => button('Essayer la démo sans compte').click());

    expect(window.location.pathname).toBe('/agent/tickets');
    expect(container.textContent).toMatch(/32\s*tickets/);
    expect(readStoredAuthSession()).toBeNull();
    await act(async () => button('Nouveau ticket').click());
    await act(async () => button("Creer un ticket d'incident").click());
    expect(
      container.querySelector('.ticket-creation-panel h2')?.textContent,
    ).toBe('Creer un incident');
    await act(async () => button('Nouveau ticket').click());
    await act(async () => button('Creer un ticket de demande').click());
    expect(
      container.querySelector('.ticket-creation-panel h2')?.textContent,
    ).toBe('Creer une demande');
    expect(
      container.querySelector('.ticket-creation-panel form'),
    ).not.toBeNull();
    await expect(
      loginWithPassword('camille@example.invalid', 'test'),
    ).rejects.toThrow();

    await createRequest(demoAccessToken, {
      categoryId: 'hardware',
      description: 'Un clavier pour le poste de test.',
      priorityId: 'p3',
      title: 'Demande temporaire',
    });
    const tickets = await searchTickets(demoAccessToken, {
      q: 'Demande temporaire',
    });
    expect(tickets).toHaveLength(1);

    await act(async () => root.unmount());
    root = createRoot(container);
    await act(async () => root.render(app));
    expect(window.location.pathname).toBe('/agent/requests/new');
    expect(
      container.querySelector('.ticket-creation-panel form'),
    ).not.toBeNull();
    await expect(
      searchTickets(demoAccessToken, { q: 'Demande temporaire' }),
    ).resolves.toHaveLength(1);

    await act(async () => navigateTo('/parc/cis'));
    expect(container.textContent).toContain('Portable Support 01');

    await act(async () => button('Tableau de bord').click());
    expect(window.location.pathname).toBe('/reports');
    const total = container.querySelector('.reports-dashboard-kpi strong');
    expect(Number(total?.textContent)).toBeGreaterThan(1);
    expect(
      container.querySelector('svg[aria-label="Repartition des tickets"]'),
    ).not.toBeNull();
    const report = await fetchReportingOverview(demoAccessToken, {
      assignedToUserId: 'demo-agent',
    });
    expect(report.totals).toMatchObject({
      total: 32,
      incidents: 16,
      requests: 16,
    });

    await act(async () => button('Quitter la démo').click());

    expect(window.location.pathname).toBe('/login');
    await act(async () => button('Essayer la démo sans compte').click());
    const seedTickets = await searchTickets(demoAccessToken, {
      includeClosed: true,
    });
    expect(seedTickets).toHaveLength(32);
    expect(new Set(seedTickets.map((ticket) => ticket.categoryId)).size).toBe(
      12,
    );
    expect(new Set(seedTickets.map((ticket) => ticket.channelId)).size).toBe(3);
    await expect(
      searchTickets(demoAccessToken, { categoryId: 'security' }),
    ).resolves.toEqual([
      expect.objectContaining({
        title: 'Courriel de phishing signalé par la comptabilité',
      }),
    ]);
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    const exit = [...container.querySelectorAll('button')].find(
      (candidate) => candidate.textContent?.trim() === 'Quitter la démo',
    );
    if (exit) await act(async () => exit.click());
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});
