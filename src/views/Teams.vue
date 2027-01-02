<script setup lang="ts">
import { useRoute } from 'vue-router'
import { useStoryblok } from '@storyblok/vue'
import { STORYBLOK_VERSION } from '@/storyblok'
import { setPageMeta } from '@/utils/seo'
import { computed } from 'vue'
import PlayerCard from '@/components/Player.vue'
import IshdSpielplan from '@/components/IshdSpielplan.vue'
import IshdTabelle from '@/components/IshdTabelle.vue'
import NaechstesSpiel from '@/components/NaechstesSpiel.vue'
import LetztesErgebnis from '@/components/LetztesErgebnis.vue'
import { useIshdSchedule, useIshdTables } from '@/composables/useIshd'
import { gameDate, isPlayed, isUpcoming } from '@/utils/ishd'
import { ladeTeamSpiel } from '@/composables/useTermine'
import { useLightbox } from '@/composables/useLightbox'
import { getTeamTrainings } from '@/utils/trainings'
import { imageSize, imageSrcset, resizeImage } from '@/utils/methods.ts'

const route = useRoute()

const teamSlug = computed(() => route.params.teamName as string)

let story: Awaited<ReturnType<typeof useStoryblok>> | null = null
try {
  story = await useStoryblok(`teams/${teamSlug.value}`, { version: STORYBLOK_VERSION })
} catch (e) {
  console.error(`Storyblok-Story "teams/${teamSlug.value}" konnte nicht geladen werden.`, e)
}

setPageMeta({ title: story?.value?.content.title ?? 'Team' })

const [trainings, terminSpiel] = await Promise.all([
  getTeamTrainings(teamSlug.value),
  ladeTeamSpiel(teamSlug.value),
])

interface TrainerBlok {
  _uid: string
  component: 'staff'
  bild: {
    filename: string
  }
  name: string
  email: string
  role: string[]
}

interface PlayerBlok {
  _uid: string
  component: 'player'
  name: string
  position?: 'goalie' | 'defender' | 'forward' | 'feldspieler' | ''
  nummer: number | string
  role?: string
  bild: {
    filename: string
  }
}

const staff = computed(() => {
  const staffData = story?.value?.content?.staff
  if (Array.isArray(staffData)) {
    return staffData.filter(
      (blok: { component: string }): blok is TrainerBlok => blok.component === 'staff',
    )
  }
  return []
})

const allPlayers = computed(() => {
  const playersData = story?.value?.content?.players
  if (Array.isArray(playersData)) {
    return playersData.filter(
      (blok: { component: string }): blok is PlayerBlok => blok.component === 'player',
    )
  }
  return []
})

const ishdTeam = computed(() => {
  const value = story?.value?.content?.ishd_team
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
})

const schedule = useIshdSchedule(ishdTeam)
const keinSpielbetrieb = computed(() => story?.value?.content?.kein_spielbetrieb === true)
const tables = useIshdTables(ishdTeam, keinSpielbetrieb)
// Ohne Spielbetrieb nur, wenn es frühere Saisons gibt
const zeigtSaisons = computed(
  () => !!ishdTeam.value && (!keinSpielbetrieb.value || tables.seasons.value.length > 0),
)

const games = computed(() => schedule.data.value?.games ?? [])

// Spielplan und Tabelle zeigen dieselbe Saison. Nächstes und letztes Spiel bleiben bei der aktuellen.
const aktuellesJahr = new Date().getFullYear()
const gewaehlterPlan = useIshdSchedule(ishdTeam, () =>
  tables.season.value === aktuellesJahr ? undefined : tables.season.value,
)
const gewaehlteSpiele = computed(() => {
  const plan = gewaehlterPlan.data.value
  const passt = plan?.season === tables.season.value || gewaehlterPlan.loading.value
  return plan && passt ? plan.games : []
})

const nextGame = computed(
  () =>
    games.value
      .filter((game) => isUpcoming(game))
      .sort((a, b) => gameDate(a).getTime() - gameDate(b).getTime())[0] ?? null,
)

// Freundschaftsspiele und Turniere aus den Terminen nur, wenn sie vor dem nächsten Ligaspiel sind
const naechsterTermin = computed(() =>
  terminSpiel && (!nextGame.value || terminSpiel.start < gameDate(nextGame.value))
    ? terminSpiel
    : null,
)

