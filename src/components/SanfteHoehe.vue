<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'

// Ändert sich die Höhe des Inhalts, fährt der Kasten sanft auf die neue Höhe, statt zu springen.
const aussen = useTemplateRef<HTMLElement>('aussen')
const innen = useTemplateRef<HTMLElement>('innen')

let beobachter: ResizeObserver | undefined
let animation: Animation | undefined
let breite = 0
let hoehe = 0

const DAUER = { duration: 400, easing: 'ease-in-out' }
const ohneBewegung = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const bild = (px: number) => ({ height: `${px}px`, overflow: 'hidden' })

const passeAn = () => {
  if (!aussen.value || !innen.value) return
  const neueBreite = innen.value.offsetWidth
  const neueHoehe = innen.value.offsetHeight
  const laeuft = animation?.playState === 'running'
  const von = laeuft ? parseFloat(getComputedStyle(aussen.value).height) : hoehe
  // Beim Drehen oder Verkleinern des Fensters sofort anpassen
  const sofort = !breite || neueBreite !== breite || ohneBewegung()
  breite = neueBreite
  hoehe = neueHoehe

  animation?.cancel()
  if (sofort || Math.abs(neueHoehe - von) < 1) return
  animation = aussen.value.animate([bild(von), bild(neueHoehe)], DAUER)
}

// Fährt zu, bis element das letzte sichtbare in seinem Raster ist, und erst danach entfernt der
// Aufrufer den Rest. So verschwinden die Karten nicht schon vor dem Zufahren.
const fahreZuBis = async (element: Element | null | undefined) => {
  const raster = element?.parentElement
  if (!aussen.value || !element || !raster || ohneBewegung()) return
  const von = aussen.value.getBoundingClientRect().height
  const rest = raster.getBoundingClientRect().bottom - element.getBoundingClientRect().bottom
  if (rest < 1) return
  animation?.cancel()
  hoehe = von - rest
  animation = aussen.value.animate([bild(von), bild(hoehe)], { ...DAUER, fill: 'forwards' })
  // Wird beim Verlassen der Seite abgebrochen
  await animation.finished.catch(() => {})
}

defineExpose({ fahreZuBis })

onMounted(() => {
  if (!innen.value || typeof ResizeObserver === 'undefined') return
  beobachter = new ResizeObserver(passeAn)
  beobachter.observe(innen.value)
})

onBeforeUnmount(() => {
  beobachter?.disconnect()
  animation?.cancel()
})
</script>

<template>
  <div ref="aussen">
    <div ref="innen" class="flow-root">
      <slot />
    </div>
  </div>
</template>
