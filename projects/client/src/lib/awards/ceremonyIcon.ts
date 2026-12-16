import award from '../icons/solid/award.svg?raw';
import crown from '../icons/solid/crown.svg?raw';
import globeStand from '../icons/solid/globe-stand.svg?raw';
import palette from '../icons/solid/palette.svg?raw';
import paw from '../icons/solid/paw.svg?raw';
import treePalm from '../icons/solid/tree-palm.svg?raw';
import trophyStar from '../icons/solid/trophy-star.svg?raw';
import tvRetro from '../icons/solid/tv-retro.svg?raw';

/**
 * Each ceremony's medal icon, from OG's own icon font since the real marks are trademarks: a star trophy for the
 * Oscars, a globe on its stand for the Golden Globes, a TV for the Emmys and a palette for their Creative Arts night,
 * Cannes's palm, Venice's crown for its lion, Berlin's paw for its bear, and a rosette for any other.
 */
const ICONS: Record<string, string> = {
  oscars: trophyStar,
  'golden-globes': globeStand,
  emmys: tvRetro,
  'emmys-creative-arts': palette,
  cannes: treePalm,
  venice: crown,
  berlin: paw,
};

export const ceremonyIcon = (slug: string): string => ICONS[slug] ?? award;
