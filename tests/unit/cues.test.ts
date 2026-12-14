import { expect, it } from 'vitest'
import { guessCompetencies } from '../../src/lib/heuristics'

it('matches cues at word starts only', () => {
  expect(guessCompetencies('Last semester I led a team of 4 at a hackathon and we won 2nd place out of 40 teams.')).not.toContain('technical')
  expect(guessCompetencies('I fixed a nasty race condition in the payments service')).toContain('technical')
  expect(guessCompetencies('Cut latency by 40%')).toEqual(expect.arrayContaining(['technical', 'impact']))
})
