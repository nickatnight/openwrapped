import { year } from '../domain'

const base = import.meta.env.BASE_URL
const file = <code>consumer_order_details.csv</code>

export function HowToDoorDash() {
  return (
    <main className="doc">
      <h1>Your DoorDash data.</h1>
      <p className="lede">How to get your order history from DoorDash and turn it into a wrap.</p>

      <div className="qa">
        <h2>Request your data</h2>
        <div>
          <h3>On the web</h3>
          <ol>
            <li>On doordash.com, open Account Settings from the home page.</li>
            <li>Click Manage Account at the top right of your profile box.</li>
            <li>Select Request Archive and follow the steps.</li>
          </ol>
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
        </div>
      </div>

      <div className="qa">
        <h2>What to drop</h2>
        <div>
          <p>
            Unzip the archive and drop {file} on the home page. It's the only file the wrap needs.
          </p>
        </div>
      </div>

      <div className="qa">
        <h2>What the wrap reads</h2>
        <div>
          <p>
            From {file} it reads each item's order time, store, name, quantity and unit price. The
            file has one row per item and no order number, so items from one store with the same
            order time count as one order.
          </p>
          <ul>
            <li>Orders placed, and how many items they held.</li>
            <li>
              What you spent on food: unit price times quantity, before fees, tax and tip, shown in
              US dollars, because the file has no currency column.
            </li>
            <li>Your top five restaurants and your five most ordered items.</li>
            <li>Your busiest month.</li>
            <li>
              Your busiest day and your longest run of days in a row, once each reaches three.
            </li>
          </ul>
          <p>
            Only orders from {year} count. DoorDash records times in UTC, and the wrap reads them in
            your device's time zone.
          </p>
          <p>
            Your browser reads the file in its tab, and nothing is uploaded. If you drop the ZIP,
            the wrap opens only {file} and never reads the other files.
          </p>
        </div>
      </div>

      <div className="qa">
        <h2>If it goes wrong</h2>
        <div>
          <h3>Dropped the ZIP instead of the CSV</h3>
          <p>
            That works too: the wrap reads only {file} inside it. Unzipping first just means the
            page gets one file instead of the whole archive.
          </p>
          <h3>"Didn't find a supported export in that file."</h3>
          <p>
            The page found no {file}. You may have dropped another file from the archive, or renamed
            it. Drop it under the name DoorDash gave it.
          </p>
          <h3>"No activity found for {year}."</h3>
          <p>
            The file has no orders dated {year}. Times are UTC read in your device's time zone, so
            an order in the first or last hours of the year can land in the year next to it.
          </p>
        </div>
      </div>

      <div className="qa">
        <h2>Make your wrap</h2>
        <div>
          <p>
            When you have the file, drop it on the <a href={base}>home page</a>. The{' '}
            <a href={`${base}privacy/`}>privacy page</a> says what the site does with your data. If
            DoorDash moves its menus, follow{' '}
            <a href="https://help.doordash.com/en-us/consumers/article/i-want-to-delete-my-personal-information-data-from-doordash">
              DoorDash's own instructions
            </a>
            .
          </p>
        </div>
      </div>
    </main>
  )
}
