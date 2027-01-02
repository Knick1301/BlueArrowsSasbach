import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'

// Bildet den Proxy nach: je Jahr die Zahl der Tabellen oder ein Fehlerstatus
const mitSaisons = (saisons: Record<number, number>) =>
  vi.stubGlobal(
    'fetch',
    vi.fn<(url: string) => Promise<Response>>(async (url) => {
      const season = Number(new URL(url, 'http://localhost').searchParams.get('saison'))
      const wert = saisons[season] ?? 404
      if (wert >= 400) return new Response('{}', { status: wert })
      const tables = Array.from({ length: wert }, () => ({
        league: { name: `Liga ${season}`, code: 'x' },
        placements: [],
        modifications: [],
      }))
      return Response.json({ season, team: '1-herren', tables })
    }),
  )

const lade = async (team = ref<string | undefined>('1-herren'), nurFruehere = false) => {
  const { useIshdTables } = await import('../useIshd')
  const ergebnis = effectScope().run(() => useIshdTables(team, nurFruehere))!
  await flushPromises()
  return ergebnis
}

beforeEach(() => {
  vi.resetModules()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2027, 5, 1))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('useIshdTables', () => {
  it('bietet die aktuelle und die letzten drei Saisons an, die neueste zuerst', async () => {
    mitSaisons({ 2027: 1, 2026: 1, 2025: 1, 2024: 1, 2023: 1 })
    const { seasons, season, tables, loading } = await lade()
    expect(seasons.value).toEqual([2027, 2026, 2025, 2024])
    expect(season.value).toBe(2027)
    expect(loading.value).toBe(false)

    season.value = 2025
    expect(tables.value[0]?.league.name).toBe('Liga 2025')
  })

  it('bietet die Jahre schon an, bevor ISHD geantwortet hat', async () => {
    vi.stubGlobal('fetch', () => new Promise(() => {}))
    const { seasons, season, loading } = await lade()
    expect(seasons.value).toEqual([2027, 2026, 2025, 2024])
    expect(season.value).toBe(2027)
    expect(loading.value).toBe(true)
  })

  it('beginnt ohne Spielbetrieb mit der letzten gespielten Saison', async () => {
    mitSaisons({ 2027: 1, 2026: 0, 2025: 1, 2024: 1 })
    const { seasons, season, tables } = await lade(undefined, true)
    expect(seasons.value).toEqual([2025, 2024])
    expect(season.value).toBe(2025)
    expect(tables.value).toHaveLength(1)
  })

  it('bietet ohne Spielbetrieb und ohne frühere Saisons nichts an', async () => {
    mitSaisons({ 2027: 0, 2026: 0, 2025: 0, 2024: 404 })
    const { seasons } = await lade(undefined, true)
    expect(seasons.value).toEqual([])
  })

  it('startet auch ohne Tabelle mit der aktuellen Saison', async () => {
    mitSaisons({ 2027: 0, 2026: 2, 2025: 404, 2024: 1 })
    const { seasons, season, tables, error } = await lade()
    expect(seasons.value).toEqual([2027, 2026, 2024])
    expect(season.value).toBe(2027)
    expect(tables.value).toEqual([])
    expect(error.value).toBeNull()

    season.value = 2026
    expect(tables.value).toHaveLength(2)
  })

  it('zeigt keinen Fehler, wenn ISHD die Saison noch nicht kennt', async () => {
    mitSaisons({ 2026: 1 })
    const { seasons, season, error } = await lade()
    expect(seasons.value).toEqual([2027, 2026])
    expect(season.value).toBe(2027)
    expect(error.value).toBeNull()
  })

  it('meldet einen Fehler, wenn ISHD nicht erreichbar ist', async () => {
    mitSaisons({ 2027: 502, 2026: 502, 2025: 502, 2024: 502 })
    const { seasons, error, loading } = await lade()
    expect(seasons.value).toEqual([2027])
    expect(error.value).toContain('ISHD')
    expect(loading.value).toBe(false)
  })

  it('setzt die Auswahl beim Wechsel des Teams zurück', async () => {
    mitSaisons({ 2027: 1, 2026: 1 })
    const team = ref<string | undefined>('1-herren')
    const { season, seasons } = await lade(team)
    season.value = 2026
    team.value = '1-jugend'
    await flushPromises()
    expect(season.value).toBe(2027)
    expect(seasons.value).toEqual([2027, 2026])
  })
})
