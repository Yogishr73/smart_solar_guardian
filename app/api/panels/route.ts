/**
 * app/api/panels/route.ts
 * GET /api/panels — list all panels with optional filters
 *   ?status=online|degraded|fault|offline|maintenance
 *   ?faultType=soiling|hot_spot|...
 *   ?inverterId=INV-001|INV-002
 *   ?page=1&pageSize=20
 */

import { type NextRequest } from 'next/server';
import { MOCK_PANELS }      from '@/data/mockPanels';
import type { SolarPanel }  from '@/types/panel';
import { PanelStatus, FaultType } from '@/types/panel';
import { ok, err }          from '@/lib/server/bootstrap';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '@/lib/utils/constants';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: NextRequest): Promise<Response> {
  try {
    const sp         = req.nextUrl.searchParams;
    const status     = sp.get('status')     as PanelStatus | null;
    const faultType  = sp.get('faultType')  as FaultType   | null;
    const inverterId = sp.get('inverterId');
    const page       = Math.max(1, parseInt(sp.get('page')     ?? '1',  10));
    const pageSize   = Math.min(
      Math.max(1, parseInt(sp.get('pageSize') ?? String(DEFAULT_PAGE_SIZE), 10)),
      MAX_PAGE_SIZE,
    );

    let panels: SolarPanel[] = [...MOCK_PANELS];

    if (status)     panels = panels.filter((p) => p.status    === status);
    if (faultType)  panels = panels.filter((p) => p.faultType === faultType);
    if (inverterId) panels = panels.filter((p) => p.inverterId === inverterId);

    const total   = panels.length;
    const start   = (page - 1) * pageSize;
    const paged   = panels.slice(start, start + pageSize);

    return ok(paged, {
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    });
  } catch (e) {
    return err(500, e instanceof Error ? e.message : 'Internal error');
  }
}
