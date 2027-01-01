<script setup lang="ts">
import { STORYBLOK_VERSION, CONFIG_STORY } from '@/storyblok'
import { useRoute } from 'vue-router'
import basLogo from '@/assets/BASlogo.webp'
import instagramLogo from '@/assets/InstagramLogo.webp'
import facebookLogo from '@/assets/FacebookLogo.webp'
import { useStoryblokApi } from '@storyblok/vue'
import { getUrl, type StoryblokLink } from '@/utils/methods.ts'
import Lightbox from '@/components/Lightbox.vue'

import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

const isMenuOpen = ref(false)

// Footer beim ersten Laden unsichtbar lassen, bis die Seite da ist. Sonst steht er kurz
// direkt unter dem Header und springt dann nach unten. Position und Aussehen bleiben gleich.
const footerVisible = ref(false)
const mainEl = ref<HTMLElement | null>(null)

onMounted(() => {
  const main = mainEl.value
  const show = () => {
    footerVisible.value = true
    observer.disconnect()
    clearTimeout(fallback)
  }
  // Sichtbar, sobald die Seite Inhalt in <main> gerendert hat
  const observer = new MutationObserver(() => {
    if (main?.firstElementChild) show()
  })
  // Zur Sicherheit spätestens nach 4 Sekunden einblenden
  const fallback = setTimeout(show, 4000)
  if (main?.firstElementChild) show()
  else if (main) observer.observe(main, { childList: true })
})
const route = useRoute()

const toggleMenu = () => {
  isMenuOpen.value = !isMenuOpen.value
}

const openSubMenu = ref<string | null>(null)

const toggleSubMenu = (id: string) => {
  if (openSubMenu.value === id) {
    openSubMenu.value = null
  } else {
    openSubMenu.value = id
  }
}

// Kopfzeile auf Tablets: Ohne Maus gibt es keinen Hover, dort öffnet ein Tipp das Dropdown.
const openDropdown = ref<string | null>(null)

const dropdownGetippt = (id: string) => {
  if (window.matchMedia('(hover: hover)').matches) return
  openDropdown.value = openDropdown.value === id ? null : id
}

// Tipp außerhalb der Navigation schließt das Dropdown
const ausserhalbGetippt = (event: PointerEvent) => {
  if (!(event.target as Element).closest('[data-dropdown]')) openDropdown.value = null
}
onMounted(() => document.addEventListener('pointerdown', ausserhalbGetippt))
onBeforeUnmount(() => document.removeEventListener('pointerdown', ausserhalbGetippt))

const closeMenu = () => {
  isMenuOpen.value = false
  openDropdown.value = null
}

const headerLogo = ref<HTMLElement | null>(null)
const footerLogo = ref<HTMLElement | null>(null)

// Beim Klick einmal kurz kleiner werden. Als Animation statt per :active, weil ein schneller
// Tipp sonst vorbei ist, bevor man etwas sieht.
const federn = (logo: HTMLElement | null, klein: number) => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  logo?.animate([{ scale: klein, offset: 0.4 }], { duration: 220 })
}

const logoGeklickt = () => {
  closeMenu()
  // Mit Maus ist das Logo durch den Hover schon auf 105 %, auf dem Handy auf 100 %
  federn(headerLogo.value, window.matchMedia('(hover: hover)').matches ? 1 : 0.95)
}

const footerLogoGeklickt = () => {
  // Der Hover vergrößert hier den Link, nicht das Bild, deshalb reicht ein fester Wert
  federn(footerLogo.value, 0.95)
  // Auf der Startseite führt der Link nirgendwohin, deshalb dort nach oben scrollen
  if (route.path === '/') window.scrollTo({ top: 0, behavior: 'smooth' })
}

interface HeadersBlok {
  _uid: string
  component: string
  title: string
  link?: StoryblokLink
  subLinks?: { title: string; link: StoryblokLink }[]
}

const storyblokApi = useStoryblokApi()

const body = ref<{ component: string }[]>([])

onMounted(async () => {
  try {
    const { data } = await storyblokApi.get(`cdn/stories/${CONFIG_STORY}`, {
      version: STORYBLOK_VERSION,
    })

    body.value = data.story.content.body
  } catch (error) {
    console.error('Error fetching Storyblok content:', error)
  }
})

const navItems = computed(() =>
  body.value.filter(
    (blok: { component: string }): blok is HeadersBlok => blok.component === 'Headers',
  ),
)
</script>

