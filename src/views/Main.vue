<script setup lang="ts">
import ImagePlaceholder from '@/components/ImagePlaceholder.vue'
import { useStoryblok, useStoryblokApi } from '@storyblok/vue'
import { STORYBLOK_VERSION } from '@/storyblok'
import { getNewsDate, getUrl, imageSrcset, resizeImage, type StoryblokLink } from '@/utils/methods.ts'
import { computed, ref } from 'vue'
import basLogo from '@/assets/BASlogo.webp'
import GameCard from '@/components/GameCard.vue'
import { sortTeams, type StoryblokBlok } from '@/utils/games'
import { useIshdGamesForTeams } from '@/composables/useIshd'
import { ladeSpieleAusTerminen, type SpielEintrag } from '@/composables/useTermine'
import { gameDate, ishdTeamsFromStories, isHomeGame, isUpcoming, logoUrl } from '@/utils/ishd'

import { Swiper, SwiperSlide } from 'swiper/vue'
import { Navigation } from 'swiper/modules'
import 'swiper/css'
import 'swiper/css/navigation'

const modules = [Navigation]

const selectedTeam = ref('Alle')

interface Story {
  uuid: string
  name: string
  full_slug: string
  first_published_at?: string | null
  published_at?: string | null
  created_at?: string
  content: {
    title?: string
    date?: string
    image?: { filename: string }[]
    body?: StoryblokBlok[]
    [key: string]: unknown
  }
}

interface TeaserBlok {
  _uid: string
  component: string
  headline: string
  subline?: string
}

interface CardBlok {
  _uid: string
  component: string
  title: string
  image?: {
    filename: string
  }
  link?: StoryblokLink
}

const storyblokApi = useStoryblokApi()

let story: Awaited<ReturnType<typeof useStoryblok>> | null = null
let newsData: { stories: unknown[] } | null = null
let teamStoriesData: { stories: unknown[] } | null = null
let spieleAusTerminen: SpielEintrag[] = []

try {
  story = await useStoryblok('home', { version: STORYBLOK_VERSION })

  const newsResponse = await storyblokApi.get('cdn/stories', {
    version: STORYBLOK_VERSION,
    starts_with: 'aktuelles/news/',
    is_startpage: false,
    sort_by: 'content.date:desc',
    per_page: 100,
  })
  newsData = newsResponse.data

  const teamStoriesResponse = await storyblokApi.get('cdn/stories', {
    version: STORYBLOK_VERSION,
    // Ohne Filter füllen die News die 100 Einträge und die Teams fehlen
    starts_with: 'teams/',
    per_page: 100,
  })
  teamStoriesData = teamStoriesResponse.data

  spieleAusTerminen = await ladeSpieleAusTerminen()
} catch (e) {
  console.error('Storyblok-Story "home" konnte nicht geladen werden.', e)
}

const teamStories = (teamStoriesData?.stories ?? []) as Story[]
const ishdTeams = ishdTeamsFromStories(teamStories)
const { games: ishdGames } = useIshdGamesForTeams(ishdTeams)

// Name der Pille je Team, z. B. „schueler“ → „Schüler“
const teamNamen = new Map(
  teamStories.map(({ full_slug, name }) => [
    full_slug.replace('teams/', ''),
    name.charAt(0).toUpperCase() + name.slice(1),
  ]),
)
const teamVon = (spiel: SpielEintrag) => teamNamen.get(spiel.team ?? '')

const ligaSpiele = computed(() =>
  ishdGames.value
    .filter(({ game }) => isUpcoming(game))
    .map(
      ({ game, label, teamPath }): SpielEintrag => ({
        id: `ishd-${game.id}`,
        start: gameDate(game),
        label,
        datum: game.date_time,
        heim: game.home_team.full_name,
        gast: game.away_team.full_name,
        heimLogo: logoUrl(game.home_team),
        gastLogo: logoUrl(game.away_team),
        ort: game.venue,
        heimspiel: isHomeGame(game),
        team: teamPath.replace('/teams/', ''),
      }),
    ),
)

