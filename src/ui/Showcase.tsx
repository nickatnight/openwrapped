const base = import.meta.env.BASE_URL

// The home page can't import the samples (they stay behind import() until See a sample wrap), so the slides and the
// pictures' words are written out here. Showcase.test.tsx keeps them equal to the samples and the guides' pictures.
const holds = [
  {
    name: 'Netflix',
    slides: [
      'Hours watched',
      'Top shows',
      'Late-night sessions',
      'Favorite device',
      'Busiest day',
      'Longest streak',
    ],
    pictures: [
      ['netflix/hours-watched.webp', 'The first card of a sample Netflix wrap: Hours watched, 188'],
      [
        'netflix/end.webp',
        'The last card of a sample Netflix wrap: Netflix 2026; Hours watched, 188; Top shows Harbor Lights, The Quiet Year, and Salt & Smoke',
      ],
    ],
  },
  {
    name: 'Uber',
    slides: [
      'Rides taken',
      'Miles traveled',
      'Top cities',
      'Late-night rides',
      'Busiest day',
      'Longest streak',
      'Uber Eats orders',
    ],
    pictures: [
      ['uber/rides-taken.webp', 'The first card of a sample Uber wrap: Rides taken, 86'],
      [
        'uber/end.webp',
        'The last card of a sample Uber wrap: Uber 2026; Rides taken, 86; Top cities San Francisco, Oakland, and Berkeley',
      ],
    ],
  },
  {
    name: 'DoorDash',
    slides: [
      'Orders placed',
      'Spent on food',
      'Top restaurants',
      'Most ordered',
      'Busiest month',
      'Busiest day',
      'Longest streak',
    ],
    pictures: [
      [
        'doordash/orders-placed.webp',
        'The first card of a sample DoorDash wrap: Orders placed, 29',
      ],
      [
        'doordash/end.webp',
        'The last card of a sample DoorDash wrap: DoorDash 2026; Orders placed, 29; Top restaurants Pho Ha, Taqueria Sol, and Golden Wok',
      ],
    ],
  },
  {
    name: 'Hacker News',
    slides: [
      'Stories',
      'Points on your top story',
      'Comments',
      'Busiest month',
      'Late-night posts',
      'Busiest day',
      'Longest streak',
    ],
    pictures: [
      ['hacker-news/stories.webp', 'The first card of a sample Hacker News wrap: Stories, 42'],
      [
        'hacker-news/end.webp',
        'The last card of a sample Hacker News wrap: Hacker News 2026; Stories, 42',
      ],
    ],
  },
  {
    name: 'GitHub',
    slides: [
      'Commits',
      'Pull requests',
      'Top repos',
      'Late-night commits',
      'Busiest day',
      'Longest streak',
    ],
    pictures: [['github/commits.webp', 'The first card of a sample GitHub wrap: Commits, 412']],
  },
  {
    name: 'GitLab',
    slides: [
      'Commits pushed',
      'Merge requests',
      'Top projects',
      'Busiest month',
      'Late-night pushes',
      'Busiest day',
      'Longest streak',
    ],
    pictures: [
      ['gitlab/commits-pushed.webp', 'The first card of a sample GitLab wrap: Commits pushed, 457'],
    ],
  },
]

export function Showcase({ onSample, error }: { onSample: (name: string) => void; error: string }) {
  return (
    <section className="holds">
      <h2>What your wrap holds</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          onSample(String(new FormData(e.currentTarget).get('service')))
        }}
      >
        <fieldset className="holds-pick">
          <legend className="visually-hidden">Pick a service</legend>
          {holds.map((h, i) => (
            <label key={h.name}>
              <input
                type="radio"
                name="service"
                value={h.name}
                defaultChecked={i === 0}
                className="visually-hidden"
              />
              {h.name}
            </label>
          ))}
        </fieldset>
        {/* CSS shows the picked service's slides and card, so the picker works before hydration and without scripts. */}
        {holds.map((h) => (
          <div key={h.name} className="hold">
            <ol aria-label={`The slides of a ${h.name} wrap`}>
              {h.slides.map((title) => (
                <li key={title}>{title}</li>
              ))}
            </ol>
            <div className="hold-cards">
              {h.pictures.map(([src, alt]) => (
                <img
                  key={src}
                  src={`${base}samples/${src}`}
                  alt={alt}
                  width={432}
                  height={768}
                  loading="lazy"
                  decoding="async"
                />
              ))}
            </div>
          </div>
        ))}
        <div className="holds-play">
          <p>
            Busiest day and Longest streak show once each reaches three. See one played from a
            sample export, with no file.
          </p>
          <button type="submit" className="button primary">
            See a sample wrap
          </button>
          {error && (
            <p role="alert" className="callout callout-error">
              {error}
            </p>
          )}
        </div>
      </form>
    </section>
  )
}
