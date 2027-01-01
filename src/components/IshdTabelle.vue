<script setup lang="ts">
import type { IshdPlacement, IshdTable } from '@/types/ishd'
import { isOurTeam, logoUrl } from '@/utils/ishd'

defineProps<{
  tables: IshdTable[]
  /** Zur Auswahl stehende Jahre, das neueste zuerst */
  seasons?: number[]
  loading?: boolean
  error?: string | null
}>()
const season = defineModel<number>('season')

const wins = (row: IshdPlacement) => row.total.wins + row.total.wins_in_penalty_shoot_out
const losses = (row: IshdPlacement) => row.total.losses + row.total.losses_in_penalty_shoot_out
const hasTies = (table: IshdTable) => table.placements.some((row) => row.total.ties > 0)
</script>

<template>
  <div class="bg-white p-4 sm:p-6 rounded-xl shadow-sm border border-gray-200 h-auto flex flex-col">
    <div
      class="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 mb-6 border-b border-gray-100 pb-4"
    >
      <div class="flex items-center gap-3">
        <div class="w-2 h-6 bg-[#032650] rounded-full"></div>
        <h3 class="font-bold text-[#032650] uppercase tracking-widest text-sm">Ligatabelle</h3>
      </div>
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
      <span
        v-else-if="season"
        class="text-[13px] text-gray-600 font-bold uppercase tracking-tighter"
      >
        Saison {{ season }}
      </span>
    </div>

    <p v-if="loading && !tables.length" class="py-12 text-center text-gray-400 text-xs">
      Tabelle wird geladen …
    </p>
    <p v-else-if="error && !tables.length" class="py-12 text-center text-gray-600 italic text-xs">
      {{ error }}
    </p>
    <p v-else-if="!tables.length" class="py-12 text-center text-gray-600 italic text-xs">
      {{
        season ? `Für die Saison ${season} gibt es noch keine Tabelle.` : 'Keine Tabelle vorhanden.'
      }}
    </p>

    <div v-for="table in tables" :key="table.league.code" class="mb-6 last:mb-0">
      <h4
        v-if="tables.length > 1 || table.league.name"
        class="text-xs font-bold text-gray-600 uppercase tracking-widest mb-3"
      >
        {{ table.league.name }}
      </h4>

      <div class="overflow-x-auto rounded-xl border border-gray-100">
        <table class="w-full text-sm text-left border-collapse">
          <thead
            class="bg-gray-50 text-[11px] text-gray-600 uppercase tracking-wide sm:tracking-wider border-b border-gray-100"
          >
            <tr>
              <th class="px-1.5 sm:px-2 py-3 font-bold text-center">Pl.</th>
              <th class="px-1.5 sm:px-2 py-3 font-bold">Mannschaft</th>
              <th class="px-1.5 py-3 font-bold text-center">Sp</th>
              <th class="hidden sm:table-cell px-2 py-3 font-bold text-center">S</th>
              <th
                v-if="hasTies(table)"
                class="hidden sm:table-cell px-2 py-3 font-bold text-center"
              >
                U
              </th>
              <th class="hidden sm:table-cell px-2 py-3 font-bold text-center">N</th>
              <th class="px-1.5 sm:px-2 py-3 font-bold text-center">Tore</th>
              <th class="hidden sm:table-cell px-2 py-3 font-bold text-center">Diff.</th>
              <!-- Punkte bleiben beim seitlichen Scrollen stehen -->
              <th class="sticky right-0 bg-gray-50 px-1.5 sm:px-2 py-3 font-bold text-center">
                Pkt
              </th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-50">
            <tr
              v-for="(row, index) in table.placements"
              :key="row.team.team_id"
              class="group transition-all duration-200"
              :class="isOurTeam(row.team) ? 'bg-blue-50 hover:bg-blue-100' : 'hover:bg-gray-50'"
            >
              <td
                class="px-1.5 sm:px-2 py-4 text-center font-bold text-gray-600 group-hover:text-[#032650]"
              >
                {{ index + 1 }}.
              </td>

              <td class="w-full px-1.5 sm:px-2 py-4">
                <div class="flex items-center gap-2 sm:gap-3">
                  <div class="w-6 h-6 sm:w-8 sm:h-8 flex items-center justify-center shrink-0">
                    <img
                      width="128"
                      height="128"
                      v-if="logoUrl(row.team)"
                      loading="lazy"
                      decoding="async"
                      :src="logoUrl(row.team)"
                      class="max-w-full max-h-full object-contain"
                      alt=""
                    />
                  </div>
                  <span
                    class="text-[#032650] min-w-0 text-xs sm:text-sm leading-tight break-words hyphens-auto"
                    :class="{ 'font-black': isOurTeam(row.team) }"
                  >
                    {{ row.team.full_name }}
                  </span>
                </div>
              </td>

              <td class="px-1.5 py-4 text-center text-gray-600 font-medium">
                {{ row.total.games }}
              </td>
              <td class="hidden sm:table-cell px-2 py-4 text-center text-gray-600">
                {{ wins(row) }}
              </td>
              <td
                v-if="hasTies(table)"
                class="hidden sm:table-cell px-2 py-4 text-center text-gray-600"
              >
                {{ row.total.ties }}
              </td>
              <td class="hidden sm:table-cell px-2 py-4 text-center text-gray-600">
                {{ losses(row) }}
              </td>
              <td
                class="px-1.5 sm:px-2 py-4 text-center text-gray-600 font-mono text-xs whitespace-nowrap"
              >
                {{ row.total.goals_for }}:{{ row.total.goals_against }}
              </td>
              <td
                class="hidden sm:table-cell px-2 py-4 text-center font-bold"
                :class="
                  row.total.goals_difference > 0
                    ? 'text-emerald-700'
                    : row.total.goals_difference < 0
                      ? 'text-rose-600'
                      : 'text-gray-600'
                "
              >
                {{ row.total.goals_difference > 0 ? '+' : '' }}{{ row.total.goals_difference }}
              </td>
              <td
                class="sticky right-0 px-1.5 sm:px-2 py-4 text-center transition-all duration-200"
                :class="
                  isOurTeam(row.team)
                    ? 'bg-blue-50 group-hover:bg-blue-100'
                    : 'bg-white group-hover:bg-gray-50'
                "
              >
                <div
                  class="inline-flex items-center justify-center w-7 h-7 sm:w-8 sm:h-8 rounded-lg transition-colors font-black"
                  :class="
                    isOurTeam(row.team)
                      ? 'bg-[#032650] text-white'
                      : 'bg-gray-100 text-[#032650] group-hover:bg-[#032650] group-hover:text-white'
                  "
                >
                  {{ row.total.points }}
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
