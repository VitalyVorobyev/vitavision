import { useEffect, useState } from "react";
import { Button } from "@vitavision/ui";
import { Check, Copy } from "lucide-react";
import type { SameAuthorPaper } from "../../lib/atlas/paperView.ts";
import { LinkList, RegisterSection } from "../scholarly/Register.tsx";

export interface RailAuthor {
    id: string;
    name: string;
    papers: number;
    pages: number;
}

function CopyButton({ text }: { text: string }) {
    const [copied, setCopied] = useState(false);
    useEffect(() => {
        if (!copied) return;
        const timer = setTimeout(() => setCopied(false), 1500);
        return () => clearTimeout(timer);
    }, [copied]);
    return (
        <Button
            size="sm"
            className="self-start"
            icon={copied ? <Check /> : <Copy />}
            onClick={() =>
                void navigator.clipboard
                    ?.writeText(text)
                    .then(() => setCopied(true))
                    .catch(() => {})
            }
        >
            {copied ? "Copied" : "Copy"}
        </Button>
    );
}

interface PaperRailProps {
    authors: RailAuthor[];
    alsoBy: SameAuthorPaper[];
    cite: string;
}

/** Authors with their registry footprint, their other registry papers, and a citation. */
export default function PaperRail({ authors, alsoBy, cite }: PaperRailProps) {
    return (
        <aside className="flex min-w-0 flex-col gap-10" aria-label="Authors and citation">
            {authors.length > 0 && (
                <RegisterSection title="Authors">
                    <LinkList
                        items={authors.map((a) => ({
                            key: a.id,
                            to: `/authors/${a.id}`,
                            label: a.name,
                            meta: [
                                `${a.papers} ${a.papers === 1 ? "paper" : "papers"}`,
                                a.pages > 0 && `${a.pages} ${a.pages === 1 ? "page" : "pages"}`,
                            ]
                                .filter(Boolean)
                                .join(" · "),
                        }))}
                    />
                </RegisterSection>
            )}
            {alsoBy.length > 0 && (
                <RegisterSection title="Also by" count={alsoBy.length}>
                    <LinkList
                        items={alsoBy.map((p) => ({ key: p.id, to: `/papers/${p.id}`, label: p.title, meta: p.year }))}
                    />
                </RegisterSection>
            )}
            <RegisterSection title="Cite">
                <p className="m-0 font-mono text-xs leading-relaxed break-words text-fg">{cite}</p>
                <CopyButton text={cite} />
            </RegisterSection>
        </aside>
    );
}
