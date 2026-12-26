// Themenbilder aus Storyblok: Enthält ein Termin-Titel ein Schlagwort (z. B. "Halloween"),
// wird eines der dazu hinterlegten Bilder angezeigt.

interface ThemenbildBlok {
  component: string
  schlagwort?: string
  bilder?: { filename?: string }[]
}

export interface Themenbild {
  schlagwoerter: string[]
  bilder: string[]
}

// Liest das Feld "themenbilder" (Blöcke vom Typ "themenbild") aus dem Inhalt einer Story.
// Im Feld "schlagwort" dürfen mehrere Begriffe durch Komma getrennt stehen.
export const parseThemenbilder = (content: unknown): Themenbild[] => {
  const bloecke = (content as { themenbilder?: unknown } | undefined)?.themenbilder
  if (!Array.isArray(bloecke)) return []

  return (bloecke as ThemenbildBlok[])
    .filter((blok) => blok.component === 'themenbild')
    .map((blok) => ({
      schlagwoerter: (blok.schlagwort ?? '')
        .split(',')
        .map((wort) => wort.trim().toLowerCase())
        .filter(Boolean),
      bilder: (blok.bilder ?? []).map((bild) => bild.filename ?? '').filter(Boolean),
    }))
    .filter((thema) => thema.schlagwoerter.length && thema.bilder.length)
}

// Zufälliges Bild des ersten Themas, dessen Schlagwort im Titel vorkommt
export const findeThemenbild = (
  titel: string | undefined,
  themen: Themenbild[],
): string | undefined => {
  const text = titel?.toLowerCase()
  if (!text) return undefined
  const thema = themen.find((t) => t.schlagwoerter.some((wort) => text.includes(wort)))
  if (!thema) return undefined
  return thema.bilder[Math.floor(Math.random() * thema.bilder.length)]
}