const upcomingGames = computed(() =>
  [...ligaSpiele.value, ...spieleAusTerminen].sort((a, b) => a.start.getTime() - b.start.getTime()),
)

// Pillen erst, wenn Ligaspiele anstehen. Dann zählen auch Termine mit ausgewähltem Team, Termine
// ohne Team stehen nur unter „Alle“.
const teamOptions = computed(() => {
  if (!ligaSpiele.value.length) return ['Alle']
  const teams = upcomingGames.value.map(teamVon).filter((name) => name !== undefined)
  return ['Alle', ...sortTeams([...new Set(teams)])]
})

const NEWS_TEASER_LIMIT = 6

const newsCards = computed(() => {
  const stories = (newsData?.stories ?? []) as Story[]

  const newestFirst = [...stories].sort(
    (a, b) =>
      new Date(getNewsDate(b)).getTime() - new Date(getNewsDate(a)).getTime(),
  )

  return newestFirst.slice(0, NEWS_TEASER_LIMIT).map((newsItem) => ({
    _uid: newsItem.uuid,
    title: newsItem.content.title ?? '',
    image: newsItem.content.image?.[0],
    link: {
      linktype: 'story',
      cached_url: newsItem.full_slug,
    } satisfies StoryblokLink,
  }))
})

const teaser = computed(() =>
  (story?.value?.content.body as StoryblokBlok[] | undefined)?.find(
    (blok): blok is StoryblokBlok & TeaserBlok => blok.component === 'teaser',
  ),
)

const teamCards = computed(
  () =>
    (story?.value?.content.body as StoryblokBlok[] | undefined)?.filter(
      (blok): blok is StoryblokBlok & CardBlok => blok.component === 'TeamCard',
    ) || [],
)

const filteredGames = computed(() =>
  upcomingGames.value
    .filter((spiel) => selectedTeam.value === 'Alle' || teamVon(spiel) === selectedTeam.value)
    .slice(0, 4),
)


const istTouch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
const anschnitt = (sichtbar: number, anzahl: number) =>
  istTouch && anzahl > sichtbar ? sichtbar + (sichtbar === 1 ? 0.12 : 0.2) : sichtbar

// Kein autoHeight: Swiper setzt damit eine feste Pixelhöhe, die beim Drehen des Geräts nicht mehr
// passt. Ohne ergibt sich die Höhe aus dem Layout, alle Karten sind so hoch wie die höchste.
const newsBreakpoints = computed(() => {
  const anzahl = newsCards.value.length
  return {
    0: { slidesPerView: anschnitt(1, anzahl) },
    500: { slidesPerView: anschnitt(2, anzahl) },
    900: { slidesPerView: anschnitt(2, anzahl) },
    1280: { slidesPerView: 2 },
  }
})

const spieleBreakpoints = computed(() => {
  const anzahl = filteredGames.value.length
  // Ein einzelnes Spiel nutzt die ganze Breite
  const zuZweit = anzahl === 1 ? 1 : 2
  return {
    0: { slidesPerView: anschnitt(1, anzahl) },
    640: { slidesPerView: anschnitt(zuZweit, anzahl) },
    1280: { slidesPerView: zuZweit },
  }
})
</script>

