import { computed, ref, shallowRef, watchEffect, type MaybeRefOrGetter, toValue } from 'vue'
import type { IshdGame, IshdSchedule, IshdTables } from '@/types/ishd'

const API_URL = import.meta.env.VITE_ISHD_API_URL || '/api/ishd'

const requests = new Map<string, Promise<unknown>>()

const request = <T>(typ: 'spielplan' | 'tabelle', team: string, saison?: number): Promise<T> => {
  const key = `${typ}:${team}:${saison ?? ''}`
  let pending = requests.get(key) as Promise<T> | undefined
  if (!pending) {
    const url =
      `${API_URL}?typ=${typ}&team=${encodeURIComponent(team)}` + (saison ? `&saison=${saison}` : '')
    pending = fetch(url).then(async (response) => {
      if (!response.ok) {
        const fehler = new Error(`ISHD-Proxy antwortet mit ${response.status}`)
        throw Object.assign(fehler, { status: response.status })
      }
      return (await response.json()) as T
    })
    pending.catch(() => requests.delete(key))
    requests.set(key, pending)
  }
  return pending
}

// Ohne saison die aktuelle, am Jahresanfang eventuell noch die vom Vorjahr (siehe Proxy)
export const useIshdSchedule = (
  team: MaybeRefOrGetter<string | undefined>,
  saison?: MaybeRefOrGetter<number | undefined>,
) => {
  const data = shallowRef<IshdSchedule | null>(null)
  let geladenesTeam: string | undefined
  const loading = ref(false)
  const error = ref<string | null>(null)

  watchEffect(async () => {
    const current = toValue(team)
    const jahr = toValue(saison)
    const nochAktuell = () => toValue(team) === current && toValue(saison) === jahr
    // Beim Wechsel der Saison bleiben die alten Spiele stehen, bis die neuen da sind
    if (current !== geladenesTeam) data.value = null
    geladenesTeam = current
    error.value = null
    loading.value = !!current
    if (!current) return

    try {
      const result = await request<IshdSchedule>('spielplan', current, jahr)
      if (nochAktuell()) data.value = result
    } catch (e) {
      console.error(`ISHD-Spielplan für "${current}" konnte nicht geladen werden.`, e)
      if (nochAktuell()) {
        data.value = null
        error.value = 'Daten von ISHD konnten nicht geladen werden.'
      }
    } finally {
      if (nochAktuell()) loading.value = false
    }
  })

  return { data, loading, error }
}

const FRUEHERE_SAISONS = 3

type Saisonstand = IshdTables | 'fehler'

// Tabellen der aktuellen und der letzten Saisons. Die Jahre stehen sofort zur Auswahl. Stellt sich
// heraus, dass es zu einem früheren keine Tabelle gibt, fällt es wieder weg. Die aktuelle Saison
// bleibt immer und ist vorausgewählt.
// Mit nurFruehere (Team ohne Spielbetrieb) fehlt die aktuelle. Die Auswahl bleibt dann leer, bis
// feststeht, welche Jahre es gibt, und beginnt mit dem neuesten davon.
export const useIshdTables = (
  team: MaybeRefOrGetter<string | undefined>,
  nurFruehere: MaybeRefOrGetter<boolean> = false,
) => {
  const jahr = new Date().getFullYear()
  const jahre = Array.from({ length: FRUEHERE_SAISONS + 1 }, (_, i) => jahr - i)
  const stand = shallowRef<Partial<Record<number, Saisonstand>>>({})
  const season = ref(jahr)
  const fertig = ref(false)

  const mitTabelle = (saison: number) => {
    const eintrag = stand.value[saison]
    return typeof eintrag === 'object' && eintrag.tables.length > 0
  }

  watchEffect(async () => {
    const current = toValue(team)
    const ohneAktuelle = toValue(nurFruehere)
    const nochAktuell = () => toValue(team) === current && toValue(nurFruehere) === ohneAktuelle
    stand.value = {}
    season.value = jahr
    fertig.value = false
    if (!current) return

    await Promise.all(
      jahre
        .filter((saison) => saison !== jahr || !ohneAktuelle)
        .map(async (saison) => {
          const eintrag = await request<IshdTables>('tabelle', current, saison).catch(
            (e): Saisonstand =>
              // 404: ISHD hat die Saison nicht angelegt
              e?.status === 404 ? { season: saison, team: current, tables: [] } : 'fehler',
          )
          if (nochAktuell()) stand.value = { ...stand.value, [saison]: eintrag }
        }),
    )
    if (!nochAktuell()) return
    if (ohneAktuelle) season.value = jahre.find(mitTabelle) ?? jahr
    fertig.value = true
  })

  const seasons = computed(() => {
    if (toValue(nurFruehere)) return fertig.value ? jahre.filter(mitTabelle) : []
    if (!toValue(team)) return [jahr]
    return jahre.filter(
      (saison) =>
        saison === jahr || saison === season.value || !stand.value[saison] || mitTabelle(saison),
    )
  })
  const gewaehlt = computed(() => stand.value[season.value])
  const tables = computed(() => (typeof gewaehlt.value === 'object' ? gewaehlt.value.tables : []))
  const loading = computed(() => !!toValue(team) && !gewaehlt.value && !fertig.value)
  const error = computed(() =>
    gewaehlt.value === 'fehler' ? 'Daten von ISHD konnten nicht geladen werden.' : null,
  )

  return { tables, seasons, season, loading, error }
}

export interface LabeledGame {
  game: IshdGame
  label: string
  teamPath: string
}

export interface IshdTeamRef {
  ishdTeam: string
  label: string
  teamPath: string
}

export const loadGamesForTeams = async (list: IshdTeamRef[]) => {
  const results = await Promise.allSettled(
    list.map((team) => request<IshdSchedule>('spielplan', team.ishdTeam)),
  )

  const games: LabeledGame[] = []
  results.forEach((result, index) => {
    const team = list[index]!
    if (result.status === 'fulfilled') {
      for (const game of result.value.games) {
        games.push({ game, label: team.label, teamPath: team.teamPath })
      }
    } else {
      console.error(
        `ISHD-Spielplan für "${team.ishdTeam}" konnte nicht geladen werden.`,
        result.reason,
      )
    }
  })

  const failed = list.length > 0 && results.every((result) => result.status === 'rejected')
  return { games, failed }
}

export const useIshdGamesForTeams = (teams: MaybeRefOrGetter<IshdTeamRef[]>) => {
  const games = shallowRef<LabeledGame[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

  watchEffect(async () => {
    const list = toValue(teams)
    loading.value = true
    error.value = null
    const result = await loadGamesForTeams(list)
    games.value = result.games
    if (result.failed) error.value = 'Daten von ISHD konnten nicht geladen werden.'
    loading.value = false
  })

  return { games, loading, error }
}
