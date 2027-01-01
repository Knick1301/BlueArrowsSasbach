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
      if (!response.ok) throw new Error(`ISHD-Proxy antwortet mit ${response.status}`)
      return (await response.json()) as T
    })
    pending.catch(() => requests.delete(key))
    requests.set(key, pending)
  }
  return pending
}

export const useIshdSchedule = (team: MaybeRefOrGetter<string | undefined>) => {
  const data = shallowRef<IshdSchedule | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  watchEffect(async () => {
    const current = toValue(team)
    data.value = null
    error.value = null
    if (!current) return

    loading.value = true
    try {
      const result = await request<IshdSchedule>('spielplan', current)
      if (toValue(team) === current) data.value = result
    } catch (e) {
      console.error(`ISHD-Spielplan für "${current}" konnte nicht geladen werden.`, e)
      if (toValue(team) === current) error.value = 'Daten von ISHD konnten nicht geladen werden.'
    } finally {
      if (toValue(team) === current) loading.value = false
    }
  })

  return { data, loading, error }
}

const FRUEHERE_SAISONS = 3

// Tabellen der aktuellen und der letzten Saisons, zur Auswahl stehen nur Jahre mit Tabelle.
// Vorausgewählt ist das neueste, am Jahresanfang also noch das letzte.
export const useIshdTables = (team: MaybeRefOrGetter<string | undefined>) => {
  const alle = shallowRef<IshdTables[]>([])
  const auswahl = ref<number>()
  const loading = ref(false)
  const error = ref<string | null>(null)

  watchEffect(async () => {
    const current = toValue(team)
    alle.value = []
    auswahl.value = undefined
    error.value = null
    loading.value = !!current
    if (!current) return

    const jahr = new Date().getFullYear()
    const lade = async (saisons: number[]) => {
      const antworten = await Promise.allSettled(
        saisons.map((saison) => request<IshdTables>('tabelle', current, saison)),
      )
      if (toValue(team) !== current) return false
      const mitTabelle = antworten.flatMap((antwort) =>
        antwort.status === 'fulfilled' && antwort.value.tables.length ? [antwort.value] : [],
      )
      alle.value = [...alle.value, ...mitTabelle]
      return antworten.some((antwort) => antwort.status === 'fulfilled')
    }

    // Erst die aktuelle Saison, damit sie nicht auf die alten warten muss
    const aktuelleDa = await lade([jahr])
    if (toValue(team) !== current) return
    const fruehereDa = await lade(Array.from({ length: FRUEHERE_SAISONS }, (_, i) => jahr - 1 - i))
    if (toValue(team) !== current) return

    if (!aktuelleDa && !fruehereDa) error.value = 'Daten von ISHD konnten nicht geladen werden.'
    loading.value = false
  })

  const seasons = computed(() => alle.value.map((eintrag) => eintrag.season))
  const season = computed({
    get: () => auswahl.value ?? seasons.value[0],
    set: (wert) => {
      auswahl.value = wert
    },
  })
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
