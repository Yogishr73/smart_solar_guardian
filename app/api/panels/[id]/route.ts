/**
 * app/api/panels/[id]/route.ts
 * GET  /api/panels/:id  — panel entity
 * PATCH /api/panels/:id — update notes / tags / pinned state
 */

import { type NextRequest } from 'next/server';
import { MOCK_PANELS_BY_ID } from '@/data/mockPanels';
import { ok, err }           from '@/lib/server/bootstrap';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

interface RouteContext {
  params: { id: string };
}

export async function GET(
  _req: NextRequest,
  ctx:  RouteContext,
): Promise<Response> {
  const panel = MOCK_PANELS_BY_ID[ctx.params.id];
  if (!panel) return err(404, `Panel ${ctx.params.id} not found`);
  return ok(panel);
}

export async function PATCH(
  req:  NextRequest,
  ctx:  RouteContext,
): Promise<Response> {
  const panel = MOCK_PANELS_BY_ID[ctx.params.id];
  if (!panel) return err(404, `Panel ${ctx.params.id} not found`);

  try {
    const body = await req.json() as Record<string, unknown>;

    // Only mutable fields — spec & hardware fields are immutable
    const allowed: (keyof typeof panel)[] = ['notes', 'tags'];
    const patched = { ...panel };
    for (const key of allowed) {
      if (key in body) (patched as Record<string, unknown>)[key] = body[key];
    }

    // Mutate the in-memory map (persists for session)
    Object.assign(MOCK_PANELS_BY_ID[ctx.params.id], patched);

    return ok(patched);
  } catch (e) {
    return err(400, 'Invalid JSON body');
  }
}
