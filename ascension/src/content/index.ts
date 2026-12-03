// Typed access to the editable content files. Edit the JSON, not this file.
import modulesJson from './modules.json';
import rulesetJson from './ruleset.json';
import resourcesJson from './resources.json';
import type { CategoryKey, ContentLibrary, Module, Ruleset } from '../engine/types';

export const library = modulesJson as unknown as ContentLibrary;
export const ruleset = rulesetJson as unknown as Ruleset;
export const resources = resourcesJson;

const bySlug = new Map(library.modules.map((m) => [m.slug, m]));
export const getModule = (slug: string): Module | undefined => bySlug.get(slug);
export const categoryTitle = (key: CategoryKey) =>
  library.categories.find((c) => c.key === key)?.title ?? key;
