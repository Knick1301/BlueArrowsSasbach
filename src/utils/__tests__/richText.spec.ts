import { describe, expect, it } from 'vitest'
import { hatInhalt } from '../richText'

describe('hatInhalt', () => {
  it('erkennt fehlende und leere Werte', () => {
    expect(hatInhalt(undefined)).toBe(false)
    expect(hatInhalt(null)).toBe(false)
    expect(hatInhalt('')).toBe(false)
    expect(hatInhalt('   ')).toBe(false)
  })

  it('erkennt Text als Inhalt', () => {
    expect(hatInhalt('Eine Legende.')).toBe(true)
  })

  it('wertet leeres Storyblok-Richtext als leer', () => {
    expect(hatInhalt({ type: 'doc', content: [{ type: 'paragraph' }] })).toBe(false)
    expect(
      hatInhalt({
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: ' ' }] }],
      }),
    ).toBe(false)
  })

  it('findet Text tief im Richtext', () => {
    expect(
      hatInhalt({
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Kapitän' }] }],
      }),
    ).toBe(true)
  })

  it('zählt Bilder ohne Text als Inhalt', () => {
    expect(hatInhalt({ type: 'doc', content: [{ type: 'image' }] })).toBe(true)
  })
})
