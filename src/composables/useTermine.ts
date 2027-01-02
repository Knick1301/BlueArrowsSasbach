import { useStoryblokApi } from '@storyblok/vue'
import type { RouteLocationRaw } from 'vue-router'
import { STORYBLOK_VERSION } from '@/storyblok'
import { loadGamesForTeams, type LabeledGame } from '@/composables/useIshd'
import { ishdTeamsFromStories, isHomeGame, isUpcoming, logoUrl, type TeamStory } from '@/utils/ishd'
import { parseStoryblokDatum, terminBild, type StoryblokBild } from '@/utils/disco'
import { resizeImage } from '@/utils/methods'
import basLogo from '@/assets/BASlogo.webp'

type RawDate = Record<string, unknown>

interface EventStory {
  dates: RawDate[]
  image?: StoryblokBild
}

export interface TerminEintrag {
  id: string
  kategorie: string
  team?: string
  titel: string
  heim?: string
  gast?: string
  start: Date
  tag: number
  monat: string
  beschreibung: string
  countdown?: string
  logo?: string
  /** Bild im Querformat für den großen Kasten auf der Terminseite */
  bild?: string
  to?: RouteLocationRaw
}

/** Spiel für „Nächste Spiele“ auf der Startseite, von ISHD oder aus den Terminen */
export interface SpielEintrag {
  id: string
  start: Date
  label: string
  datum: string
  /** Fehlt bei ISHD-Spielen, dort steht die Uhrzeit im Datum. Leer: noch keine Uhrzeit bekannt */
  uhrzeit?: string
  heim: string
  /** Fehlt bei Turnieren ohne festen Gegner */
  gast?: string
  heimLogo?: string
  gastLogo?: string
  ort?: string
  heimspiel: boolean
  /** Slug der Teamseite, auf der das Spiel auch stehen soll, z. B. „schueler“ */
  team?: string
}

// Arten von Terminen, die als Spiel zählen. Andere zählen nur mit „vs.“ im Titel.
const SPIEL_ARTEN = ['turnier', 'freundschaftsspiel', 'pokalspiel', 'pokal', 'testspiel']

export const KATEGORIE_REIHENFOLGE = ['Heimspiele', 'Inline Disco', 'Burgerista', 'Ferienprogramm']

const ladeDates = async (
  storyblokApi: ReturnType<typeof useStoryblokApi>,
  slug: string,
  feldName = 'dates',
): Promise<EventStory> => {
  try {
    const { data } = await storyblokApi.get(`cdn/stories/${slug}`, { version: STORYBLOK_VERSION })
    return {
      dates: (data.story.content[feldName] as RawDate[] | undefined) ?? [],
      image: data.story.content.image as StoryblokBild | undefined,
    }
  } catch (e) {
    console.error(`Storyblok-Story "${slug}" konnte nicht geladen werden.`, e)
    return { dates: [] }
  }
}

const ladeStories = async (
  storyblokApi: ReturnType<typeof useStoryblokApi>,
): Promise<TeamStory[]> => {
  try {
    const { data } = await storyblokApi.get('cdn/stories', {
      version: STORYBLOK_VERSION,
      // Ohne Filter füllen die News die 100 Einträge und die Teams fehlen
      starts_with: 'teams/',
      per_page: 100,
    })
    return data.stories as TeamStory[]
  } catch (e) {
    console.error('Storyblok-Stories konnten nicht geladen werden.', e)
    return []
  }
}

const parseDatum = parseStoryblokDatum

const feld = (raw: RawDate, ...keys: string[]) =>
  keys.map((key) => raw[key]).find((wert): wert is string => typeof wert === 'string' && !!wert)

// Storyblok liefert bei Auswahlfeldern den Rohwert, z. B. „turnier“
const kategorieName = (raw: RawDate) => {
  const wert = feld(raw, 'category', 'kategorie')?.trim()
  return wert ? wert.charAt(0).toUpperCase() + wert.slice(1) : 'Sonstiges'
}

const heuteFrueh = () => {
  const heute = new Date()
  heute.setHours(0, 0, 0, 0)
  return heute
}

const monatKurz = (datum: Date) =>
  datum.toLocaleDateString('de-DE', { month: 'short' }).replace('.', '')
