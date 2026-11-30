import { DATE_LOCALE, PROJECTS_TEXT, type ProjectSortId } from '@config/projects_config';
import type { Project } from '@/lib/schemas/project';

export interface ProjectQuery {
  search: string;
  sort: ProjectSortId;
  showArchived: boolean;
}

/** Projects matching the search (name, description, tags), sorted. Archived ones are hidden unless asked. */
export function queryProjects(projects: Project[], { search, sort, showArchived }: ProjectQuery) {
  const needle = search.trim().toLowerCase();
  const matches = projects.filter((p) => {
    if (p.archived && !showArchived) return false;
    if (!needle) return true;
    return (
      p.name.toLowerCase().includes(needle) ||
      p.description.toLowerCase().includes(needle) ||
      p.tags.some((t) => t.includes(needle))
    );
  });
  const collator = new Intl.Collator(DATE_LOCALE, { sensitivity: 'base', numeric: true });
  return matches.sort((a, b) => {
    if (sort === 'name') return collator.compare(a.name, b.name);
    if (sort === 'created') return b.createdAt.localeCompare(a.createdAt);
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
];

/** "3 hours ago", "yesterday", or "just now" for times under a minute. */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const seconds = (new Date(iso).getTime() - now.getTime()) / 1000;
  const format = new Intl.RelativeTimeFormat(DATE_LOCALE, { numeric: 'auto' });
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return format.format(Math.round(seconds / size), unit);
  }
  return PROJECTS_TEXT.justNow;
}

/** Two-letter monogram for a project's placeholder cover. */
export function monogram(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? '').slice(0, 2);
  return letters.toUpperCase();
}
