import { vendors } from '@/lib/vendors'
import { handleSources } from '@/lib/vendors/handles'

const or = new Intl.ListFormat('en', { type: 'disjunction' })

// "Netflix, Uber, DoorDash, or Eventbrite" and "GitHub, GitLab, or Hacker News", for sentences on the home page.
export const exportNames = or.format(vendors.map((v) => v.name))
export const handleNames = or.format(handleSources.map((s) => s.name))