const lastGame = computed(
  () =>
    games.value.filter(isPlayed).sort((a, b) => gameDate(b).getTime() - gameDate(a).getTime())[0] ??
    null,
)

const { open: openLightbox } = useLightbox()

// Bambini haben keine festen Positionen und laufen als „Feldspieler“. Wer ohne oder mit
// unbekannter Position eingetragen ist, landet ebenfalls dort, damit niemand verschwindet.
const FESTE_POSITIONEN = ['goalie', 'defender', 'forward']
const kaderGruppen = computed(() =>
  [
    { titel: 'Torhüter', spieler: allPlayers.value.filter((p) => p.position === 'goalie') },
    { titel: 'Verteidigung', spieler: allPlayers.value.filter((p) => p.position === 'defender') },
    { titel: 'Sturm', spieler: allPlayers.value.filter((p) => p.position === 'forward') },
    {
      titel: 'Feldspieler',
      spieler: allPlayers.value.filter((p) => !FESTE_POSITIONEN.includes(p.position ?? '')),
    },
  ].filter((gruppe) => gruppe.spieler.length),
)
</script>

<template>
  <div v-if="story" v-editable="story" class="min-h-screen mb-15">
    <!-- Ohne Liga-Zeile mehr Abstand, damit der Banner so hoch bleibt wie auf den anderen Seiten -->
    <div
      class="w-full bg-[#032650] text-center px-4 mb-15"
      :class="story.content.liga ? 'py-8' : 'py-13'"
    >
      <h1 class="text-3xl font-black text-white uppercase tracking-wider">
        {{ story.content.title || 'Teamseite' }}
      </h1>
      <p
        v-if="story.content.liga"
        class="text-sm text-blue-200 mt-5 font-medium uppercase tracking-wide"
      >
        {{ story.content.liga }}
      </p>
    </div>

    <div v-if="story.content.heroImage?.filename" class="block xl:hidden mx-auto px-4 mt-6 w-[95%]">
      <img
        :src="resizeImage(story.content.heroImage.filename, 900)"
        :srcset="imageSrcset(story.content.heroImage.filename, [450, 700, 900, 1200])"
        sizes="95vw"
        v-bind="imageSize(story.content.heroImage.filename)"
        fetchpriority="high"
        alt="Teamfoto kompakt"
        class="w-full h-auto rounded-xl shadow-sm border border-gray-200 cursor-pointer hover:opacity-90 transition-opacity"
        @click="openLightbox(resizeImage(story.content.heroImage.filename, 1600))"
      />
    </div>

    <div class="mx-auto px-4 w-[95%] mt-8 flex flex-col xl:grid xl:grid-cols-5 gap-8 relative">
      <div v-if="allPlayers.length" class="order-4 xl:order-1 xl:col-span-3">
        <h2 class="text-3xl font-bold text-[#032650] border-b-3 border-blue-200 pb-2 mb-6">
          Kader
        </h2>

        <div class="space-y-8">
          <div v-for="gruppe in kaderGruppen" :key="gruppe.titel">
            <h3
              class="font-bold text-[#032650] uppercase tracking-wider text-sm border-b-3 inline-block pb-1 mb-4"
            >
              {{ gruppe.titel }}
            </h3>
            <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              <PlayerCard
                v-for="player in gruppe.spieler"
                :key="player._uid"
                :name="player.name"
                :position="player.position ?? ''"
                :nummer="player.nummer"
                :role="player.role"
                :bild="player.bild?.filename"
                :blok="player"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- Ohne Kader steht die Seitenleiste mittig, statt links neben einer leeren Spalte -->
      <div
        :class="[
          'order-1 xl:order-2',
          allPlayers.length ? 'xl:col-span-2' : 'xl:col-start-2 xl:col-span-3',
        ]"
      >
        <div class="sticky top-32 flex flex-col gap-5">
          <div
            v-if="story.content.heroImage?.filename"
            class="bg-white p-3 rounded-xl shadow-sm border border-gray-200 hidden xl:block"
          >
            <img
              :src="resizeImage(story.content.heroImage.filename, 900)"
              :srcset="imageSrcset(story.content.heroImage.filename, [450, 700, 900])"
              sizes="38vw"
              v-bind="imageSize(story.content.heroImage.filename)"
              loading="lazy"
              alt="Teamfoto kompakt"
              class="w-full h-auto rounded-lg cursor-pointer hover:opacity-90 transition-opacity"
              @click="openLightbox(resizeImage(story.content.heroImage.filename, 1600))"
            />
          </div>

          <div v-if="staff.length" class="bg-white p-5 rounded-xl shadow-sm border border-gray-200">
            <h3
              class="font-bold text-[#032650] mb-4 uppercase tracking-wider text-sm border-b-2 pb-2"
            >
              Ansprechpartner
            </h3>
            <div class="flex flex-col mt-4">
              <div
                v-for="member in staff"
                :key="member._uid"
                class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 border-b border-gray-100 last:border-0 last:pb-0"
              >
                <div class="flex items-center gap-3">
                  <img
                    loading="lazy"
                    decoding="async"
                    v-if="member.bild?.filename"
                    :src="resizeImage(member.bild.filename, 96)"
                    class="w-10 h-10 rounded-full object-cover shrink-0 border border-gray-200"
                    alt="Profilbild"
                  />
                  <div class="flex flex-col">
                    <span class="font-bold text-[#032650]">{{ member.name }}</span>
                    <span v-if="member.role?.length" class="text-xs uppercase tracking-wide mt-0.5">
                      {{ member.role.join(', ') }}
                    </span>
                  </div>
                </div>
                <a
                  :href="`mailto:${member.email}`"
                  class="max-w-full break-all text-sm font-medium text-blue-600 hover:text-blue-800 hover:underline transition-colors"
                >
                  {{ member.email }}
                </a>
              </div>
            </div>
          </div>

          <div
            v-if="trainings.length"
            class="bg-white p-5 rounded-xl shadow-sm border border-gray-200"
          >
            <h3
              class="font-bold text-[#032650] mb-4 uppercase tracking-wider text-sm border-b-2 pb-2"
            >
              Training
            </h3>
            <ul class="flex flex-col">
              <li
                v-for="training in trainings"
                :key="training._uid"
                class="flex items-center justify-between gap-4 py-2.5 border-b border-gray-100 last:border-0 last:pb-0"
              >
                <span class="font-bold text-[#032650]">{{ training.dayLabel }}</span>
                <span class="text-gray-700 font-medium tabular-nums">
                  {{ training.from }} – {{ training.to }} Uhr
                </span>
              </li>
            </ul>
            <router-link
              to="/teams/trainings"
              class="inline-block mt-4 text-sm font-bold text-blue-600 hover:text-blue-800 hover:underline"
            >
              Alle Trainingszeiten &rarr;
            </router-link>
          </div>

          <NaechstesSpiel
            v-if="ishdTeam || keinSpielbetrieb || naechsterTermin"
            :game="nextGame"
            :termin="naechsterTermin"
            :kein-spielbetrieb="keinSpielbetrieb"
          />
          <LetztesErgebnis v-if="lastGame" :game="lastGame" />
        </div>
      </div>

      <template v-if="zeigtSaisons">
        <div class="order-2 xl:order-3 xl:col-span-3">
          <IshdSpielplan
            v-model:season="tables.season.value"
            :seasons="tables.seasons.value"
            :games="gewaehlteSpiele"
            :loading="gewaehlterPlan.loading.value"
            :error="gewaehlterPlan.error.value"
          />
        </div>

        <div class="order-3 xl:order-4 xl:col-span-2">
          <IshdTabelle
            v-model:season="tables.season.value"
            :tables="tables.tables.value"
            :seasons="tables.seasons.value"
            :loading="tables.loading.value"
            :error="tables.error.value"
          />
        </div>
      </template>
    </div>
  </div>

  <div v-else class="min-h-screen flex flex-col items-center justify-center text-center px-4 py-20">
    <h1 class="text-2xl font-black text-[#032650] uppercase tracking-wide mb-4">
      Team nicht gefunden
    </h1>
    <p class="text-gray-600 mb-6 max-w-md">Dieses Team existiert nicht oder wurde entfernt.</p>
    <router-link
      to="/"
      class="inline-block bg-[#032650] text-white px-6 py-3 rounded-lg font-bold hover:bg-blue-900 transition-colors text-sm"
    >
      Zur Startseite
    </router-link>
  </div>
</template>