export const wochentag = (datum: Date) => datum.toLocaleDateString('de-DE', { weekday: 'long' })
const uhrzeitVon = (datum: Date) =>
  datum.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })

export const monatLang = (datum: Date) => datum.toLocaleDateString('de-DE', { month: 'long' })

const countdownText = (start: Date): string | undefined => {
  const startTag = new Date(start.getFullYear(), start.getMonth(), start.getDate())
  const tage = Math.round((startTag.getTime() - heuteFrueh().getTime()) / 86_400_000)
  if (tage < 0) return 'Läuft gerade'
  if (tage === 0) return 'Heute'
  if (tage === 1) return 'Morgen'
  if (tage <= 60) return `In ${tage} Tagen`
  return undefined
}

const uhrzeitText = (raw: RawDate) => {
  const uhrzeit = feld(raw, 'time', 'uhrzeit')
  return uhrzeit && !/uhr/i.test(uhrzeit) ? `${uhrzeit} Uhr` : (uhrzeit ?? '')
}

const zeitraumText = (start: Date, ende: Date) =>
  `${start.toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })} – ${ende.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' })}`

const istUnserTeam = (name: string) => /sasbach|blue\s*arrows/i.test(name)

const teamLogo = (raw: RawDate, name: string, feldName: 'logoHeim' | 'logoGast') => {
  const eigenes = (raw[feldName] as StoryblokBild | undefined)?.filename
  if (eigenes) return resizeImage(eigenes, 200)
  return istUnserTeam(name) ? basLogo : undefined
}

// Titel wie „Kirrweiler Knights vs. Blue Arrows Sasbach“ in Heim und Gast teilen
const paarung = (raw: RawDate) => {
  const teams = (feld(raw, 'title') ?? '').trim().split(/\s+vs\.?\s+/i)
  const [heim, gast] = teams
  if (!heim || !gast || teams.length !== 2) return null
  return {
    heim,
    gast,
    heimLogo: teamLogo(raw, heim, 'logoHeim'),
    gastLogo: teamLogo(raw, gast, 'logoGast'),
    heimspiel: istUnserTeam(heim),
  }
}

const eventTermin = (
  raw: RawDate,
  id: string,
  kategorie: string,
  fallbackTitel: string,
  to?: RouteLocationRaw,
  fallbackBild?: StoryblokBild,
): TerminEintrag | null => {
  const start = parseDatum(feld(raw, 'date', 'datum'))
  const ende = parseDatum(feld(raw, 'date_end', 'dateEnd'))
  if (!start || (ende ?? start) < heuteFrueh()) return null

  const eigenesBild = (raw.image ?? raw.bild) as StoryblokBild | undefined
  const teams = paarung(raw)
  const mehrtaegig = ende !== null && ende.toDateString() !== start.toDateString()
  const ort = feld(raw, 'location', 'standort')
  const beschreibung = [
    mehrtaegig ? zeitraumText(start, ende) : wochentag(start),
    uhrzeitText(raw),
    ort ?? '',
  ]
    .filter(Boolean)
    .join(' · ')

  return {
    id,
    kategorie,
    titel: feld(raw, 'title', 'titel') ?? fallbackTitel,
    start,
    tag: start.getDate(),
    monat: monatKurz(start),
    beschreibung,
    countdown: countdownText(start),
    heim: teams?.heim,
    gast: teams?.gast,
    logo: teams?.heimspiel ? teams.gastLogo : teams?.heimLogo,
    // Allgemeine Termine haben nur ein Bild (image), Discos eines je Format
    bild: terminBild(raw, 'quer', eigenesBild?.filename ? eigenesBild : fallbackBild),
    to,
  }
}

const ferienTermin = (raw: RawDate, index: number): TerminEintrag | null => {
  const start = parseDatum(raw.ferienDatumStart)
  const ende = parseDatum(raw.ferienDatumEnde) ?? start
  if (!start || !ende || ende < heuteFrueh()) return null

  const zeitraum = zeitraumText(start, ende)

  return {
    id: `ferien-${index}`,
    kategorie: 'Ferienprogramm',
    titel: 'Ferienprogramm',
    start,
    tag: start.getDate(),
    monat: monatKurz(start),
    beschreibung: `${zeitraum} · ${uhrzeitVon(start)} bis ${uhrzeitVon(ende)} Uhr`,
    countdown: countdownText(start),
    to: { name: 'schuleFerien' },
  }
}

