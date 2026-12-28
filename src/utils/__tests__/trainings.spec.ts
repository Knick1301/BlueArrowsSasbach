import { afterEach, describe, expect, it, vi } from 'vitest'
import { getTeamNames } from '@/utils/trainings'

const get = vi.hoisted(() => vi.fn<(pfad: string, optionen: object) => Promise<unknown>>())
vi.mock('@storyblok/vue', () => ({ useStoryblokApi: () => ({ get }) }))

afterEach(() => vi.resetAllMocks())

describe('getTeamNames', () => {
  it('liefert die Überschrift der Teamseiten, sonst den Namen der Story', async () => {
    get.mockResolvedValue({
      data: {
        stories: [
          { slug: 'schueler-2', name: 'alt', content: { title: 'Schüler 2' } },
          { slug: 'damen', name: 'Damen', content: {} },
        ],
      },
    })
    expect(await getTeamNames(['schueler-2', 'damen'])).toEqual({
      'schueler-2': 'Schüler 2',
      damen: 'Damen',
    })
    expect(get.mock.calls[0]![1]).toMatchObject({ by_slugs: 'teams/schueler-2,teams/damen' })
  })

  it('fragt ohne unbekannte Teams nichts ab und übersteht Ladefehler', async () => {
    expect(await getTeamNames([])).toEqual({})
    expect(get).not.toHaveBeenCalled()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    get.mockRejectedValue(new Error('offline'))
    expect(await getTeamNames(['u11'])).toEqual({})
  })
})