<template>
  <template v-if="story && story.content">
    <div class="mainPicture w-full flex items-center h-[25vh] xl:h-[40vh] 3xl:h-[43vh]! m-0 p-0">
      <h1 v-if="teaser"
        class="text-white text-[5vmin] font-extrabold leading-loose ml-[10vmin] drop-shadow-[2px_2px_8px_rgba(255,255,255,0.2)]"
        v-editable="teaser">
        {{ teaser.headline }}
        <br v-if="teaser.subline" />
        {{ teaser.subline }}
      </h1>
    </div>

    <div class="p-6 pt-2 xl:pt-4 pb-10 xl:pb-12 flex-grow flex flex-col 3xl:justify-center w-full xl:w-[92%] mx-auto">
      <div class="grid grid-cols-1 xl:grid-cols-2 gap-8">
        <div
          class="flex flex-col min-w-0">
          <h2
            class="font-bold text-[#032650] border-b-4 border-[#032650] inline-block mb-8 mx-8 [@media(pointer:coarse)]:max-xl:mx-0 mt-4 text-2xl 3xl:text-3xl self-start">
            <router-link to="/aktuelles/news" class="hover:text-blue-800 transition-colors">Aktuelle News</router-link>
          </h2>

          <div
            class="relative w-full px-8 [@media(pointer:coarse)]:max-xl:px-0 xl:flex-1">
            <template v-if="newsCards.length > 0">
              <button
                aria-label="Vorherige News" class="news-prev [@media(pointer:coarse)]:max-xl:hidden absolute left-0 top-1/2 -translate-y-1/2 z-10 text-[#032650] hover:scale-110 transition-transform cursor-pointer">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2.5"
                  stroke="currentColor" class="w-6 h-6">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                </svg>
              </button>

              <Swiper :modules="modules" :space-between="16" :breakpoints="newsBreakpoints"
                :navigation="{ prevEl: '.news-prev', nextEl: '.news-next' }" class="w-full h-auto xl:h-full!">
                <swiper-slide v-for="news in newsCards" :key="news._uid">
                  <router-link :to="getUrl(news.link)" v-editable="news"
                    class="bg-white w-full h-full rounded-xl shadow-sm border border-gray-200 hover:-translate-y-1 hover:shadow-md transition-all flex flex-col overflow-hidden active:scale-95">
                    <img v-if="news.image?.filename" decoding="async"
                      :src="resizeImage(news.image.filename, 600)"
                      :srcset="imageSrcset(news.image.filename, [300, 450, 600, 800])"
                      sizes="(min-width: 1280px) 22vw, (min-width: 500px) 45vw, 85vw"
                      class="aspect-[600/348] w-full h-auto object-cover border-b border-gray-100" alt="News Image" />
                    <ImagePlaceholder v-else class="aspect-[600/348] w-full border-b border-gray-100" />
                    <div
                      class="text-sm md:text-base 3xl:text-xl! font-bold text-[#032650] flex items-center justify-center p-2 3xl:py-4 text-center flex-grow">
                      <span class="line-clamp-2">{{ news.title }}</span>
                    </div>
                  </router-link>
                </swiper-slide>
              </Swiper>

              <button
                aria-label="Nächste News" class="news-next [@media(pointer:coarse)]:max-xl:hidden absolute right-0 top-1/2 -translate-y-1/2 z-10 text-[#032650] hover:scale-110 transition-transform cursor-pointer">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2.5"
                  stroke="currentColor" class="w-6 h-6">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                </svg>
              </button>
            </template>

            <div v-else
              class="w-full h-full flex items-center justify-center text-[#032650] font-medium text-center px-4">
              Aktuell keine News verfügbar.
            </div>
          </div>
        </div>

        <div
          class="flex flex-col min-w-0">
          <!-- Pillen rechts neben der Überschrift, nur ohne Platz darunter -->
          <div
            class="px-8 [@media(pointer:coarse)]:max-xl:px-0 mt-4 flex flex-wrap items-center gap-x-2.5 2xl:gap-x-6 gap-y-5"
            :class="teamOptions.length > 1 ? 'mb-5 md:mb-8' : 'mb-8'">
            <h2
              class="font-bold text-[#032650] border-b-4 border-[#032650] text-2xl 3xl:text-3xl xl:ml-1">
              Nächste Spiele
            </h2>

            <div v-if="teamOptions.length > 1" class="flex flex-nowrap gap-1.5 2xl:gap-2 max-w-full overflow-x-auto">
              <button v-for="option in teamOptions" :key="option" @click="selectedTeam = option" :class="[
                'shrink-0 px-3 xl:max-2xl:px-2.5 py-1 3xl:px-4 3xl:py-1.5 text-sm 3xl:text-base font-medium rounded-full transition-colors cursor-pointer',
                selectedTeam === option
                  ? 'bg-[#032650] text-white shadow-sm'
                  : 'border border-[#032650] text-[#032650] hover:bg-[#032650] hover:text-white',
              ]">
                {{ option }}
              </button>
            </div>
          </div>

          <!-- Füllt neben den News die Höhe aus, mit und ohne Pillen -->
          <div class="relative w-full px-8 [@media(pointer:coarse)]:max-xl:px-0 xl:flex-1 xl:min-h-0">
            <template v-if="filteredGames.length > 0">
              <button
                class="swiper-prev-custom [@media(pointer:coarse)]:max-xl:hidden absolute left-0 top-1/2 -translate-y-1/2 z-10 text-[#032650] hover:scale-110 transition-transform cursor-pointer">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2.5"
                  stroke="currentColor" class="w-6 h-6">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                </svg>
              </button>

              <swiper :modules="modules" :space-between="16" :breakpoints="spieleBreakpoints"
                :navigation="{ prevEl: '.swiper-prev-custom', nextEl: '.swiper-next-custom' }"
                :key="filteredGames.length"
                class="w-full h-auto xl:h-full! overflow-hidden">
                <swiper-slide v-for="spiel in filteredGames" :key="spiel.id">
                  <GameCard :date="spiel.datum" :time="spiel.uhrzeit" :home-team="spiel.heim" :away-team="spiel.gast"
                    :homeLogo="spiel.heimLogo" :awayLogo="spiel.gastLogo" :venue="spiel.ort" :home="spiel.heimspiel"
                    :team="spiel.label"
                    class="rounded-xl shadow-sm hover:-translate-y-1 hover:shadow-md transition-all" />
                </swiper-slide>
              </swiper>

              <button
                class="swiper-next-custom [@media(pointer:coarse)]:max-xl:hidden absolute right-0 top-1/2 -translate-y-1/2 z-10 text-[#032650] hover:scale-110 transition-transform cursor-pointer">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2.5"
                  stroke="currentColor" class="w-6 h-6">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                </svg>
              </button>
            </template>

            <div v-else
              class="w-full h-full flex items-center justify-center text-[#032650] font-bold text-center px-4 text-lg">
              Aktuell keine Spiele geplant.
            </div>
          </div>
        </div>
      </div>

      <section class="mt-6 px-8 [@media(pointer:coarse)]:max-xl:px-0">
        <h2
          class="font-bold text-[#032650] border-b-4 border-[#032650] inline-block mb-8 mt-4 text-2xl 3xl:text-3xl">
          Unsere Teams
        </h2>

        <!-- Handy zu zweit, Tablet zu viert, am PC alle in einer Reihe. Unvollständige Reihen stehen mittig. -->
        <div class="flex flex-wrap xl:flex-nowrap justify-center gap-3">
          <router-link v-for="team in teamCards" :key="team._uid" :to="getUrl(team.link)" v-editable="team"
            class="group relative aspect-[3/2] w-[calc(50%-0.375rem)] md:w-[calc(25%-0.5625rem)] xl:w-auto xl:flex-1 xl:min-w-0 xl:max-w-[16rem] 3xl:max-w-[22rem] bg-[#032650] rounded-xl shadow-sm hover:-translate-y-1 hover:shadow-md transition-all overflow-hidden active:scale-95">
            <img v-if="team.image?.filename" loading="lazy" decoding="async" :src="resizeImage(team.image.filename, 400)"
              :srcset="imageSrcset(team.image.filename, [200, 300, 400, 600])"
              sizes="(min-width: 1280px) 15vw, (min-width: 768px) 26vw, 52vw"
              class="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              alt="" />
            <img v-else :src="basLogo" alt=""
              class="absolute inset-x-0 top-[6%] mx-auto h-[66%] w-auto object-contain group-hover:scale-105 transition-transform duration-300" />
            <!-- Name vor dem Bild, der Verlauf macht ihn auf jedem Foto lesbar -->
            <div
              class="absolute inset-x-0 bottom-0 pt-5 pb-1 md:pt-8 md:pb-2 px-2 bg-linear-to-t from-[#021731]/95 via-[#021731]/60 to-transparent text-white text-xs md:text-sm 2xl:text-base 3xl:text-xl! font-extrabold text-center leading-tight [text-shadow:0_1px_4px_rgba(0,0,0,0.7)]">
              {{ team.title }}
            </div>
          </router-link>
        </div>
      </section>
    </div>
  </template>

  <div v-else class="min-h-screen flex flex-col items-center justify-center text-center px-4 py-20">
    <h1 class="text-2xl font-black text-[#032650] uppercase tracking-wide mb-4">
      Startseite konnte nicht geladen werden
    </h1>
    <p class="text-gray-600 mb-6 max-w-md">Bitte lade die Seite in ein paar Momenten erneut.</p>
  </div>
