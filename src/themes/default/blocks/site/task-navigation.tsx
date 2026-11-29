import { Link } from '@/core/i18n/navigation';

export interface TaskNavigationContent {
  label: string;
  links: { title: string; href: string }[];
}

/** Shortcuts to existing examples, costs and the matching output workflow. */
export function TaskNavigation({ content }: { content?: TaskNavigationContent }) {
  if (!content) return null;
  return (
    <nav aria-label={content.label} className="mt-5 flex flex-wrap gap-x-6 gap-y-1 text-sm" data-task-navigation>
      {content.links.map((link) => (
        <Link key={link.href} href={link.href} className="link-u inline-flex min-h-11 items-center py-2 focus-visible:outline-2 focus-visible:outline-offset-4">
          {link.title}
        </Link>
      ))}
    </nav>
  );
}
