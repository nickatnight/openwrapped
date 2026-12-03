export function WhatLeaves({ counting }: { counting: boolean }) {
  const actions = [
    [
      'file',
      'Drop a file',
      'Nothing. Your browser reads it and makes the video and cards on your device.',
    ],
    [
      'github',
      'Look up a GitHub handle',
      'The handle and the year, to api.github.com, which also sees your IP address.',
    ],
    [
      'gitlab',
      'Look up a GitLab username',
      'The username, its account number and the year, to gitlab.com, which also sees your IP address.',
    ],
    [
      'hackernews',
      'Look up a Hacker News username',
      "The username and the year's start and end, to hn.algolia.com, which also sees your IP address.",
    ],
    [
      'umami',
      'Open a page',
      counting
        ? 'Which page you opened, the page you came from, your browser, system, device, screen size, language and IP address, to the page counter. The counter turns the IP address into a rough location.'
        : 'Nothing. No page on this site is counted.',
    ],
  ] as const
  return (
    <fieldset className="leaves">
      <legend className="visually-hidden">Pick what you do on the site</legend>
      {actions.map(([value, action, answer], i) => (
        <label key={value}>
          <input
            type="radio"
            name="leaves"
            value={value}
            className="visually-hidden"
            defaultChecked={i === 0}
          />
          <span className="action">{action}</span>
          <span className="answer">{answer}</span>
        </label>
      ))}
    </fieldset>
  )
}