</template>

<style scoped>
.mainPicture {
  position: relative;
  isolation: isolate;
  background-color: rgb(2, 23, 49);
  color: rgb(3, 38, 80);
}

/* Foto und Verlauf auf eigenen Ebenen unter der Überschrift. Das Foto ist links per
   Spiegelung verlängert, damit die Spieler weiter rechts stehen. */
.mainPicture::before,
.mainPicture::after {
  content: '';
  position: absolute;
  z-index: -1;
}

.mainPicture::before {
  inset: 0;
  background: url('/team-4k.webp') center 8% / cover no-repeat;
}

.mainPicture::after {
  inset: 0;
  /* Gleiche Deckkraft wie bisher, aber mit Zwischenstufen für einen fließenden Übergang */
  background: linear-gradient(
    to right,
    rgba(2, 23, 49, 0.95) 28%,
    rgba(2, 23, 49, 0.88) 34%,
    rgba(2, 23, 49, 0.7) 40%,
    rgba(2, 23, 49, 0.45) 46%,
    rgba(2, 23, 49, 0.22) 52%,
    rgba(2, 23, 49, 0.07) 57%,
    rgba(2, 23, 49, 0) 62%
  );
}

/* Handy im Hochformat: Neben dem Text ist kein Platz für die Mannschaft. Deshalb
   das Foto oben ganz zeigen und nach unten in den Navy-Bereich mit der Überschrift auslaufen. */
