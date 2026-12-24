import { expect, it } from 'vitest';
import { CLUBS } from '../../data/clubs';
import { VENUES } from '../../ui/match/venues';

it('todo clube tem o seu ginásio, e as placas ficam em lados que existem', () => {
  for (const c of CLUBS) {
    const v = VENUES[c.id]; expect(v, c.id).toBeDefined(); expect(v.sides.fundo?.length, c.id).toBeGreaterThan(0);
    for (const s of v.signs ?? []) if (s.at === 'grade') expect(v.sides[s.side], `${c.id}: ${s.t}`).toBeDefined();
    if (v.corners) expect(v.sides.esquerda && v.sides.direita, c.id).toBeTruthy();
  }
  expect(Object.keys(VENUES)).toHaveLength(CLUBS.length);
});
