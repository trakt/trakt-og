import type { AwardRow } from './awardsSchema.ts';

const oscars = { slug: 'oscars', name: 'Academy Awards', edition: 97, held_at: '2025-03-02' };
const globes = { slug: 'golden-globes', name: 'Golden Globe Awards', edition: 82, held_at: '2025-01-05' };
const ceremony = (slug: string, name: string, edition: number, held_at: string) => ({ slug, name, edition, held_at });

const row = (
  ceremony: AwardRow['ceremony'],
  category: string,
  won: boolean | null,
  person?: [id: number, slug: string, name: string],
  year = 2025,
): AwardRow => ({
  award: { slug: `${ceremony.slug}-${category.toLowerCase().replaceAll(' ', '-')}`, name: category },
  ceremony,
  year,
  won,
  ...(person ? { person: { name: person[2], ids: { trakt: person[0], slug: person[1] } } } : {}),
});

/** Dune: Part Two's rows as the API sends them, one of each category's winners marked as losing. */
export const duneAwardRows: AwardRow[] = [
  row(oscars, 'Academy Award for Best Sound', true, [422581, 'doug-hemphill', 'Doug Hemphill']),
  row(oscars, 'Academy Award for Best Sound', true, [495611, 'gareth-john', 'Gareth John']),
  row(oscars, 'Academy Award for Best Sound', true, [11773, 'ron-bartlett', 'Ron Bartlett']),
  row(oscars, 'Academy Award for Best Visual Effects', true, [571966, 'gerd-nefzer', 'Gerd Nefzer']),
  row(oscars, 'Academy Award for Best Visual Effects', true, [564293, 'rhys-salcombe', 'Rhys Salcombe']),
  row(oscars, 'Academy Award for Best Visual Effects', true, [2326196, 'stephen-james', 'Stephen James']),
  row(oscars, 'Academy Award for Best Cinematography', false, [51804, 'greig-fraser', 'Greig Fraser']),
  row(oscars, 'Academy Award for Best Production Design', false, [74901, 'patrice-vermette', 'Patrice Vermette']),
  row(oscars, 'Academy Award for Best Production Design', false, [4650, 'shane-vieau', 'Shane Vieau']),
  row(oscars, 'Academy Award for Best Sound', false, [42681, 'richard-king', 'Richard King']),
  row(oscars, 'Academy Award for Best Visual Effects', false, [1077212, 'paul-lambert', 'Paul Lambert']),
  row(globes, 'Golden Globe Award for Best Motion Picture - Drama', false),
];

/** Severance's: series awards only, nobody named, and no wins. */
export const severanceAwardRows: AwardRow[] = [
  row(
    ceremony('emmys', 'Primetime Emmy Awards', 77, '2025-09-14'),
    'Primetime Emmy Award for Outstanding Drama Series',
    false,
  ),
  row(
    ceremony('emmys', 'Primetime Emmy Awards', 74, '2022-09-12'),
    'Primetime Emmy Award for Outstanding Drama Series',
    false,
    undefined,
    2022,
  ),
  row(
    ceremony('golden-globes', 'Golden Globe Awards', 83, '2026-01-11'),
    'Golden Globe Award for Best Television Series - Drama',
    false,
    undefined,
    2026,
  ),
  row(
    ceremony('golden-globes', 'Golden Globe Awards', 80, '2023-01-10'),
    'Golden Globe Award for Best Television Series - Drama',
    false,
    undefined,
    2023,
  ),
];

/** A category still waiting on its winner. */
export const pendingAwardRow = (category: string) => row(oscars, category, null, undefined, 2026);

const globe = (edition: number, held: string, year: number, won: boolean | null = false) =>
  row(
    ceremony('golden-globes', 'Golden Globe Awards', edition, held),
    'Golden Globe Award for Best Television Series - Musical or Comedy',
    won,
    undefined,
    year,
  );
const emmy = (edition: number, held: string, year: number) =>
  row(
    ceremony('emmys', 'Primetime Emmy Awards', edition, held),
    'Primetime Emmy Award for Outstanding Comedy Series',
    false,
    undefined,
    year,
  );

/** Only Murders in the Building's: a series nominated every year, with the next Golden Globes still to come. */
export const onlyMurdersAwardRows: AwardRow[] = [
  globe(84, '2027-01-10', 2027, null),
  globe(83, '2026-01-11', 2026),
  emmy(78, '2026-09-14', 2026),
  globe(82, '2025-01-05', 2025),
  emmy(77, '2025-09-14', 2025),
  globe(81, '2024-01-07', 2024),
  emmy(76, '2024-09-15', 2024),
  globe(80, '2023-01-10', 2023),
  emmy(75, '2024-01-15', 2023),
  globe(79, '2022-01-09', 2022),
  emmy(74, '2022-09-12', 2022),
];
