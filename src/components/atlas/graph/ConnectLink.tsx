import { Link } from "react-router";
import { Route } from "lucide-react";
import { ButtonLink } from "@vitavision/ui";
import { connectHref, type ConnectKind } from "../../../lib/atlas/graphLinks.ts";

export interface ConnectLinkProps {
    kind: ConnectKind;
    /** The end already known: a slug, a paper id or an author id. */
    from?: string | undefined;
    size?: "sm" | "md";
}

/** To the connections view, with one end filled in. */
export function ConnectLink({ kind, from, size = "md" }: ConnectLinkProps) {
    return (
        <ButtonLink
            asChild
            size={size}
            variant={size === "sm" ? "ghost" : "secondary"}
            icon={<Route />}
            className="shrink-0 pointer-coarse:h-10"
        >
            <Link to={connectHref({ kind, ...(from === undefined ? {} : { from }) })}>Find a connection</Link>
        </ButtonLink>
    );
}
