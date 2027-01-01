import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import IshdSpielplan from '../IshdSpielplan.vue'
import type { IshdGame } from '@/types/ishd'

const team = (full_name: string) => ({ full_name, club: { id: 1, _links: {} } })

const gespielt = {
  id: 1,
  date_time: '2020-05-02T18:00:00',
  venue: 'Sasbach',
  home_team: team('Blue Arrows'),
  away_team: team('Gegner'),
  home_goals: 7,
  away_goals: 4,
  has_result: true,
} as unknown as IshdGame

describe('IshdSpielplan', () => {
  it('startet mit „Nächste“, auch wenn es nur Ergebnisse gibt', async () => {
    const wrapper = mount(IshdSpielplan, { props: { games: [], loading: true } })
    await wrapper.setProps({ games: [gespielt], loading: false })
    expect(wrapper.text()).toContain('Keine anstehenden Spiele.')
    expect(wrapper.text()).not.toContain('Gegner')
  })

  it('zeigt die Ergebnisse nach einem Klick', async () => {
    const wrapper = mount(IshdSpielplan, { props: { games: [gespielt] } })
    const knopf = wrapper.findAll('button').find((b) => b.text() === 'Ergebnisse')
    await knopf?.trigger('click')
    expect(wrapper.text()).toContain('Gegner')
  })

  it('zeigt in früheren Saisons gleich die Ergebnisse, ohne Umschalter', async () => {
    const wrapper = mount(IshdSpielplan, {
      props: { games: [], season: new Date().getFullYear(), seasons: [2027, 2020] },
    })
    expect(wrapper.text()).toContain('gibt es noch keine Spiele')
    expect(wrapper.text()).toContain('Nächste')

    await wrapper.setProps({ season: 2020, games: [gespielt] })
    expect(wrapper.text()).toContain('Gegner')
    expect(wrapper.text()).not.toContain('Nächste')
  })
})
