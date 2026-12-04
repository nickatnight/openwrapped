import { unsupportedFile } from '@/components/home/useWraps'
import { year } from '@/lib/year'

import { ExportProof, GuideHero, MakeYourWrap, Section } from './HowTo'

const rides = <code>rider_lifetime_trips-0.csv</code>
const eats = <code>eats_order_details-0.csv</code>

export function HowToUber() {
  return (
    <main className="doc">
      <GuideHero
        name="Uber"
        title={['Your Uber', 'data.']}
        lede="How to get your rides and Uber Eats orders and turn them into a wrap."
      />

      <Section heading="Request your data" shape="columns">
        <h3>In the app</h3>
        <ol>
          <li>Go to Account, then Settings, then Privacy, to open Uber's Privacy Center.</li>
          <li>Choose Download Your Data.</li>
        </ol>
        <h3>On the web</h3>
        <ol>
          <li>
            Go to Download Your Data at{' '}
            <a href="https://myprivacy.uber.com/exploreyourdata/download">myprivacy.uber.com</a> and
            sign in.
          </li>
          <li>Follow the steps on that page.</li>
        </ol>
      </Section>

      <Section heading="What to drop">
        <p>
          Drop the ZIP as it arrives. Or take just {rides} for rides and {eats} for Uber Eats from
          inside the ZIP, and drop either or both. Each file makes its own part of the wrap.
        </p>
      </Section>

      <Section
        heading="What the wrap reads"
        shape="spread"
        proof={
          <ExportProof
            name="Uber"
            file="rider_lifetime_trips-0.csv"
            columns={[
              'city_name',
              'flow',
              'product_type_name',
              'currency_code',
              'begintrip_timestamp_local',
              'trip_distance_miles',
              'status',
              'original_fare_local',
            ]}
            hiddenColumns={79}
            rows={[
              [
                'San Francisco',
                'UberX',
                'UberX',
                'USD',
                '2026-12-12 01:14:09',
                '4.82',
                'completed',
                '18.40',
              ],
              [
                'Oakland',
                'UberX',
                'UberX',
                'USD',
                '2026-12-11 18:42:51',
                '7.15',
                'completed',
                '24.75',
              ],
              [
                'San Francisco',
                'UberX',
                'UberX',
                'USD',
                '2026-12-10 22:05:37',
                '0.00',
                'rider_canceled',
                '5.00',
              ],
            ]}
            cards={[
              {
                title: 'Rides taken',
                columns: ['status', 'original_fare_local', 'currency_code'],
              },
              { title: 'Miles traveled', columns: ['trip_distance_miles'] },
              { title: 'Top cities', columns: ['city_name'] },
              { title: 'Late-night rides', columns: ['begintrip_timestamp_local'] },
            ]}
            alsoRead={['flow', 'product_type_name']}
          />
        }
      >
        <p>
          From the trips file it reads each ride's status, start time, fare, currency, distance in
          miles and city. It leaves out Eats deliveries listed among the trips, because they aren't
          rides.
        </p>
        <p>
          From the Eats file it reads each order's status, time, price and currency. It counts each
          order once, however many items it had.
        </p>
        <p>
          The wrap skips rides and orders that were not completed. If the export splits a file into
          parts, the wrap reads every part.
        </p>
        <ul>
          <li>Rides taken, and what they cost in fares.</li>
          <li>Miles traveled.</li>
          <li>Your top five cities.</li>
          <li>Late-night rides, started between midnight and 4am.</li>
          <li>Uber Eats orders, and what you spent on them.</li>
          <li>
            Your busiest day, if you took three or more rides in one day, and your longest streak,
            if you rode on three or more days in a row.
          </li>
          <li>
            The same two for Uber Eats: three or more orders in one day, or orders on three or more
            days in a row.
          </li>
        </ul>
        <p>
          Fares show in the currency of the first completed {year} ride listed in the file. Eats
          spending shows in the currency of the first completed {year} order listed in the file. If
          you paid in more than one currency in {year}, the wrap adds it all up as if it were in
          that one currency.
        </p>
        <p>
          Only rides and orders from {year} count. Uber records them in the local time where they
          happened, and the wrap reads them that way, whatever your device's time zone.
        </p>
        <p>
          Your browser reads the files in its tab, and nothing is uploaded. From the ZIP, the wrap
          opens only the trips and Eats files and never reads the other files.
        </p>
      </Section>

      <Section heading="If it goes wrong" shape="columns">
        <h3>"{unsupportedFile}"</h3>
        <p>
          The page found neither {rides} nor {eats} in what you dropped. That happens if you dropped
          a different file from the download, or renamed it. If your ZIP holds neither file, the
          wrap has nothing to read.
        </p>
        <h3>"No activity found for {year}."</h3>
        <p>The files have no completed rides or orders dated {year}, in local time.</p>
        <h3>A total is in the wrong currency</h3>
        <p>
          The wrap uses the currency of the first completed {year} ride, or Eats order, listed in
          the file. If you rode or ordered in more than one currency in {year}, the total mixes
          them.
        </p>
      </Section>

      <MakeYourWrap name="Uber">
        If Uber moves its menus, follow{' '}
        <a href="https://help.uber.com/riders/article/whats-in-your-data-download?nodeId=3d476006-87a4-4404-ac1e-216825414e05">
          Uber's own instructions
        </a>
        .
      </MakeYourWrap>
    </main>
  )
}
