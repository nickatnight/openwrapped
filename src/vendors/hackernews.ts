import type { Slide, StatSlide } from '../domain'
import { busiestMonth, funFacts, lateNight, monthBlocks } from '../ingest/stats'

type Story = { at: Date; title: string; points: number }

/** The counts are HN Search's exact totals; the lists hold the posts read, which may be fewer. */
export type Activity = {
  stories: Story[]
  comments: Date[]
  storyCount: number
  commentCount: number
}

const counted = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`

export function hackerNewsSlides({
  stories,
  comments,
  storyCount,
  commentCount,
}: Activity): Slide[] {
  const dates = [...stories.map((s) => s.at), ...comments]
  const posts = storyCount + commentCount
  const read = `${dates.length} of your ${posts} posts`
  const note = dates.length < posts ? `, in ${read}` : ''
  const points = stories.reduce((sum, s) => sum + s.points, 0)
  const top = stories.reduce<Story | undefined>(
    (a, s) => (s.points > (a?.points ?? 0) ? s : a),
    undefined,
  )
  const storied: Slide[] = storyCount
    ? [
        {
          kind: 'stat',
          title: 'Stories',
          value: storyCount,
          detail: `for ${stories.length < storyCount ? 'at least ' : ''}${counted(points, 'point')} in all`,
          lead: 'How many stories did you submit?',
        },
      ]
    : []
  const topped: Slide[] = top
    ? [
        {
          kind: 'stat',
          title: 'Top story',
          value: top.points,
          detail: top.title,
          lead: 'Which story scored the most points?',
        },
      ]
    : []
  const commented: Slide[] = commentCount
    ? [{ kind: 'stat', title: 'Comments', value: commentCount, lead: 'How much did you comment?' }]
    : []
  const timed: Slide[] = dates.length
    ? [
        {
          kind: 'stat',
          title: 'Busiest month',
          value: busiestMonth(dates),
          ...(note && { detail: `In ${read}` }),
          lead: 'When did you post the most?',
          blocks: monthBlocks(dates),
          funFact: true,
        },
        {
          kind: 'stat',
          title: 'Late-night posts',
          value: lateNight(dates),
          detail: `Made between midnight and 4am${note}`,
          lead: 'Any posts after midnight?',
          funFact: true,
        },
        ...funFacts(dates, 'posts').map((f): StatSlide => ({ ...f, detail: `${f.detail}${note}` })),
      ]
    : []
  return [...storied, ...topped, ...commented, ...timed]
}
