import { year } from '../domain'
import { GuideHero, MakeYourWrap, Section } from './HowTo'
import { unsupportedFile } from './useWraps'

const file = <code>ViewingActivity.csv</code>

export function HowToNetflix() {
  return (
    <main className="doc">
      <GuideHero
        title={['Your Netflix', 'data.']}
        lede="How to get your viewing history from Netflix and turn it into a wrap."
        card="late-night-sessions"
        alt="23 late-night sessions"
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
          Netflix says it may take up to 30 days from the date it verifies your request to produce
          the file.
        </p>
        <p>
          On someone else's account? If your profile has your email address, Netflix asks you to
          write to privacy@netflix.com instead, and it tells the account owner about the request.
        </p>
      </Section>

      <Section heading="What to drop">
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

      <Section heading="What the wrap reads">
        <p>
          From {file} it reads each viewing session's title, start time, duration and device.
          Sessions Netflix marks as supplemental video, such as trailers and previews, are skipped.
          Every profile in the file counts. When two or more profiles watched in {year}, the wrap
          also shows who watched most and each profile's favorite show, and you can pick one profile
          for its own wrap and video.
        </p>
        <ul>
          <li>Hours watched, and how many viewing sessions.</li>
          <li>
            Your top five shows, by sessions. A show is the title up to its first colon, so every
            episode counts toward its series.
          </li>
          <li>Late-night sessions, started between midnight and 4am.</li>
          <li>The device you watched on most.</li>
          <li>Your busiest day and your longest run of days in a row, once each reaches three.</li>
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

      <Section heading="If it goes wrong">
        <h3>"{unsupportedFile}"</h3>
        <p>
          The page found no {file} in what you dropped. That can mean another file from the
          download, or a renamed one. The file from the Download all link on Netflix's Viewing
          activity page is a different one, and the wrap doesn't read it.
        </p>
        <h3>"No activity found for {year}."</h3>
        <p>
          The file has no sessions dated {year}, apart from trailers and previews. Times are UTC
          read in your device's time zone, so a session in the first or last hours of the year can
          land in the year next to it.
        </p>
        <h3>A title is cut short in Top shows</h3>
        <p>
          The wrap keeps the title up to its first colon, to group episodes into a series. A movie
          with a colon in its name loses the rest.
        </p>
      </Section>

      <MakeYourWrap>
        If Netflix moves its menus, follow{' '}
        <a href="https://help.netflix.com/en/node/100624">Netflix's own instructions</a>.
      </MakeYourWrap>
    </main>
  )
}