@media (max-width: 699px) and (orientation: portrait) {
  .mainPicture {
    --foto-hoehe: min(56vw, 340px);
    height: auto;
    padding: calc(var(--foto-hoehe) - 1.25rem) 1.5rem 1.25rem;
  }

  .mainPicture::before,
  .mainPicture::after {
    inset: 0 0 auto;
    height: var(--foto-hoehe);
  }

  .mainPicture::before {
    background-position: 88% center;
  }

  .mainPicture::after {
    background: linear-gradient(
      to bottom,
      rgba(2, 23, 49, 0) 50%,
      rgba(2, 23, 49, 0.25) 65%,
      rgba(2, 23, 49, 0.7) 82%,
      rgb(2, 23, 49) 100%
    );
  }

  .mainPicture h1 {
    margin-left: 0;
    font-size: clamp(1.4rem, 6.4vw, 2.5rem);
    line-height: 1.25;
  }
}

/* Tablet: wie am PC, aber die Schrift kleiner, damit sie links neben die
   Mannschaft passt */
@media (min-width: 700px) and (max-width: 1279px) {
  .mainPicture::before {
    background-position-x: 35%;
  }

  .mainPicture h1 {
    margin-left: 4vw;
    font-size: 3.4vw;
    line-height: 1.5;
  }
}

/* Handy im Querformat: 25vh wären nur ein schmaler Streifen */
@media (max-height: 500px) and (orientation: landscape) {
  .mainPicture {
    min-height: 180px;
  }
}

:deep(.swiper-button-next),
:deep(.swiper-button-prev) {
  color: #032650 !important;
  transform: scale(0.4);
  font-weight: bold;
}

:deep(.swiper) {
  overflow: visible !important;
  clip-path: inset(-100px -3px -100px -3px);
  width: 100%;
  height: 100%;
}

.master-card-shadow {
  background-color: white;
  box-shadow: 0 10px 20px -5px rgba(0, 0, 0, 0.2);
  transition: all 0.3s ease;
}

.master-card-shadow:hover {
  transform: translateY(-4px);
  box-shadow: 0 20px 30px -10px rgba(0, 0, 0, 0.3);
}

.swiper-button-disabled {
  opacity: 0.2;
  cursor: not-allowed;
  pointer-events: none;
  filter: grayscale(100%);
}
</style>
