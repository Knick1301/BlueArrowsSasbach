<script setup lang="ts">
import { computed } from 'vue'
import type { SpielEintrag } from '@/composables/useTermine'
import type { IshdGame } from '@/types/ishd'
import { formatDay, formatGameDate, isHomeGame, logoUrl, opponent } from '@/utils/ishd'

const props = defineProps<{
  game: IshdGame | null
  /** Spiel aus den Terminen, geht dem Ligaspiel vor */
  termin?: SpielEintrag | null
  /** Team spielt diese Saison nicht in der Liga */
  keinSpielbetrieb?: boolean
}>()

interface Anzeige {
  /** Fehlt bei Turnieren ohne festen Gegner */
  seite?: 'Heim' | 'Auswärts'
  zusatz: string
  name: string
  logo?: string
  datum: string
  ort?: string
  livestream?: string
}

const ausTermin = (termin: SpielEintrag): Anzeige => {
  const { heim, gast, heimspiel, label } = termin
  const basis = {
    datum: [formatDay(termin.start), termin.uhrzeit].filter(Boolean).join(' · '),
    ort: termin.ort,
  }
  if (!gast) return { ...basis, zusatz: label, name: heim, logo: termin.heimLogo }
  return {
    ...basis,
    seite: heimspiel ? 'Heim' : 'Auswärts',
    zusatz: `${label} ${heimspiel ? 'gegen' : 'bei'}`,
    name: heimspiel ? gast : heim,
    logo: heimspiel ? termin.gastLogo : termin.heimLogo,
  }
}

const ausLiga = (game: IshdGame): Anzeige => ({
  seite: isHomeGame(game) ? 'Heim' : 'Auswärts',
  zusatz: isHomeGame(game) ? 'gegen' : 'bei',
  name: opponent(game).full_name,
  logo: logoUrl(opponent(game)),
  datum: formatGameDate(game),
  ort: game.venue,
  livestream: (game.has_live_stream && game.live_stream_url) || undefined,
})

const spiel = computed(() => {
  if (props.termin) return ausTermin(props.termin)
  return props.game ? ausLiga(props.game) : null
})
</script>

<template>
  <div class="bg-[#032650] text-white rounded-xl shadow-sm p-5 flex flex-col gap-3">
    <div class="flex items-center justify-between gap-3">
      <span class="text-xs font-bold uppercase tracking-widest text-blue-200">
        {{ keinSpielbetrieb && !spiel ? 'Spielbetrieb' : 'Nächstes Spiel' }}
      </span>
      <span
        v-if="spiel?.seite"
        class="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded"
        :class="spiel.seite === 'Heim' ? 'bg-white text-[#032650]' : 'bg-blue-900 text-blue-100'"
      >
        {{ spiel.seite }}
      </span>
    </div>

    <template v-if="spiel">
      <div class="flex items-center gap-3">
        <img
          v-if="spiel.logo"
          :src="spiel.logo"
          alt=""
          class="w-12 h-12 object-contain bg-white rounded-full p-1.5 shrink-0"
        />
        <div class="min-w-0">
          <span class="block text-xs font-bold text-blue-200 uppercase tracking-wide">
            {{ spiel.zusatz }}
          </span>
          <span class="block text-lg font-black leading-tight break-words">
            {{ spiel.name }}
          </span>
        </div>
      </div>
      <p class="text-sm font-medium text-gray-200">{{ spiel.datum }}</p>
      <p v-if="spiel.ort" class="text-xs font-bold uppercase tracking-widest text-blue-200">
        @ {{ spiel.ort }}
      </p>
      <a
        v-if="spiel.livestream"
        :href="spiel.livestream"
        target="_blank"
        rel="noopener noreferrer"
        class="inline-flex items-center gap-1.5 self-start bg-white text-[#032650] text-xs font-bold uppercase tracking-wider px-3 py-1.5 rounded-full hover:bg-blue-50 transition-colors"
      >
        <span class="text-rose-600" aria-hidden="true">●</span> Livestream
      </a>
    </template>

    <p v-else class="text-sm font-medium text-gray-300">
      {{
        keinSpielbetrieb
          ? 'In dieser Saison kein Spielbetrieb.'
          : 'Aktuell ist kein Spiel angesetzt.'
      }}
    </p>
  </div>
</template>
