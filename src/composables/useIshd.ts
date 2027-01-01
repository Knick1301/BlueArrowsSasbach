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

// Tabellen der aktuellen und der letzten Saisons. Die aktuelle steht immer zur Auswahl und ist
// vorausgewählt, auch wenn sie noch keine Tabelle hat, frühere Jahre nur mit Tabelle.
export const useIshdTables = (team: MaybeRefOrGetter<string | undefined>) => {
  const jahr = new Date().getFullYear()
  const alle = shallowRef<IshdTables[]>([])
  const season = ref(jahr)
  const loading = ref(false)
  const error = ref<string | null>(null)

  watchEffect(async () => {
    const current = toValue(team)
    alle.value = []
    season.value = jahr
    error.value = null
    loading.value = !!current
    if (!current) return

    const lade = (saison: number) => request<IshdTables>('tabelle', current, saison)

    // Erst die aktuelle Saison, damit sie nicht auf die alten warten muss
    const [aktuelle] = await Promise.allSettled([lade(jahr)])
    if (toValue(team) !== current) return
    if (aktuelle.status === 'fulfilled') alle.value = [aktuelle.value]
    // 404: ISHD hat die Saison noch nicht angelegt
    else if (aktuelle.reason?.status !== 404)
      error.value = 'Daten von ISHD konnten nicht geladen werden.'
    loading.value = false

    const fruehere = await Promise.allSettled(
      Array.from({ length: FRUEHERE_SAISONS }, (_, i) => lade(jahr - 1 - i)),
    )
    if (toValue(team) !== current) return
    alle.value = [
      ...alle.value,
      ...fruehere.flatMap((antwort) =>
        antwort.status === 'fulfilled' && antwort.value.tables.length ? [antwort.value] : [],
      ),
    ]
  })

  const seasons = computed(() => [
    jahr,
    ...alle.value.map((eintrag) => eintrag.season).filter((saison) => saison !== jahr),
  ])
  const tables = computed(
    () => alle.value.find((eintrag) => eintrag.season === season.value)?.tables ?? [],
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
