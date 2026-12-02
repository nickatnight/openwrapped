import type { Slide, StatSlide } from '../domain'
import { busiestMonth, funFacts, lateNight, monthBlocks, ranking } from '../ingest/stats'

type Post = {
  at: Date
  text: string
  likes: number
  reposts: number
  tags: string[]
  reply: boolean
}

// capped: the read stopped at the page cap before reaching the start of the year.
export type Activity = { posts: Post[]; capped: boolean }

// The same grouping formatStat gives the big number on the card.
const grouped = new Intl.NumberFormat().format
const counted = (n: number, one: string, many: string) => `${grouped(n)} ${n === 1 ? one : many}`

const topTextLength = 100

function excerpt(text: string) {
  const chars = [...text.replace(/\s+/g, ' ').trim()]
  if (!chars.length) return '(no text)'
  if (chars.length <= topTextLength) return chars.join('')
  return `${chars
    .slice(0, topTextLength - 1)
    .join('')
    .trimEnd()}…`
}

export function blueskySlides({ posts, capped }: Activity): Slide[] {
  const dates = posts.map((p) => p.at)
  const replies = posts.filter((p) => p.reply).length
  const read = `your latest ${grouped(posts.length)} posts`
  const note = capped ? `, in ${read}` : ''
  const atLeast = capped ? ', at least' : ''
  const likes = posts.reduce((sum, p) => sum + p.likes, 0)
  const reposts = posts.reduce((sum, p) => sum + p.reposts, 0)
  const top = posts.reduce<Post | undefined>(
    (a, p) => (p.likes > (a?.likes ?? 0) ? p : a),
    undefined,
  )
  const tags = posts.flatMap((p) => [...new Set(p.tags.map((t) => `#${t.toLowerCase()}`))])

  const posted: Slide[] = posts.length
    ? [
        {
          kind: 'stat',
          title: 'Posts',
          value: posts.length - replies,
          detail: `and ${counted(replies, 'reply', 'replies')}${atLeast}`,
          lead: 'How much did you post?',
        },
      ]
    : []
  const liked: Slide[] =
    likes || reposts
      ? [
          {
            kind: 'stat',
            title: 'Likes received',
            value: likes,
            detail: `and ${counted(reposts, 'repost', 'reposts')}${atLeast}`,
            lead: 'How many likes did your posts get?',
          },
        ]
      : []
  const topped: Slide[] = top
    ? [
        {
          kind: 'stat',
          title: 'Likes on your top post',
          value: top.likes,
          detail: excerpt(top.text),
          lead: 'Which post did people like most?',
        },
      ]
    : []
  const tagged: Slide[] = tags.length
    ? [
        {
          ...ranking('Top hashtags', tags, capped ? `of ${read}` : 'posts'),
          lead: 'Which hashtags did you use most?',
        },
      ]
    : []
  const timed: Slide[] = dates.length
    ? [
        {
          kind: 'stat',
          title: 'Busiest month',
          value: busiestMonth(dates),
          ...(capped && { detail: `In ${read}` }),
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
  return [...posted, ...liked, ...topped, ...tagged, ...timed]
}
