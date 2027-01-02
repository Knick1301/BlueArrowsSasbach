import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ladeSpieleAusTerminen, ladeTeamSpiel, ladeTermine } from '../useTermine'

const { get } = vi.hoisted(() => ({ get: vi.fn<(pfad: string) => Promise<unknown>>() }))

vi.mock('@storyblok/vue', () => ({ useStoryblokApi: () => ({ get }) }))
vi.mock('@/composables/useIshd', () => ({
  loadGamesForTeams: async () => ({ games: [], failed: false }),
}))

// Bildet die Storyblok-API nach: nicht aufgeführte Stories fehlen (404)
const mitStories = (stories: Record<string, Record<string, unknown>>) =>
  get.mockImplementation(async (pfad) => {
    if (pfad === 'cdn/stories') return { data: { stories: [] } }
    const content = stories[pfad.replace('cdn/stories/', '')]
    if (!content) throw new Error('404')
    return { data: { story: { content } } }
  })

const mitTerminen = (...termine: Record<string, unknown>[]) =>
  mitStories({ 'aktuelles/termine': { component: 'terminPage', termine } })

const turnier = {
  component: 'termin',
  title: 'Sommerturnier',
  date: '2027-07-04 10:00',
  dateEnd: '',
  time: '10:00',
  location: 'Sasbach',
  category: 'turnier',
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2027, 6, 1, 12))
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  get.mockReset()
})

describe('ladeTermine', () => {
  it('lädt allgemeine Termine aus der Story aktuelles/termine', async () => {
    mitTerminen(turnier)
    const termine = await ladeTermine()
    expect(termine).toHaveLength(1)
    expect(termine[0]).toMatchObject({
      titel: 'Sommerturnier',
      kategorie: 'Turnier',
      tag: 4,
      beschreibung: 'Sonntag · 10:00 Uhr · Sasbach',
      countdown: 'In 3 Tagen',
    })
  })

  it('nimmt das Bild eines Termins, ein leeres Bildfeld stört nicht', async () => {
    const filename = 'https://a.storyblok.com/f/1/turnier.jpg'
    mitTerminen(
      { ...turnier, image: { filename } },
      { ...turnier, image: { filename: '' } },
      turnier,
    )
    const termine = await ladeTermine()
    expect(termine.map((termin) => termin.bild)).toEqual([filename, undefined, undefined])
  })

  it('zeigt mehrtägige Termine bis zum letzten Tag', async () => {
    mitTerminen({ ...turnier, dateEnd: '2027-07-06 16:00' })
    vi.setSystemTime(new Date(2027, 6, 6, 20))
    const [termin] = await ladeTermine()
    expect(termin?.beschreibung).toContain('4. Juli – 6. Juli 2027')
    expect(termin?.countdown).toBe('Läuft gerade')

    vi.setSystemTime(new Date(2027, 6, 7, 8))
    expect(await ladeTermine()).toEqual([])
  })

  it('macht die Kategorie lesbar und nutzt sonst „Sonstiges“', async () => {
    mitTerminen(
      { ...turnier, category: 'vereinsfest' },
      { ...turnier, category: '' },
      { ...turnier, category: undefined },
    )
    expect((await ladeTermine()).map((t) => t.kategorie)).toEqual([
      'Vereinsfest',
      'Sonstiges',
      'Sonstiges',
    ])
  })

  it('schreibt „Uhr“ nicht doppelt und lässt eine leere Uhrzeit weg', async () => {
    mitTerminen({ ...turnier, time: '14 Uhr' }, { ...turnier, time: '' })
    expect((await ladeTermine()).map((t) => t.beschreibung)).toEqual([
      'Sonntag · 14 Uhr · Sasbach',
      'Sonntag · Sasbach',
    ])
  })

  it('übergeht Termine ohne Datum', async () => {
    mitTerminen({ component: 'termin' }, { ...turnier, date: '' }, turnier)
    expect(await ladeTermine()).toHaveLength(1)
  })

  it('lädt die übrigen Termine auch ohne die Story aktuelles/termine', async () => {
    mitStories({
      'events/inlinedisco': { dates: [{ date: '2027-07-10 19:00', time: '19:00' }] },
      'events/burgerista': {
        dates: [{ date: '2027-07-11 12:00', date_end: '2027-07-12 12:00', title: 'Burgertag' }],
      },
      'skating/schuleferien': {
        dates: [{ ferienDatumStart: '2027-08-02 09:00', ferienDatumEnde: '2027-08-06 12:00' }],
      },
    })
    expect((await ladeTermine()).map((t) => [t.kategorie, t.titel, t.beschreibung])).toEqual([
      ['Inline Disco', 'Inline Disco', 'Samstag · 19:00 Uhr'],
      ['Burgerista', 'Burgertag', '11. Juli – 12. Juli 2027'],
      ['Ferienprogramm', 'Ferienprogramm', '2. August – 6. August 2027 · 09:00 bis 12:00 Uhr'],
    ])
  })
})

