<script setup lang="ts">
import { computed } from 'vue'
import basLogo from '@/assets/BASlogo.webp'

const props = defineProps<{
  date: string
  /** Ersetzt die Uhrzeit aus dem Datum, leer blendet sie aus */
  time?: string
  homeTeam: string
  awayTeam?: string
  homeLogo?: string
  awayLogo?: string
  venue?: string
  home?: boolean
  team: string
}>()

const start = computed(() => new Date(props.date.replace(' ', 'T')))

const tag = computed(() => {
  const wochentag = start.value.toLocaleDateString('de-DE', { weekday: 'short' }).replace('.', '')
  const datum = start.value.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' })
  return `${wochentag}, ${datum}`
})

const uhrzeit = computed(() => {
  const zeit =
    props.time ?? start.value.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })
  // „13:00“ ist auch ohne „Uhr“ klar, „14 Uhr“ nicht
  return zeit.includes(':') ? zeit.replace(/\s*Uhr$/, '') : zeit
})

// Auf schmalen Karten ist nur Platz für den Namen der Halle
const halle = computed(() => props.venue?.split(',')[0]?.trim())

const teams = computed(() => [
  { name: props.homeTeam, logo: props.homeLogo },
  ...(props.awayTeam ? [{ name: props.awayTeam, logo: props.awayLogo }] : []),
])
</script>

<template>
  <div class="@container h-full">
    <div class="karte" :class="{ 'ohne-gegner': !awayTeam }">
      <img :src="basLogo" alt="" class="hintergrund" />

      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0">
          <p
            class="font-extrabold leading-tight text-sm @md:text-base xl:text-base xl:@min-[22rem]:text-xl! 3xl:text-xl"
          >
            {{ team }}
          </p>
          <p
            v-if="venue"
            :title="venue"
            class="mt-0.5 truncate text-xs @md:text-sm xl:text-sm xl:@min-[22rem]:text-base! 3xl:text-base text-[#4b5f7c]"
          >
            <span class="@md:hidden">{{ halle }}</span>
            <span class="hidden @md:inline">{{ venue }}</span>
          </p>
        </div>
        <span
          v-if="home"
          class="shrink-0 rounded-full bg-[#032650] px-2 py-0.5 text-xs 3xl:text-sm font-bold text-white"
        >
          Heim
        </span>
      </div>

      <div class="paarung">
        <div
          v-for="(eintrag, index) in teams"
          :key="index"
          class="min-w-0"
          :class="index ? 'order-3' : 'order-1'"
        >
          <!-- Die Logos der ISHD haben fast alle einen weißen Hintergrund -->
          <div v-if="eintrag.logo" class="logo">
            <img :src="eintrag.logo" alt="" class="h-full w-full object-contain" />
          </div>
          <p
            class="line-clamp-2 font-bold leading-tight text-xs @2xs:text-sm @md:text-lg 3xl:text-lg"
          >
            {{ eintrag.name }}
          </p>
        </div>

        <div class="order-2 self-center whitespace-nowrap">
          <p
            v-if="uhrzeit"
            class="font-extrabold leading-none text-xl @2xs:text-2xl @md:text-3xl 3xl:text-3xl"
          >
            {{ uhrzeit }}
          </p>
          <p
            :class="
              uhrzeit
                ? 'mt-1 text-xs @2xs:text-sm @md:text-base text-[#4b5f7c]'
                : 'font-extrabold text-lg @2xs:text-xl @md:text-2xl'
            "
          >
            {{ tag }}
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.karte {
  --logo: 3.5rem;
  position: relative;
  isolation: isolate;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 9.5rem;
  padding: 0.625rem 0.75rem;
  border-radius: 0.75rem;
  border: 1px solid #dbe3ee;
  color: #032650;
  background: linear-gradient(120deg, #ffffff 0%, #f3f8ff 60%, #dbeafe 100%);
}

.hintergrund {
  position: absolute;
  z-index: -1;
  top: -1.25rem;
  right: -1.25rem;
  width: 10rem;
  opacity: 0.08;
}

.paarung {
  flex: 1;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  /* Logos auf einer Höhe, auch wenn nur ein Name zweizeilig ist */
  align-content: center;
  align-items: start;
  gap: 0.5rem;
  margin-top: 0.375rem;
  text-align: center;
}

.ohne-gegner .paarung {
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
}

.logo {
  width: var(--logo);
  height: var(--logo);
  margin: 0 auto 0.25rem;
  /* Blendet den weißen Hintergrund der Logos aus */
  mix-blend-mode: multiply;
}

@container (min-width: 18rem) {
  .karte {
    --logo: 4rem;
    padding: 0.75rem 0.875rem;
  }
}

@container (min-width: 22rem) {
  .karte {
    --logo: 5.25rem;
  }
}

@container (min-width: 28rem) {
  .karte {
    --logo: 6.5rem;
    padding: 0.875rem 1.125rem;
  }

  .hintergrund {
    width: 15rem;
    top: -2.5rem;
  }
}
</style>
