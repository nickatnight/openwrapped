import { year } from '../domain'
import { GuideHero, MakeYourWrap, Section } from './HowTo'
import { unsupportedFile } from './useWraps'

const file = <code>consumer_order_details.csv</code>

export function HowToDoorDash() {
  return (
    <main className="doc">
      <GuideHero
        title={['Your DoorDash', 'data.']}
        lede="How to get your order history from DoorDash and turn it into a wrap."
        card="top-restaurants"
        alt="top restaurants, Pho Ha with 14 orders, Taqueria Sol with 9 and Golden Wok with 6"
      />

      <Section heading="Request your data">
        <h3>On the web</h3>
        <ol>
          <li>On doordash.com, open Account Settings from the home page.</li>
          <li>Click Manage Account at the top right of your profile box.</li>
          <li>Select Request Archive and follow the steps.</li>
        </ol>
        <p>
          DoorDash's privacy policy also links straight to the{' '}
          <a href="https://www.doordash.com/consumer/privacy/manage_account">Manage Account page</a>{' '}
          for desktop.
        </p>
        <h3>In the app</h3>
        <ol>
          <li>Go to your account.</li>
          <li>Under Account Settings, tap Manage Account, then the Manage Account button.</li>
          <li>Finish the 2-step verification.</li>
          <li>Under Account Data, tap Request Archive.</li>
        </ol>
        <p>
          DoorDash shows a confirmation screen, then emails you when your archive is ready to
          download.
        </p>
      </Section>

      <Section heading="What to drop">
        <p>
          Unzip the archive and drop {file} on the home page. It's the only file the wrap needs.
        </p>
      </Section>

      <Section heading="What the wrap reads">
        <p>
          From {file} it reads each item's order time, store, name, quantity and unit price. The
          file has one row per item and no order number, so items from one store with the same order
          time count as one order.
        </p>
        <ul>
          <li>Orders placed, and how many items they held.</li>
          <li>
            What you spent on food: unit price times quantity, before fees, tax and tip, shown in US
            dollars, because the file has no currency column.
          </li>
          <li>Your top five restaurants and your five most ordered items.</li>
          <li>Your busiest month.</li>
          <li>Your busiest day and your longest run of days in a row, once each reaches three.</li>
        </ul>
        <p>
          Only orders from {year} count. DoorDash records times in UTC, and the wrap reads them in
          your device's time zone.
        </p>
        <p>
          Your browser reads the file in its tab, and nothing is uploaded. If you drop the ZIP, the
          wrap opens only {file} and never reads the other files.
        </p>
      </Section>

      <Section heading="If it goes wrong">
        <h3>Dropped the ZIP instead of the CSV</h3>
        <p>
          That works too: the wrap reads only {file} inside it. Unzipping first just means the page
          gets one file instead of the whole archive.
        </p>
        <h3>"{unsupportedFile}"</h3>
        <p>
          The page found no {file} in what you dropped. That can mean another file from the archive,
          or a renamed one. Drop it under the name DoorDash gave it.
        </p>
        <h3>"No activity found for {year}."</h3>
        <p>
          The file has no orders dated {year}. Times are UTC read in your device's time zone, so an
          order in the first or last hours of the year can land in the year next to it.
        </p>
      </Section>

      <MakeYourWrap>
        If DoorDash moves its menus, see{' '}
        <a href="https://help.doordash.com/en-us/consumers/article/i-want-to-delete-my-personal-information-data-from-doordash">
          DoorDash's help article
        </a>{' '}
        for the web steps, or "How do I access my data?" in{' '}
        <a href="https://about.doordash.com/en-us/privacy">DoorDash's privacy policy</a> for the app
        steps.
      </MakeYourWrap>
    </main>
  )
}
