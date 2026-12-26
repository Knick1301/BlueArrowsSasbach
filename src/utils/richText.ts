// Storyblok liefert ein leeres Richtext-Feld nicht als leer, sondern z. B. als
// { type: 'doc', content: [{ type: 'paragraph' }] } – deshalb nach echtem Inhalt suchen.
interface RichTextKnoten {
  type?: string
  text?: string
  content?: RichTextKnoten[]
}

// Bilder und eingebettete Blöcke zählen auch ohne Text als Inhalt.
const INHALT_OHNE_TEXT = new Set(['image', 'blok', 'horizontal_rule'])

const knotenHatInhalt = (knoten: RichTextKnoten): boolean =>
  !!knoten.text?.trim() ||
  INHALT_OHNE_TEXT.has(knoten.type ?? '') ||
  (knoten.content ?? []).some(knotenHatInhalt)

export const hatInhalt = (wert: unknown): boolean => {
  if (typeof wert === 'string') return wert.trim() !== ''
  if (wert && typeof wert === 'object') return knotenHatInhalt(wert as RichTextKnoten)
  return false
}
