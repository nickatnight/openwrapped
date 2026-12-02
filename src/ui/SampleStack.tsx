// Frames from the video renderer, exported once; the commit that added public/samples/ says how to remake them.
// The middle image is the front card.
const cards = ['rides-taken', 'top-restaurants', 'late-night-sessions']

export function SampleStack() {
  return (
    <figure className="sample">
      <div className="fan" aria-hidden="true">
        {cards.map((name) => (
          <img
            key={name}
            src={`/samples/${name}.webp`}
            alt=""
            width={432}
            height={768}
            decoding="async"
          />
        ))}
      </div>
      <figcaption>Example cards. Yours come from your own data.</figcaption>
    </figure>
  )
}