<template v-if="body.length > 0">
  <div class="min-h-screen flex flex-col font-sans bg-gray-100">
    <header
      class="sticky top-0 z-[1000] w-full h-24 3xl:h-32 bg-white shadow-md flex items-center px-4 overflow-visible">
      <div
        class="max-w-7xl 3xl:max-w-[1650px] mx-auto w-full flex items-center justify-between overflow-visible relative">
        <div class="hidden lg:block w-20"></div>

        <nav class="flex items-center bg-transparent rounded-full px-2 py-1 overflow-visible">
          <router-link to="/" @click="logoGeklickt"
            class="relative w-24 3xl:w-40 h-full flex items-center justify-center mr-8 3xl:mr-14 overflow-visible group z-[1100]">
            <img ref="headerLogo" :src="basLogo"
              class="absolute left-1/2 -translate-x-1/2 max-w-none transition-transform group-hover:scale-105"
              :class="['-top-10 w-28', 'lg:-top-10 lg:w-45', '3xl:-top-[54px]! 3xl:w-58!']" alt="BAS Logo" />
          </router-link>

          <div class="hidden lg:flex items-center gap-1">
            <div v-for="item in navItems" :key="item._uid" class="relative group" data-dropdown>
              <div v-editable="item" @click="dropdownGetippt(item._uid)"
                class="px-4 py-2 3xl:px-5 3xl:py-3 text-base 3xl:text-lg font-semibold text-[#032650] hover:text-blue-700 transition-all rounded-full flex items-center gap-1 select-none cursor-pointer whitespace-nowrap">
                {{ item.title }}
                <svg v-if="item.subLinks?.length" class="w-4 h-4 transition-transform group-hover:rotate-180"
                  :class="{ 'rotate-180': openDropdown === item._uid }"
                  fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
                </svg>
              </div>

              <!-- Rollt über die Grid-Zeile (0fr → 1fr) aus, weil sich height: auto nicht animieren lässt.
                   Das offene Menü liegt über dem, das beim Wechsel gerade noch einrollt. -->
              <div v-if="item.subLinks?.length"
                class="absolute left-0 mt-0 w-48 bg-white shadow-xl rounded-xl border border-gray-100 overflow-hidden grid transition-[grid-template-rows,visibility] ease-out group-hover:grid-rows-[1fr] group-hover:visible group-hover:z-[1201] group-hover:duration-200 motion-reduce:transition-none"
                :class="openDropdown === item._uid ? 'grid-rows-[1fr] z-[1201] duration-200' : 'grid-rows-[0fr] invisible z-[1200] duration-150'">
                <div class="min-h-0">
                  <div class="py-2">
                    <router-link v-for="sub in item.subLinks" :key="sub.title" :to="getUrl(sub.link)" @click="closeMenu"
                      class="block px-4 py-2 text-sm text-[#032650] hover:bg-blue-50 hover:text-blue-700 transition-colors">
                      {{ sub.title }}
                    </router-link>
                  </div>
                </div>
              </div>
            </div>

            <router-link :to="{ name: 'kontakt' }"
              class="ml-2 bg-[#032650] text-white px-5 py-2 3xl:px-6 3xl:py-3 rounded-full text-sm 3xl:text-base font-bold hover:bg-blue-900 transition-colors shadow-sm">
              Kontakt
            </router-link>
          </div>
        </nav>

        <div class="lg:hidden flex items-center">
          <button @click="toggleMenu" class="relative w-10 h-10 text-[#032650] focus:outline-none z-[1100]"
            aria-label="Menü öffnen">
            <div class="block w-6 absolute left-1/2 top-1/2 transform -translate-x-1/2 -translate-y-1/2">
              <span class="block absolute h-0.5 w-6 bg-current transform transition duration-500 ease-in-out"
                :class="{ 'rotate-45': isMenuOpen, '-translate-y-1.5': !isMenuOpen }"></span>
              <span class="block absolute h-0.5 w-6 bg-current transform transition duration-500 ease-in-out"
                :class="{ 'opacity-0': isMenuOpen }"></span>
              <span class="block absolute h-0.5 w-6 bg-current transform transition duration-500 ease-in-out"
                :class="{ '-rotate-45': isMenuOpen, 'translate-y-1.5': !isMenuOpen }"></span>
            </div>
          </button>
        </div>

        <div class="hidden lg:block w-20"></div>
      </div>

      <transition enter-active-class="transition duration-300 ease-out" enter-from-class="opacity-0 -translate-y-4"
        enter-to-class="opacity-100 translate-y-0" leave-active-class="transition duration-200 ease-in"
        leave-from-class="opacity-100 translate-y-0" leave-to-class="opacity-0 -translate-y-4">
        <div v-if="isMenuOpen"
          class="fixed inset-0 bg-white z-[1050] flex flex-col pt-24 px-8 lg:hidden overflow-y-auto">
          <div class="flex flex-col gap-4">
            <div v-for="item in navItems" :key="item._uid" class="border-b border-gray-100 pb-2">
              <button type="button" @click="item.subLinks?.length ? toggleSubMenu(item._uid) : null"
                class="w-full flex justify-between items-center py-2 text-left"
                :class="{ 'cursor-pointer': item.subLinks?.length }">
                <span class="text-2xl font-bold text-[#032650] 3xl:text-3xl">
                  {{ item.title }}
                </span>

                <span v-if="item.subLinks?.length" class="p-2 text-[#032650]">
                  <svg :class="{ 'rotate-180': openSubMenu === item._uid }" class="w-6 h-6 transition-transform"
                    fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
                  </svg>
                </span>
              </button>

              <div v-if="item.subLinks?.length"
                class="grid overflow-hidden transition-[grid-template-rows,visibility] ease-out motion-reduce:transition-none"
                :class="openSubMenu === item._uid ? 'grid-rows-[1fr] duration-200' : 'grid-rows-[0fr] invisible duration-150'">
                <div class="min-h-0">
                  <div class="pl-4 flex flex-col gap-4 pb-4 mt-2 border-l-2 border-blue-100">
                    <router-link v-for="sub in item.subLinks" :key="sub.title" :to="getUrl(sub.link)"
                      @click="closeMenu" class="text-lg text-gray-600 hover:text-blue-600">
                      {{ sub.title }}
                    </router-link>
                  </div>
                </div>
              </div>
            </div>

            <router-link :to="{ name: 'kontakt' }" @click="closeMenu"
              class="mt-6 bg-[#032650] text-white px-8 py-3 rounded-full text-lg font-bold text-center">
              Kontakt
            </router-link>
          </div>
        </div>
      </transition>
    </header>

    <main ref="mainEl" class="flex-grow flex flex-col" :class="{ '3xl:[zoom:1.25]': route.name !== 'home' }">
      <Suspense>
        <router-view :key="route.path" />
      </Suspense>
    </main>

    <footer :class="{ invisible: !footerVisible }"
      class="bg-[#032650] relative flex justify-center items-center h-24 3xl:h-32 mt-auto px-6">
      <a href="https://www.facebook.com/bluearrows.de" target="_blank" rel="noopener noreferrer"
        class="absolute left-6 3xl:left-10 hover:scale-110 transition-transform md:hidden block" aria-label="Facebook">
        <img :src="facebookLogo" class="w-13 h-13 object-contain" alt="Facebook" />
      </a>
      <router-link to="/" @click="footerLogoGeklickt" class="hover:scale-110 transition-transform" aria-label="Zur Startseite">
        <img ref="footerLogo" :src="basLogo" width="300" height="225" class="h-20 3xl:h-28 w-auto object-contain" alt="" />
      </router-link>

      <a href="https://www.facebook.com/bluearrows.de" target="_blank" rel="noopener noreferrer"
        class="absolute right-24 3xl:right-40 hover:scale-110 transition-transform hidden md:block"
        aria-label="Facebook">
        <img :src="facebookLogo" class="w-13 h-13 3xl:w-16 3xl:h-16 object-contain" alt="Facebook" />
      </a>
      <a href="https://www.instagram.com/bluearrows.de/" target="_blank" rel="noopener noreferrer"
        class="absolute right-6 3xl:right-10 hover:scale-110 transition-transform" aria-label="Instagram">
        <img :src="instagramLogo" class="w-13 h-13 3xl:w-16 3xl:h-16 object-contain" alt="Instagram" />
      </a>
    </footer>

    <div :class="{ invisible: !footerVisible }"
      class="bg-[#021b3d] flex justify-center items-center gap-4 3xl:gap-6 py-2 3xl:py-3 px-6">
      <router-link to="/impressum"
        class="text-blue-200 text-xs 3xl:text-sm font-medium hover:text-white transition-colors">
        Impressum
      </router-link>
      <span class="text-blue-200/40 text-xs 3xl:text-sm">|</span>
      <router-link to="/datenschutz"
        class="text-blue-200 text-xs 3xl:text-sm font-medium hover:text-white transition-colors">
        Datenschutz
      </router-link>
    </div>

    <Lightbox />
  </div>
</template>

<style scoped>
.nav-link.router-link-active {
  color: #2563eb;
}

.nav-link.router-link-active::after {
  content: '';
  position: absolute;
  bottom: 0px;
  left: 20%;
  right: 20%;
  height: 2px;
  background-color: #2563eb;
  border-radius: 2px;
  animation: slideIn 0.3s ease forwards;
}

@keyframes slideIn {
  from {
    transform: scaleX(0);
    opacity: 0;
  }

  to {
    transform: scaleX(1);
    opacity: 1;
  }
}

header {
  backface-visibility: hidden;
}
</style>