describe('ladeSpieleAusTerminen', () => {
  const spiel = { ...turnier, title: 'Kirrweiler Knights vs. Blue Arrows Sasbach' }

  it('teilt den Titel bei „vs.“ in Heim und Gast', async () => {
    mitTerminen(spiel, { ...spiel, title: 'Blue Arrows Sasbach vs Kirrweiler Knights' })
    const [auswaerts, heim] = await ladeSpieleAusTerminen()
    expect(auswaerts).toMatchObject({
      label: 'Turnier',
      heim: 'Kirrweiler Knights',
      gast: 'Blue Arrows Sasbach',
      uhrzeit: '10:00 Uhr',
      ort: 'Sasbach',
      heimspiel: false,
    })
    expect(auswaerts?.heimLogo).toBeUndefined()
    expect(auswaerts?.gastLogo).toBeTruthy()
    expect(heim?.heimspiel).toBe(true)
  })

  it('nimmt die Logos der Teams, bei uns sonst das Vereinslogo', async () => {
    const logo = (name: string) => ({ filename: `https://a.storyblok.com/f/1/${name}.png` })
    mitTerminen(
      { ...spiel, logoHeim: logo('kirrweiler'), logoGast: { filename: '' } },
      { ...spiel, logoHeim: logo('kirrweiler'), logoGast: logo('anderes') },
    )
    const [ohne, mit] = await ladeSpieleAusTerminen()
    expect(ohne?.heimLogo).toContain('kirrweiler.png')
    expect(ohne?.gastLogo).toMatch(/BASlogo/)
    expect(mit?.gastLogo).toContain('anderes.png')
    // Auf der Terminseite steht das Logo des Gegners
    expect((await ladeTermine())[0]).toMatchObject({
      heim: 'Kirrweiler Knights',
      gast: 'Blue Arrows Sasbach',
      logo: ohne?.heimLogo,
    })
  })

  it('zeigt Turniere auch ohne Gegner', async () => {
    mitTerminen(turnier)
    const [eintrag] = await ladeSpieleAusTerminen()
    expect(eintrag).toMatchObject({ heim: 'Sommerturnier', heimspiel: false })
    expect(eintrag?.gast).toBeUndefined()
  })

  it('nimmt Freundschafts- und Pokalspiele, aber keine Vereinsfeste', async () => {
    mitTerminen(
      { ...spiel, category: 'freundschaftsspiel' },
      { ...spiel, category: 'pokalspiel' },
      { ...spiel, category: '' },
      { ...turnier, title: 'Sommerfest', category: 'vereinsfest' },
      { ...turnier, title: 'Versammlung', category: '' },
    )
    expect((await ladeSpieleAusTerminen()).map((s) => s.label)).toEqual([
      'Freundschaftsspiel',
      'Pokalspiel',
      'Spiel',
    ])
  })

  it('zeigt Spiele bis zum letzten Tag und danach nicht mehr', async () => {
    mitTerminen({ ...turnier, dateEnd: '2027-07-05 16:00', time: '' })
    vi.setSystemTime(new Date(2027, 6, 5, 20))
    expect((await ladeSpieleAusTerminen())[0]?.uhrzeit).toBe('')
    vi.setSystemTime(new Date(2027, 6, 6, 8))
    expect(await ladeSpieleAusTerminen()).toEqual([])
  })

  it('bleibt leer, wenn die Story fehlt', async () => {
    mitStories({})
    expect(await ladeSpieleAusTerminen()).toEqual([])
  })
})

describe('ladeTeamSpiel', () => {
  it('nimmt das früheste kommende Spiel des ausgewählten Teams', async () => {
    mitTerminen(
      { ...turnier, title: 'Später', team: 'schueler', date: '2027-08-01 10:00' },
      { ...turnier, title: 'Früher', team: 'schueler' },
      { ...turnier, title: 'Vorbei', team: 'schueler', date: '2027-06-01 10:00' },
      { ...turnier, title: 'Anderes Team', team: 'jugend', date: '2027-07-02 10:00' },
      { ...turnier, title: 'Ohne Team', team: '', date: '2027-07-02 10:00' },
    )
    expect((await ladeTeamSpiel('schueler'))?.heim).toBe('Früher')
    expect(await ladeTeamSpiel('herren')).toBeNull()
  })
})
