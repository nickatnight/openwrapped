import { unsupportedFile } from '@/components/home/useWraps'
import { year } from '@/lib/year'

import { ExportProof, GuideHero, MakeYourWrap, Section } from './HowTo'

const file = <code>Orders.json</code>
const privacyCenter = 'https://privacy.eventbrite.com/policies'

export function HowToEventbrite() {
  return (
    <main className="doc">
      <GuideHero
        name="Eventbrite"
        title={['Your Eventbrite', 'data.']}
        lede="How to get your Eventbrite ticket orders and turn them into a wrap."
      />

      <Section heading="Request your data" shape="numbered">
        <ol>
          <li>
            Go to <a href={privacyCenter}>privacy.eventbrite.com</a>.
          </li>
          <li>Choose "Take control of your data", then "Download data".</li>
          <li>Confirm the request.</li>
        </ol>
        <p>Eventbrite emails you a ZIP of your data when it's ready.</p>
      </Section>

      <Section heading="What to drop" shape="statement">
        <p>
          Drop the ZIP as it arrives. Or unzip it and drop {file} from its User profile folder. It's
          the only file the wrap needs.
        </p>
      </Section>

      <Section
        heading="What the wrap reads"
        shape="spread"
        proof={
          <ExportProof
            name="Eventbrite"
            file="Orders.json"
            columns={['event_name', 'organizer', 'venue', 'start_date', 'end_date', 'gross']}
            hiddenColumns={9}
            rows={[
              [
                'Night Ferry Live',
                'Tidewater Live',
                'Harbor Hall',
                '2026-09-12 20:00:00',
                '2026-09-12 23:00:00',
                '42.50',
              ],
              [
                'Lantern Walk',
                'City Lanterns',
                'Old Town Square',
                '2026-09-11 18:30:00',
                '2026-09-11 20:00:00',
                '0.00',
              ],
              [
                'Paper Moons Supper Club',
                'Open Air Society',
                'The Lantern Room',
                '2026-08-29 19:00:00',
                '2026-08-29 22:00:00',
                '64.10',
              ],
            ]}
            cards={[
              { title: 'Events', columns: ['event_name', 'start_date', 'gross'] },
              { title: 'Spent on tickets', columns: ['gross'] },
              { title: 'Top venues', columns: ['venue'] },
              { title: 'Busiest month', columns: ['start_date'] },
            ]}
            alsoRead={['organizer']}
          />
        }
      >
        <p>
          From each order in {file} it reads the event's name, venue, organizer and start time, and
          the order's total. If you placed two orders for the same event at the same start time,
          they count as one event.
        </p>
        <ul>
          <li>Events you had tickets for, and how many of them were free.</li>
          <li>
            What you spent on tickets: every order's total, fees included. It's shown in US dollars,
            because the file has no currency field.
          </li>
          <li>Your top five venues and your top five organizers.</li>
          <li>Your busiest month.</li>
          <li>
            Your busiest day, if you had three or more events in one day, and your longest streak,
            if you had events on three or more days in a row.
          </li>
        </ul>
        <p>
          Only events that start in {year} count, whenever you bought the ticket. The wrap reads
          each start time in the event's own local time.
        </p>
        <p>
          Your browser reads the file in its tab, and nothing is uploaded. If you drop the ZIP, the
          wrap opens only {file} and never reads the other files, which hold your addresses, your
          profile and any API keys.
        </p>
      </Section>

      <Section heading="If it goes wrong" shape="columns">
        <h3>"Orders.json isn't an Eventbrite order list."</h3>
        <p>
          The {file} you dropped holds something other than Eventbrite's list of orders. Drop the
          ZIP as it arrived, or the {file} inside it without editing it.
        </p>
        <h3>"{unsupportedFile}"</h3>
        <p>
          The page found no {file} in what you dropped. That happens if you renamed {file} before
          dropping it, or dropped a different file from the export, such as{' '}
          <code>Event attendance.json</code> on its own. Drop the ZIP, or {file} with its name
          unchanged.
        </p>
        <h3>"No activity found for {year}."</h3>
        <p>
          The file has no orders for events that start in {year}. A ticket bought in {year} for an
          event in {year + 1} counts toward {year + 1}.
        </p>
      </Section>

      <MakeYourWrap name="Eventbrite">
        If the ZIP never arrives, ask again from{' '}
        <a href={privacyCenter}>Eventbrite's privacy page</a>.
      </MakeYourWrap>
    </main>
  )
}
