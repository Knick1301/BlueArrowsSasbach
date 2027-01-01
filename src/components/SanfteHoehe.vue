<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue'

// Ändert sich die Höhe des Inhalts, fährt der Kasten sanft auf die neue Höhe, statt zu springen.
const aussen = useTemplateRef<HTMLElement>('aussen')
const innen = useTemplateRef<HTMLElement>('innen')

let beobachter: ResizeObserver | undefined
let animation: Animation | undefined
let breite = 0
let hoehe = 0

const passeAn = () => {
  if (!aussen.value || !innen.value) return
  const neueBreite = innen.value.offsetWidth
  const neueHoehe = innen.value.offsetHeight
  const laeuft = animation?.playState === 'running'
  const von = laeuft ? parseFloat(getComputedStyle(aussen.value).height) : hoehe
  // Beim Drehen oder Verkleinern des Fensters sofort anpassen
  const sofort =
    !breite ||
    neueBreite !== breite ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  breite = neueBreite
  hoehe = neueHoehe

  animation?.cancel()
  if (sofort || Math.abs(neueHoehe - von) < 1) return
  animation = aussen.value.animate(
    [
      { height: `${von}px`, overflow: 'hidden' },
      { height: `${neueHoehe}px`, overflow: 'hidden' },
    ],
    { duration: 400, easing: 'ease-in-out' },
  )
}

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
