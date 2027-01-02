import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import NaechstesSpiel from '../NaechstesSpiel.vue'

const termin = {
  id: 'termin-0',
  start: new Date(2027, 1, 21, 13),
  datum: '2027-02-21 13:00',
  uhrzeit: '13:00 Uhr',
  label: 'Freundschaftsspiel',
  heim: 'Kirrweiler Knights',
  gast: 'Blue Arrows U13',
  heimLogo: 'kirrweiler.png',
  gastLogo: 'wir.png',
  ort: 'Edenkoben',
  heimspiel: false,
}
const zeige = (props: object) => mount(NaechstesSpiel, { props: { game: null, ...props } })

describe('NaechstesSpiel', () => {
  it('zeigt bei einem Spiel aus den Terminen den Gegner', () => {
    const auswaerts = zeige({ termin, keinSpielbetrieb: true })
    expect(auswaerts.text()).toContain('Nächstes Spiel')
    expect(auswaerts.text()).toContain('Auswärts')
    expect(auswaerts.text()).toContain('Freundschaftsspiel bei')
    expect(auswaerts.text()).toContain('Kirrweiler Knights')
    expect(auswaerts.text()).toContain('So, 21.02.2027 · 13:00 Uhr')
    expect(auswaerts.find('img').attributes('src')).toBe('kirrweiler.png')

    const heim = zeige({
      termin: { ...termin, heim: termin.gast, gast: termin.heim, heimspiel: true },
    })
    expect(heim.text()).toContain('Freundschaftsspiel gegen')
    expect(heim.text()).toContain('Kirrweiler Knights')
  })

  it('zeigt Turniere ohne Heim und Auswärts', () => {
    const text = zeige({
      termin: { ...termin, label: 'Turnier', heim: 'Sommerturnier', gast: undefined, uhrzeit: '' },
    }).text()
    expect(text).toContain('Sommerturnier')
    expect(text).not.toMatch(/Auswärts|Heim|·/)
  })

  it('zeigt ohne Spiel den passenden Hinweis', () => {
    expect(zeige({}).text()).toContain('Aktuell ist kein Spiel angesetzt.')
    expect(zeige({ keinSpielbetrieb: true }).text()).toContain('kein Spielbetrieb')
  })
})
