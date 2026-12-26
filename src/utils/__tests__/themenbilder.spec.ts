import { describe, expect, it } from 'vitest'
import { findeThemenbild, parseThemenbilder } from '@/utils/themenbilder'

const inhalt = {
  themenbilder: [
    {
      component: 'themenbild',
      schlagwort: 'Halloween, Grusel',
      bilder: [{ filename: 'https://a.storyblok.com/f/1/halloween-1.jpg' }],
    },
    { component: 'themenbild', schlagwort: 'Nikolaus', bilder: [] },
    { component: 'anderes', schlagwort: 'Weihnachten', bilder: [{ filename: 'x.jpg' }] },
  ],
}

describe('parseThemenbilder', () => {
  it('liest Schlagwörter (kommagetrennt, klein) und Bilder', () => {
    expect(parseThemenbilder(inhalt)).toEqual([
      {
        schlagwoerter: ['halloween', 'grusel'],
        bilder: ['https://a.storyblok.com/f/1/halloween-1.jpg'],
      },
    ])
  })

  it('kommt ohne Feld zurecht', () => {
    expect(parseThemenbilder({})).toEqual([])
    expect(parseThemenbilder(undefined)).toEqual([])
  })
})

describe('findeThemenbild', () => {
  const themen = parseThemenbilder(inhalt)

  it('findet ein Bild, wenn das Schlagwort im Titel vorkommt (Groß-/Kleinschreibung egal)', () => {
    expect(findeThemenbild('HALLOWEEN Disco', themen)).toBe(
      'https://a.storyblok.com/f/1/halloween-1.jpg',
    )
    expect(findeThemenbild('Gruselnacht', themen)).toBe(
      'https://a.storyblok.com/f/1/halloween-1.jpg',
    )
  })

  it('liefert nichts ohne Treffer', () => {
    expect(findeThemenbild('Sommer Disco', themen)).toBeUndefined()
    expect(findeThemenbild(undefined, themen)).toBeUndefined()
  })
})
