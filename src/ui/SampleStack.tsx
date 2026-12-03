const cards = ['rides-taken', 'top-restaurants', 'late-night-sessions', 'stories']
const front = 'top-restaurants'

export function SampleStack() {
  return (
    <figure className="sample">
      <div className="fan" aria-hidden="true">
        {cards.map((name) => (
          <img
            key={name}
            className={name === front ? 'front' : undefined}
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
