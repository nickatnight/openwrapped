export type Leave = {
  value: 'file' | 'github' | 'gitlab' | 'hackernews' | 'bluesky' | 'link' | 'umami'
  action: string
  what: string
  to?: string
  more?: string
}

export function leaves(counting: boolean): Leave[] {
  const ip = 'which also sees your IP address'
  const lookup = counting
    ? {
        more: `The page counter also gets the action's name, "lookup", with the same details as a page view, but not the name you typed.`,
      }
    : {}
  return [
    {
      value: 'file',
      action: 'Drop a file',
      ...(counting
        ? {
            what: `The action's name, "drop", with the same details as a page view`,
            to: 'the page counter',
            more: 'The counter gets it only if the file makes a wrap. Nothing from the file leaves your browser. Your browser reads the file and makes the video and cards on your device.',
          }
        : {
            what: 'Nothing.',
            more: 'Your browser reads it and makes the video and cards on your device.',
          }),
    },
    {
      value: 'github',
      action: 'Look up a GitHub handle',
      what: 'The handle and the year',
      to: `api.github.com, ${ip}`,
      ...lookup,
    },
    {
      value: 'gitlab',
      action: 'Look up a GitLab username',
      what: 'The username, its account number and the year',
      to: `gitlab.com, ${ip}`,
      ...lookup,
    },
    {
      value: 'hackernews',
      action: 'Look up a Hacker News username',
      what: "The username and the year's start and end",
      to: `hn.algolia.com, ${ip}`,
      ...lookup,
    },
    {
      value: 'bluesky',
      action: 'Look up a Bluesky handle',
      what: 'The handle, and where in its feed to read next',
      to: `public.api.bsky.app, ${ip}`,
      ...lookup,
    },
    {
      value: 'link',
      action: "Open a wrap's link, or reload its page",
      what: 'The page address with the handle in it',
      to: `the host that serves openwrapped.com, ${ip}`,
      more: `A lookup that works puts its handle in the page address. Opening that address looks the handle up again and sends the same as a lookup you type.${counting ? ' The page counter counts the visit but never gets the handle.' : ''}`,
    },
    {
      value: 'umami',
      action: 'Open a page',
      ...(counting
        ? {
            what: 'Which page you opened, the page you came from, your browser, system, device, screen size, language and IP address',
            to: 'the page counter',
            more: 'The counter turns the IP address into a rough location. When you open a sample, make a wrap from a handle or a file, or save a wrap, the counter also gets that action\'s name, such as "save", with the same details. It gets nothing about your service, handle or file.',
          }
        : { what: 'Nothing.', more: 'No page on this site is counted.' }),
    },
  ]
}

export const answer = ({ what, to, more }: Leave) =>
  [to ? `${what}, to ${to}.` : what, more].filter(Boolean).join(' ')

/** The home table's two cells: what leaves (with any more), and where it goes. */
export const cells = ({ what, to, more }: Leave) =>
  [
    [to ? `${what}.` : what, more].filter(Boolean).join(' '),
    to === undefined ? 'Nowhere' : to.replace(/^the /, 'The '),
  ] as const
