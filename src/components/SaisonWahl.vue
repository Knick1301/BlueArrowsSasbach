<script setup lang="ts">
defineProps<{
  /** Zur Auswahl stehende Jahre, das neueste zuerst */
  seasons?: number[]
}>()
const season = defineModel<number>()
</script>

<template>
  <label
    v-if="seasons && seasons.length > 1"
    class="flex items-center gap-2 text-[13px] text-gray-600 font-bold uppercase tracking-tighter"
  >
    Saison
    <select
      v-model="season"
      class="rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-base sm:text-sm text-[#032650] font-bold cursor-pointer hover:border-[#032650] transition-colors"
    >
      <option v-for="jahr in seasons" :key="jahr" :value="jahr">{{ jahr }}</option>
    </select>
  </label>
  <span v-else-if="season" class="text-[13px] text-gray-600 font-bold uppercase tracking-tighter">
    Saison {{ season }}
  </span>
</template>
