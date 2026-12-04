import { year } from '@/lib/year'

import { EndFrame, ExportProof, GuideHero, Section, WrapButton } from './HowTo'

const base = import.meta.env.BASE_URL

export function HowToHackerNews() {
  return (
    <main className="doc">
      <GuideHero
        name="Hacker News"
        title={['Your Hacker News', 'year.']}
        lede="How to make a wrap of your Hacker News stories and comments, and what a lookup sends."
      />

      <Section heading="What to type" shape="numbered">
        <ol>
          <li>
            On the <a href={base}>home page</a>, pick Hacker News under "Or try it with your
            handle".
          </li>
          <li>Type your username with the same capitals as on your HN profile.</li>
          <li>Press Look up.</li>
        </ol>
        <p>
          Usernames are case-sensitive: to HN Search, <code>dang</code> and <code>DANG</code> are
          different names. There's no export to request, no sign-in and no password.
        </p>
      </Section>

      <Section heading="What a lookup sends">
        <p>
          Your browser asks Hacker News Search, which Algolia runs for Hacker News. Every request
          goes to{' '}
          <code className="path">
            hn.algolia.com/
            <wbr />
            api/v1/search_by_date
          </code>{' '}
          and carries only your username and the start and end of {year}, with no cookies. Algolia
          sees your IP address, as any site you visit does. See{' '}
          <a href="https://www.algolia.com/policies/privacy">Algolia's privacy policy</a> for what
          it keeps.
        </p>
        <p>
          A lookup takes 2 requests for most people and at most 10 for a very busy year. HN Search
          allows 10,000 requests an hour from one IP address.
        </p>
      </Section>

      <Section
        heading="What the wrap reads"
        shape="spread"
        proof={
          <ExportProof
            name="Hacker News"
            file="HN Search stories"
            columns={['objectID', 'title', 'points', 'created_at_i']}
            rows={[
              ['45512871', 'Show HN: A tide clock for your terminal', '412', '1791594764'],
              ['45498120', 'Ask HN: What do you keep in a plain text file?', '22', '1791585663'],
              ['45530947', 'Ferry timetables from 1924, digitized', '26', '1791831930'],
            ]}
            cards={[
              { title: 'Stories', columns: ['objectID', 'points'] },
              { title: 'Points on your top story', columns: ['points', 'title'] },
              { title: 'Busiest month', columns: ['created_at_i'] },
              { title: 'Late-night posts', columns: ['created_at_i'] },
            ]}
          />
        }
      >
        <p>
          From each story it reads the title, points and time. From each comment it reads only the
          time, never the text.
        </p>
        <ul>
          <li>Stories you submitted, and their points in all.</li>
          <li>Your top story, by points.</li>
          <li>Comments you wrote.</li>
          <li>Your busiest month, and late-night posts, made between midnight and 4am.</li>
          <li>
            Your busiest day, if you posted three or more times in one day, and your longest streak,
            if you posted on three or more days in a row.
          </li>
        </ul>
        <p>
          Only posts from {year} count, and the wrap reads times in your device's time zone. The
          counts come from HN Search, which leaves out dead and deleted posts. So they can differ a
          little from your profile. If you posted more than 5,000 stories or comments in the year,
          the points, the top story and the cards about when you posted use your latest 5,000 of
          each.
        </p>
      </Section>

      <Section heading="If it goes wrong" shape="columns">
        <h3>"No Hacker News user named …"</h3>
        <p>
          HN Search found no posts at all by that name. Check the capitals against your profile. You
          also see this message for an account that has never posted.
        </p>
        <h3>"No Hacker News stories or comments by … in {year}."</h3>
        <p>
          The account has posts, but none dated {year}. The wrap reads times in your device's time
          zone, so a post in the first or last hours of the year can count toward the year before or
          after.
        </p>
        <h3>"Hacker News Search limits lookups, and the limit is used up."</h3>
        <p>
          Too many requests came from your IP address this hour, perhaps from other people on your
          network. Try again later.
        </p>
      </Section>

      <Section heading="Make your wrap" shape="close" proof={<EndFrame name="Hacker News" />}>
        <p>
          Go to the home page, pick Hacker News and type your username. The{' '}
          <a href={`${base}privacy/`}>privacy page</a> says what the site does with your data.
        </p>
        <p>
          <WrapButton />
        </p>
      </Section>
    </main>
  )
}
