// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from '../../../api/ishd'

const HREF = '/saison/2026/ligen/liga'
const SPIELPLAN = {
  pages: 1,
  _embedded: { schedule: [{ league: { name: 'Liga', _links: { self: { href: HREF } } } }] },
}

// Antwortet wie ISHD: bekannte Saisons mit Daten, alle anderen mit 404
const ishd = (saisons: number[], sonst = 404) =>
  vi.stubGlobal('fetch', async (adresse: string) => {
    if (adresse.endsWith(`${HREF}/tabelle.json`)) return Response.json({ placements: [{}] })
    return saisons.some((saison) => adresse.includes(`/spielplan/${saison}.json`))
      ? Response.json(SPIELPLAN)
      : new Response('{}', { status: sonst })
  })

const lade = async (parameter: string) => {
  const antwort = await GET(new Request(`https://x.de/api/ishd?team=1-herren&${parameter}`))
  return { status: antwort.status, daten: await antwort.json() }
}

describe('ISHD-Proxy', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2027, 0, 1, 12) })
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('zeigt nach Neujahr die letzte Saison, solange die neue fehlt', async () => {
    ishd([2026])
    expect((await lade('typ=spielplan')).daten).toMatchObject({ season: 2026, games: [{}] })
    expect((await lade('typ=tabelle')).daten).toMatchObject({ season: 2026, tables: [{}] })
  })

  it('wechselt zur neuen Saison, sobald ISHD sie kennt', async () => {
    ishd([2026, 2027])
    expect((await lade('typ=spielplan')).daten.season).toBe(2027)
  })

  it('weicht bei einer ausdrücklich gewählten Saison nicht aus', async () => {
    ishd([2026])
    expect((await lade('typ=spielplan&saison=2027')).status).toBe(404)
  })

  it('meldet Störungen bei ISHD statt alte Daten zu zeigen', async () => {
    ishd([2026], 500)
    expect((await lade('typ=spielplan')).status).toBe(502)
  })
})
