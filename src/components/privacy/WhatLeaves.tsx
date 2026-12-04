import { answer, leaves } from '@/components/ui/leaves'

export function WhatLeaves({ counting }: { counting: boolean }) {
  return (
    <fieldset className="leaves">
      <legend className="visually-hidden">Pick what you do on the site</legend>
      {leaves(counting).map((leave, i) => (
        <label key={leave.value}>
          <input
            type="radio"
            name="leaves"
            value={leave.value}
            className="visually-hidden"
            defaultChecked={i === 0}
          />
          <span className="action">{leave.action}</span>
          <span className="answer">{answer(leave)}</span>
        </label>
      ))}
    </fieldset>
  )
}
