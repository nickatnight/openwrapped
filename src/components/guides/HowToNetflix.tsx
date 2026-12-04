import { unsupportedFile } from '@/components/home/useWraps'
import { year } from '@/lib/year'

import { ExportProof, GuideHero, MakeYourWrap, Section } from './HowTo'

const file = <code>ViewingActivity.csv</code>

export function HowToNetflix() {
  return (
    <main className="doc">
      <GuideHero
        name="Netflix"
        title={['Your Netflix', 'data.']}
        lede="How to get your viewing history from Netflix and turn it into a wrap."
      />

      <Section heading="Request your data">
        <ol>
          <li>Sign in as the account owner.</li>
          <li>
            Go to{' '}
            <a href="https://www.netflix.com/account/getmyinfo">netflix.com/account/getmyinfo</a>{' '}
            and follow the instructions.
          </li>
        </ol>
        <p>
          Netflix says the file can take up to 30 days to arrive after it verifies your request.
        </p>
        <p>
          On someone else's account? If your profile has your email address, Netflix asks you to
          write to privacy@netflix.com instead, and it tells the account owner about the request.
        </p>
      </Section>

      <Section heading="What to drop" shape="statement">
        <p>
          Drop the ZIP as it arrives, or just{' '}
          <code className="path">
            CONTENT_INTERACTION/
            <wbr />
            ViewingActivity.csv
          </code>{' '}
          from inside it.
        </p>
      </Section>

      <Section
        heading="What the wrap reads"
        shape="spread"
        proof={
          <ExportProof
            name="Netflix"
            file="ViewingActivity.csv"
            columns={[
              'Profile Name',
              'Start Time',
              'Duration',
              'Attributes',
              'Title',
              'Supplemental Video Type',
              'Device Type',
              'Bookmark',
              'Latest Bookmark',
              'Country',
            ]}
            rows={[
              [
                'Sam',
                '2026-11-18 01:12:09',
                '00:47:12',
                '',
                'Harbor Lights: Season 2: Episode 4',
                '',
                'Smart TV',
                '00:47:12',
                '00:47:12',
                'US (United States)',
              ],
              [
                'Sam',
                '2026-11-17 21:30:44',
                '00:52:03',
                '',
                'The Quiet Year: Season 1: Episode 2',
                '',
                'Smart TV',
                '00:52:03',
                '00:52:03',
                'US (United States)',
              ],
              [
                'Alex',
                '2026-11-17 19:02:15',
                '00:38:40',
                '',
                'Salt & Smoke: Season 1: Episode 1',
                '',
                'iPhone',
                '00:38:40',
                '00:38:40',
                'US (United States)',
              ],
              [
                'Alex',
                '2026-11-17 19:01:02',
                '00:01:12',
                '',
                'Salt & Smoke: Season 1 (Trailer)',
                'TRAILER',
                'iPhone',
                '00:01:12',
                '00:01:12',
                'US (United States)',
              ],
            ]}
            cards={[
              { title: 'Hours watched', columns: ['Duration'] },
              { title: 'Top shows', columns: ['Title'] },
              { title: 'Late-night sessions', columns: ['Start Time'] },
              { title: 'Favorite device', columns: ['Device Type'] },
            ]}
            alsoRead={['Profile Name', 'Supplemental Video Type']}
          />
        }
      >
        <p>
          From {file} it reads each viewing session's title, start time, duration and device. The
          wrap skips sessions Netflix marks as supplemental video, such as trailers and previews.
          Every profile in the file counts. When two or more profiles watched in {year}, the wrap
          also shows who watched most and each profile's favorite show. You can also pick one
          profile to get a wrap and video of its own.
        </p>
        <ul>
          <li>Hours watched, and how many viewing sessions.</li>
          <li>
            Your top five shows, by sessions. A show is the title up to its first colon, so every
            episode counts toward its series.
          </li>
          <li>Late-night sessions, started between midnight and 4am.</li>
          <li>The device you watched on most.</li>
          <li>
            Your busiest day, if you watched three or more sessions in one day, and your longest
            streak, if you watched on three or more days in a row.
          </li>
        </ul>
        <p>
          Only sessions from {year} count. Netflix records start times in UTC, and the wrap reads
          them in your device's time zone.
        </p>
        <p>
          Your browser reads the file in its tab, and nothing is uploaded. From the ZIP, the wrap
          opens only {file} and never reads the other files.
        </p>
      </Section>

      <Section heading="If it goes wrong" shape="columns">
        <h3>"{unsupportedFile}"</h3>
        <p>
          The page found no {file} in what you dropped. That happens if you dropped a different file
          from the download, or renamed it. The file from the Download all link on Netflix's Viewing
          activity page is a different one, and the wrap doesn't read it.
        </p>
        <h3>"No activity found for {year}."</h3>
        <p>
          The file has no sessions dated {year}, apart from trailers and previews. Netflix records
          times in UTC, and the wrap reads them in your device's time zone. So a session in the
          first or last hours of the year can count toward the year before or after.
        </p>
        <h3>A title is cut short in Top shows</h3>
        <p>
          The wrap keeps the title up to its first colon, to group episodes into a series. A movie
          with a colon in its name loses the rest.
        </p>
      </Section>

      <MakeYourWrap name="Netflix">
        If Netflix moves its menus, follow{' '}
        <a href="https://help.netflix.com/en/node/100624">Netflix's own instructions</a>.
      </MakeYourWrap>
    </main>
  )
}