const heimspielTermin = ({ game, label, teamPath }: LabeledGame): TerminEintrag | null => {
  if (!isHomeGame(game) || !isUpcoming(game, heuteFrueh())) return null
  const start = new Date(game.date_time)

  const heim = game.home_team.full_name
  const gast = game.away_team.full_name

  return {
    id: `spiel-${game.id}`,
    kategorie: 'Heimspiele',
    team: label,
    titel: `${heim} vs. ${gast}`,
    heim,
    gast,
    start,
    tag: start.getDate(),
    monat: monatKurz(start),
    beschreibung: [label, wochentag(start), `${uhrzeitVon(start)} Uhr`, game.venue]
      .filter(Boolean)
      .join(' · '),
    countdown: countdownText(start),
    logo: logoUrl(game.away_team),
    to: teamPath,
  }
}

const spielAusTermin = (raw: RawDate, index: number): SpielEintrag | null => {
  const datum = feld(raw, 'date')
  const start = parseDatum(datum)
  const ende = parseDatum(feld(raw, 'dateEnd')) ?? start
  if (!datum || !start || !ende || ende < heuteFrueh()) return null

  const art = kategorieName(raw)
  const titel = feld(raw, 'title')?.trim() || art
  const teams = paarung(raw)
  if (!teams && !SPIEL_ARTEN.includes(art.toLowerCase())) return null

  const bild = (raw.image as StoryblokBild | undefined)?.filename || undefined

  return {
    id: `termin-${index}`,
    start,
    label: art === 'Sonstiges' ? 'Spiel' : art,
    datum,
    uhrzeit: uhrzeitText(raw),
    ort: feld(raw, 'location'),
    team: feld(raw, 'team'),
    ...(teams ?? {
      heim: titel,
      heimLogo: bild ? resizeImage(bild, 200) : basLogo,
      heimspiel: false,
    }),
  }
}

/** Freundschaftsspiele, Pokalspiele und Turniere aus den allgemeinen Terminen */
export const ladeSpieleAusTerminen = async (): Promise<SpielEintrag[]> => {
  const { dates } = await ladeDates(useStoryblokApi(), 'aktuelles/termine', 'termine')
  return dates.map(spielAusTermin).filter((spiel): spiel is SpielEintrag => spiel !== null)
}

/** Nächstes Spiel eines Teams aus den allgemeinen Terminen, dort unter „Team“ ausgewählt */
export const ladeTeamSpiel = async (teamSlug: string): Promise<SpielEintrag | null> =>
  (await ladeSpieleAusTerminen())
    .filter(({ team }) => team === teamSlug)
    .sort((a, b) => a.start.getTime() - b.start.getTime())[0] ?? null

export const ladeTermine = async (): Promise<TerminEintrag[]> => {
  const storyblokApi = useStoryblokApi()
  const [disco, burger, ferien, manuell, stories] = await Promise.all([
    ladeDates(storyblokApi, 'events/inlinedisco'),
    ladeDates(storyblokApi, 'events/burgerista'),
    ladeDates(storyblokApi, 'skating/schuleferien'),
    ladeDates(storyblokApi, 'aktuelles/termine', 'termine'),
    ladeStories(storyblokApi),
  ])
  const { games: ishdSpiele } = await loadGamesForTeams(ishdTeamsFromStories(stories))

  return [
    ...ishdSpiele.map(heimspielTermin),
    // Bei Discos ohne eigenes Bild das Bild der Disco-Seite nehmen
    ...disco.dates.map((raw, i) =>
      eventTermin(
        raw,
        `disco-${i}`,
        'Inline Disco',
        'Inline Disco',
        { name: 'inlinedisco' },
        disco.image,
      ),
    ),
    ...burger.dates.map((raw, i) =>
      eventTermin(raw, `burger-${i}`, 'Burgerista', 'Burgerista', { name: 'burgerista' }),
    ),
    ...ferien.dates.map((raw, i) => ferienTermin(raw, i)),
    ...manuell.dates.map((raw, i) =>
      eventTermin(raw, `manuell-${i}`, kategorieName(raw), 'Termin'),
    ),
  ]
    .filter((termin): termin is TerminEintrag => termin !== null)
    .sort((a, b) => a.start.getTime() - b.start.getTime())
}
