export type Leave = {
  value: 'file' | 'github' | 'gitlab' | 'hackernews' | 'umami'
  action: string
  /** What leaves the browser. */
  what: string
  /** Where it goes; none when nothing leaves. */
  to?: string
  more?: string
}

// One list for the Privacy page's picker and the home page's table, so the two can't disagree.
export function leaves(counting: boolean): Leave[] {
  const ip = 'which also sees your IP address'
  return [
    {
      value: 'file',
      action: 'Drop a file',
      what: 'Nothing.',
      more: 'Your browser reads it and makes the video and cards on your device.',
    },
    {
      value: 'github',
      action: 'Look up a GitHub handle',
      what: 'The handle and the year',
      to: `api.github.com, ${ip}`,
    },
    {
      value: 'gitlab',
      action: 'Look up a GitLab username',
      what: 'The username, its account number and the year',
      to: `gitlab.com, ${ip}`,
    },
    {
      value: 'hackernews',
      action: 'Look up a Hacker News username',
      what: "The username and the year's start and end",
      to: `hn.algolia.com, ${ip}`,
    },
    counting
      ? {
          value: 'umami',
          action: 'Open a page',
          what: 'Which page you opened, the page you came from, your browser, system, device, screen size, language and IP address',
          to: 'the page counter',
          more: 'The counter turns the IP address into a rough location. When you open a sample, make a wrap from a handle or a file, or save one, it also counts that action by its name alone.',
        }
      : {
          value: 'umami',
          action: 'Open a page',
          what: 'Nothing.',
          more: 'No page on this site is counted.',
        },
  ]
}

/** The Privacy page's one-sentence answer: what leaves, to where, then any more. */
export const answer = ({ what, to, more }: Leave) =>
  [to ? `${what}, to ${to}.` : what, more].filter(Boolean).join(' ')
