import { unsupportedFile } from '@/components/home/useWraps'
import { breakAfter } from '@/components/ui/breakAfter'
import { year } from '@/lib/year'

import { ExportProof, GuideHero, MakeYourWrap, Section } from './HowTo'

const rides = <code>{breakAfter('passenger_rides.csv', '_')}</code>
const payments = <code>{breakAfter('payments_from_user.csv', '_')}</code>

export function HowToLyft() {
  return (
    <main className="doc">
      <GuideHero
        name="Lyft"
        title={['Your Lyft', 'data.']}
        lede="How to get your Lyft rides and turn them into a wrap."
      />

      <Section heading="Request your data" shape="numbered">
        <ol>
          <li>In the Lyft app, open Account, then Settings.</li>
          <li>Go to Safety, then Privacy, then Data management.</li>
          <li>Choose "Request your data".</li>
          <li>Confirm your identity when Lyft asks.</li>
        </ol>
        <p>Lyft emails you a download link, usually within a few hours.</p>
      </Section>

      <Section heading="What to drop" shape="statement">
        <p>
          Drop the ZIP as it arrives. Or unzip it and drop the {rides} file. To see what you paid,
          drop {payments} with it. The wrap needs the rides file, and the payments file alone makes
          no wrap.
        </p>
      </Section>

      <Section
        heading="What the wrap reads"
        shape="spread"
        proof={
          <ExportProof
            name="Lyft"
            file="passenger_rides.csv"
            columns={['status', 'pickup_timestamp', 'pickup_address', 'dropoff_timestamp']}
            hiddenColumns={8}
            rows={[
              [
                'finished',
                '2026-12-12 07:14:09 UTC',
                '1450 Harbor Way, Los Angeles, CA 90012, United States',
                '2026-12-12 07:31:40 UTC',
              ],
              [
                'finished',
                '2026-12-11 02:42:51 UTC',
                'LAX Terminal 3, Zone C2',
                '2026-12-11 03:30:12 UTC',
              ],
              ['canceled', '', '88 Orchard Ln, Santa Monica, CA 90401, USA', ''],
            ]}
            cards={[
              { title: 'Rides taken', columns: ['status', 'pickup_timestamp'] },
              { title: 'Time in a Lyft', columns: ['pickup_timestamp', 'dropoff_timestamp'] },
              { title: 'Top cities', columns: ['pickup_address'] },
              { title: 'Longest ride', columns: ['pickup_timestamp', 'dropoff_timestamp'] },
            ]}
          />
        }
      >
        <p>
          From {rides} it reads each ride's status, pickup and drop-off times, and pickup address.
          From {payments} it reads each charge's time, amount, currency and how it was paid. The
          wrap skips rides that were canceled or lapsed.
        </p>
        <ul>
          <li>
            Rides taken, and what your card paid Lyft. The payments file doesn't say which charge
            was for which ride, so the total also includes bike, scooter and tip charges. It leaves
            out anything paid with a coupon.
          </li>
          <li>Time in a Lyft: the hours from pickup to drop-off, added up.</li>
          <li>
            Your top five pickup cities. The wrap counts only pickup addresses that end in a state,
            ZIP code and country, so it leaves out airport and venue pickups.
          </li>
          <li>Your longest ride, in minutes.</li>
          <li>Late-night rides, picked up between midnight and 4am.</li>
          <li>
            Your busiest day, if you took three or more rides in one day, and your longest streak,
            if you rode on three or more days in a row.
          </li>
        </ul>
        <p>
          The export has no distance and no fare for each ride, so the wrap shows neither. What you
          paid shows in the currency of the first {year} card charge listed in the file.
        </p>
        <p>
          Only rides picked up in {year} count. Lyft records every time in UTC, the universal time
          zone, and the wrap converts each one to your device's time zone.
        </p>
        <p>
          Your browser reads the files in its tab, and nothing is uploaded. From the ZIP, the wrap
          opens only the rides and payments files and never reads the other nine, which hold your
          profile, logins, calls and messages.
        </p>
      </Section>

      <Section heading="If it goes wrong" shape="columns">
        <h3>"passenger_rides.csv isn't Lyft's list of rides."</h3>
        <p>
          The {rides} you dropped doesn't have the columns of Lyft's rides file. Drop the ZIP as it
          arrived, or the file inside it without editing it. If you changed the payments file, the
          message names {payments} instead.
        </p>
        <h3>"{unsupportedFile}"</h3>
        <p>
          The page found neither {rides} nor {payments} in what you dropped. That happens if you
          renamed them, or dropped a different file from the export, such as{' '}
          <code>lyft_bike_scooters.csv</code> on its own.
        </p>
        <h3>"No activity found for {year}."</h3>
        <p>
          The rides file has no finished rides picked up in {year}, counting by your device's time
          zone. Or you dropped only the payments file, which makes no wrap on its own.
        </p>
      </Section>

      <MakeYourWrap name="Lyft">
        If Lyft moves its menus, look for "Request your data" in the app's privacy settings, or read{' '}
        <a href="https://www.lyft.com/privacy">Lyft's privacy policy</a>.
      </MakeYourWrap>
    </main>
  )
}
