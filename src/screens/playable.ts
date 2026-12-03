/** The apps that can be played, so can have scores, achievements and stats. */
import { registry } from '../framework/apps';

export const playable = registry.listed
  .map((entry) => entry.manifest)
  .filter((manifest) => !manifest.unfinished);
