import { year } from '@/lib/year'

import { EndFrame, ExportProof, GuideHero, Section, WrapButton } from './HowTo'

const base = import.meta.env.BASE_URL

const you = 'did:plc:7ka3x'
const handle = 'name.example.com'

export function HowToBluesky() {
  return (
    <main className="doc">
      <GuideHero
        name="Bluesky"
        title={['Your Bluesky', 'year.']}
        lede="How to make a wrap of your Bluesky posts and replies, and what a lookup sends."
      />

      <Section heading="What to type" shape="numbered">
        <ol>
          <li>
            On the <a href={base}>home page</a>, pick Bluesky under "Or try it with your handle".
          </li>
          <li>
            Type your full handle, such as <code>name.bsky.social</code> or your own domain. It's
            under your name on your profile, after the @.
          </li>
          <li>Press Look up.</li>
        </ol>
        <p>
          Capitals don't matter, and a leading @ is fine. There's no export to request, no sign-in
          and no password.
        </p>
      </Section>

      <Section heading="What a lookup sends">
        <p>
          Your browser asks Bluesky's public AppView, which Bluesky Social PBC runs. Every request
          goes to{' '}
          <code className="path">
            public.api.bsky.app/
            <wbr />
            xrpc/
            <wbr />
            app.bsky.feed.getAuthorFeed
          </code>{' '}
          and carries only your handle, the kind of feed and how many posts to send at once. From
          the second request on, it also carries the marker Bluesky sent back with the previous
          batch of posts, which says where that batch ended. Your browser sends no cookies. Bluesky
          sees your IP address, as any site you visit does. See{' '}
          <a href="https://bsky.social/about/support/privacy-policy">Bluesky's privacy policy</a>{' '}
          for what it keeps.
        </p>
        <p>
          Bluesky can't be asked for one year. So the lookup reads your feed back from today, 100
          items a request, and stops after 20 requests.
        </p>
      </Section>

      <Section
        heading="What the wrap reads"
        shape="spread"
        proof={
          <ExportProof
            name="Bluesky"
            file="Bluesky author feed"
            columns={[
              'author.did',
              'author.handle',
              'record.text',
              'record.createdAt',
              'record.reply',
              'record.facets',
              'likeCount',
              'repostCount',
            ]}
            rows={[
              [
                you,
                handle,
                'First tomatoes of the summer, grown on a fourth-floor balcony. Worth every trip up the stairs.',
                '2026-07-14T18:22:05Z',
                '',
                '#gardening',
                '318',
                '27',
              ],
              [
                you,
                handle,
                'Same here. The starter only rises in the warmest spot in the flat.',
                '2026-05-12T19:03:41Z',
                'reply',
                '#sourdough',
                '6',
                '0',
              ],
              [
                you,
                handle,
                'A heron on the canal again this morning.',
                '2026-03-02T07:15:10Z',
                '',
                '#birding',
                '14',
                '1',
              ],
            ]}
            cards={[
              { title: 'Posts', columns: ['record.reply'] },
              { title: 'Likes on your top post', columns: ['likeCount', 'record.text'] },
              { title: 'Top hashtags', columns: ['record.facets'] },
              { title: 'Busiest month', columns: ['record.createdAt'] },
            ]}
            alsoRead={['author.did', 'author.handle', 'repostCount']}
          />
        }
      >
        <p>
          It reads your public posts and replies. From each one it takes the text, the time, the
          hashtags, and its likes and reposts. It leaves out your reposts of other people's posts.
        </p>
        <ul>
          <li>Posts and replies you wrote.</li>
          <li>
            The likes and reposts they got, counted as of today, not as of the end of the year.
          </li>
          <li>Your top post, by likes, with the start of its text.</li>
          <li>Your top hashtags.</li>
          <li>Your busiest month, and late-night posts, made between midnight and 4am.</li>
          <li>
            Your busiest day, if you posted three or more times in one day, and your longest streak,
            if you posted on three or more days in a row.
          </li>
        </ul>
        <p>
          Only posts from {year} count, and the wrap reads times in your device's time zone. If 20
          requests don't reach the start of the year, the counts say "at least". The other cards
          then use the posts it read.
        </p>
        <p>
          Bluesky has a setting that asks apps not to show your account to people who aren't signed
          in. If you turned it on, OpenWrapped respects it and makes no wrap.
        </p>
      </Section>

      <Section heading="If it goes wrong" shape="columns">
        <h3>"No Bluesky account named …"</h3>
        <p>
          Bluesky has no account with that handle. Check it against your profile, including the part
          after the first dot.
        </p>
        <h3>"Bluesky didn't confirm that … is this account's handle"</h3>
        <p>
          Bluesky doesn't show this handle on the account right now. Usually the handle failed
          Bluesky's last check of its domain, or it moved to another account only recently. That
          often clears on its own. For your own domain, check its DNS record.
        </p>
        <h3>"No Bluesky posts or replies by … in {year}."</h3>
        <p>
          The account has no post or reply of its own dated {year}. The wrap reads times in your
          device's time zone, so a post in the first or last hours of the year can count toward the
          year before or after.
        </p>
        <h3>"… don't reach back to {year}."</h3>
        <p>
          The lookup made its 20 requests and read 2,000 feed items, reposts included. All of them
          are newer than {year}. A very busy account can't be wrapped for a year that far back.
        </p>
        <h3>"… asked Bluesky to hide their posts"</h3>
        <p>
          The account has the setting for people who aren't signed in turned on. Turn it off in
          Bluesky's privacy settings to make a wrap.
        </p>
        <h3>"Bluesky limits lookups, and the limit is used up."</h3>
        <p>
          Too many requests came from your IP address, perhaps from other people on your network.
          Try again in a few minutes.
        </p>
      </Section>

      <Section heading="Make your wrap" shape="close" proof={<EndFrame name="Bluesky" />}>
        <p>
          Go to the home page, pick Bluesky and type your handle. The{' '}
          <a href={`${base}privacy/`}>privacy page</a> says what the site does with your data.
        </p>
        <p>
          <WrapButton />
        </p>
      </Section>
    </main>
  )
}
