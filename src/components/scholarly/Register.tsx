// The building blocks shared by the author and paper pages: the header, a section, a plain
// link list and the domain-grouped page chips.

import { type ReactNode, useId } from "react";
import { Link } from "react-router";
import { Badge, Disclosure, ReadoutStrip } from "@vitavision/ui";
import type { PageChip, PageGroup } from "../../lib/atlas/pageGroups.ts";

/** Focus ring for text links. */
export const LINK_FOCUS =
    "rounded-[2px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-signal";

/** A text link in a list or a line of names. */
export const TEXT_LINK = `text-fg no-underline hover:underline ${LINK_FOCUS}`;

interface RegisterHeaderProps {
    /** The way up: the Atlas view this page belongs to. */
    back: { to: string; label: string };
    title: ReactNode;
    /** Class of the `<h1>`. */
    titleClassName: string;
    /** Lines under the title (authors, venue). */
    children?: ReactNode;
    readout: { label: string; value: string | number | undefined }[];
    actions?: ReactNode;
}

export function RegisterHeader({ back, title, titleClassName, children, readout, actions }: RegisterHeaderProps) {
    return (
        <header className="flex flex-col gap-3">
            <Link
                to={back.to}
                className={`-my-1 w-fit py-1 text-xs text-fg-muted no-underline transition-colors hover:text-signal ${LINK_FOCUS}`}
            >
                ← {back.label}
            </Link>
            <h1 className={titleClassName}>{title}</h1>
            {children}
            <ReadoutStrip items={readout} />
            {actions && <div className="flex flex-wrap items-center gap-2 pt-1">{actions}</div>}
        </header>
    );
}

/** A titled part of the page; `count` follows the title in mono. */
export function RegisterSection({
    title,
    count,
    className = "",
    children,
}: {
    title: string;
    count?: number | undefined;
    className?: string;
    children: ReactNode;
}) {
    const id = useId();
    return (
        <section aria-labelledby={id} className={`flex min-w-0 flex-col gap-3 ${className}`}>
            <h2 id={id} className="flex items-baseline gap-2 text-base font-semibold tracking-tight text-fg">
                {title}
                {count !== undefined && <span className="font-mono text-xs font-normal text-fg-subtle">{count}</span>}
            </h2>
            {children}
        </section>
    );
}

/** A plain list of links, one per line. */
export function LinkList({ items }: { items: { key: string; to: string; label: ReactNode; meta?: ReactNode }[] }) {
    return (
        <ul className="m-0 flex list-none flex-col p-0">
            {items.map((item) => (
                <li
                    key={item.key}
                    className="flex min-h-8 items-baseline gap-3 border-b border-line/60 py-1.5 last:border-0"
                >
                    <Link to={item.to} className={`min-w-0 text-sm ${TEXT_LINK}`}>
                        {item.label}
                    </Link>
                    {item.meta !== undefined && (
                        <span className="ml-auto shrink-0 font-mono text-xs text-fg-muted">{item.meta}</span>
                    )}
                </li>
            ))}
        </ul>
    );
}

/** A page as a linked badge; a primary page (built on the subject's paper) in the `info` tone. */
export function PageBadge({ page }: { page: PageChip }) {
    return (
        <Link to={`/atlas/${page.slug}`} className={`inline-flex max-w-full no-underline ${LINK_FOCUS}`}>
            <Badge
                tone={page.isPrimary ? "info" : "neutral"}
                className={`max-w-full py-1 leading-snug transition-colors ${page.isPrimary ? "hover:ring-signal/60" : "text-fg hover:ring-fg-subtle"}`}
            >
                <span className="min-w-0 break-words">{page.title}</span>
            </Badge>
        </Link>
    );
}

function Chips({ entries }: { entries: PageChip[] }) {
    return (
        <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
            {entries.map((page) => (
                <li key={page.slug} className="min-w-0 max-w-full">
                    <PageBadge page={page} />
                </li>
            ))}
        </ul>
    );
}

/** Page chips under their domain: label beside the chips on wide screens, a `Disclosure` per
 *  domain on narrow ones (the first open). */
export function PageGroups({ groups, wide }: { groups: PageGroup[]; wide: boolean }) {
    if (wide) {
        return (
            <dl className="m-0 grid grid-cols-[11rem_minmax(0,1fr)] gap-x-4 gap-y-3">
                {groups.map((group) => (
                    <div key={group.domain} className="contents">
                        <dt className="flex items-baseline gap-2 pt-1 text-sm text-fg-muted">
                            {group.label}
                            <span className="font-mono text-xs text-fg-subtle">{group.entries.length}</span>
                        </dt>
                        <dd className="m-0">
                            <Chips entries={group.entries} />
                        </dd>
                    </div>
                ))}
            </dl>
        );
    }
    return (
        <div className="flex flex-col">
            {groups.map((group, i) => (
                <Disclosure
                    key={group.domain}
                    summary={<span className="text-sm text-fg">{group.label}</span>}
                    count={group.entries.length}
                    defaultOpen={i === 0}
                    className="border-b border-line/60 pb-2 last:border-0 [&>summary]:min-h-11"
                >
                    <Chips entries={group.entries} />
                </Disclosure>
            ))}
        </div>
    );
}
