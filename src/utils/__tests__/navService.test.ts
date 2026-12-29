import { describe, expect, it, vi } from 'vitest';
import type { Investment } from '../../types/finance';
import { fetchLatestNav, syncMutualFundNavs } from '../../services/navService';

describe('AMFI Mutual Fund NAV Auto-Refresh', () => {
  it('fetches and parses latest NAV for a valid scheme code', async () => {
    const mockFetch = vi.fn(async () =>
      new Response(
        JSON.stringify({
          meta: { scheme_name: 'Parag Parikh Flexi Cap Fund', scheme_code: 122639 },
          data: [{ date: '28-12-2026', nav: '85.4210' }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    ) as unknown as typeof fetch;

    const quote = await fetchLatestNav('122639', mockFetch);
    expect(quote.nav).toBeCloseTo(85.421, 4);
    expect(quote.schemeName).toContain('Parag Parikh');
  });

  it('updates valuation = units * latestNav and handles offline errors gracefully', async () => {
    const investments: Investment[] = [
      {
        id: 'mf1',
        name: 'PPFAS Flexi Cap',
        type: 'Mutual Funds',
        investedAmount: 100000,
        currentValue: 110000,
        amfiSchemeCode: '122639',
        units: 1500,
        lastUpdated: '2026-12-01',
      },
      {
        id: 'mf-fail',
        name: 'Offline Fund',
        type: 'Mutual Funds',
        investedAmount: 50000,
        currentValue: 55000,
        amfiSchemeCode: '999999',
        units: 100,
        lastUpdated: '2026-12-01',
      },
      {
        id: 'fd1',
        name: 'HDFC FD',
        type: 'Fixed Deposit (FD)',
        investedAmount: 50000,
        currentValue: 53000,
        lastUpdated: '2026-12-01',
      },
    ];

    const mockFetch = vi.fn(async (url: string | URL | Request) => {
      if (String(url).includes('122639')) {
        return new Response(
          JSON.stringify({ meta: { scheme_name: 'PPFAS' }, data: [{ date: '28-12-2026', nav: '90.00' }] }),
          { status: 200 }
        );
      }
      throw new TypeError('Failed to fetch');
    }) as unknown as typeof fetch;

    const res = await syncMutualFundNavs(investments, mockFetch);
    expect(res.skipped).toBe(1);
    expect(res.updated).toHaveLength(1);
    expect(res.updated[0].newValue).toBe(135000);
    expect(res.failed).toHaveLength(1);
    expect(res.failed[0].id).toBe('mf-fail');
  });
});
