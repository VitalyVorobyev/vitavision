import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { Menu, X } from "lucide-react";
import { ThemeToggle } from "@vitavision/ui";
import VitavisionLogo from "../shared/VitavisionLogo";
import { THEME_STORAGE_KEY } from "../../lib/theme.ts";
import { PRIVATE_PATH, useDraftsLink } from "../../lib/privateDrafts.ts";

const NAV_ITEMS = [
    { to: "/blog", label: "Blog", active: (pathname: string) => pathname.startsWith("/blog") },
    {
        to: "/atlas",
        label: "Atlas",
        active: (pathname: string) =>
            pathname.startsWith("/atlas") || pathname.startsWith("/algorithms") || pathname.startsWith("/concepts"),
    },
    {
        to: "/labs",
        label: "Labs",
        active: (pathname: string) => pathname.startsWith("/labs") || pathname.startsWith("/demos"),
    },
    {
        to: "/tools/target-generator",
        label: "Targets",
        active: (pathname: string) => pathname.startsWith("/tools/target-generator"),
    },
    { to: "/about", label: "About", active: (pathname: string) => pathname === "/about" },
] as const;

function NavDivider() {
    return <span className="h-4 w-px bg-line opacity-60" aria-hidden="true" />;
}

const navLinkClass = (active: boolean) => `transition-colors hover:text-fg ${active ? "text-fg" : "text-fg-muted"}`;

const mobileLinkClass = (active: boolean) =>
    `rounded-xl border px-4 py-3 text-sm font-medium transition-colors ${
        active ? "border-signal/30 bg-signal/10 text-fg" : "border-line/70 bg-ground text-fg hover:bg-line/60"
    }`;

function NavLinkItem({
    to,
    label,
    active,
    onClick,
}: {
    to: string;
    label: string;
    active: boolean;
    onClick?: () => void;
}) {
    return (
        <Link to={to} onClick={onClick} className={navLinkClass(active)}>
            {label}
        </Link>
    );
}

export default function Navbar() {
    const location = useLocation();
    const [mobileOpenPath, setMobileOpenPath] = useState<string | null>(null);
    const closeButtonRef = useRef<HTMLButtonElement>(null);
    const navItems = useMemo(
        () => NAV_ITEMS.map((item) => ({ ...item, active: item.active(location.pathname) })),
        [location.pathname],
    );
    const draftsLink = useDraftsLink();
    const onDrafts = location.pathname.startsWith(PRIVATE_PATH);
    const mobileOpen = mobileOpenPath === location.pathname;
    const openMobileNav = () => setMobileOpenPath(location.pathname);
    const closeMobileNav = () => setMobileOpenPath(null);

    useEffect(() => {
        if (!mobileOpen) {
            return;
        }

        const previousOverflow = document.body.style.overflow;
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                closeMobileNav();
            }
        };

        document.body.style.overflow = "hidden";
        closeButtonRef.current?.focus();
        window.addEventListener("keydown", handleKeyDown);

        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [mobileOpen]);

    return (
        <>
            <nav className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-line bg-ground/80 px-4 backdrop-blur-sm animate-in slide-in-from-top-4 duration-500 sm:px-6">
                <Link to="/" className="flex items-center" aria-label="Vitavision home">
                    <VitavisionLogo variant="mark" className="h-9 w-auto text-fg" />
                </Link>

                <div className="hidden items-center space-x-4 text-sm font-medium md:flex">
                    {navItems.map((item) => (
                        <NavLinkItem key={item.to} to={item.to} label={item.label} active={item.active} />
                    ))}
                    {/* A full page load, not a route change: Access can show its login only to a navigation. */}
                    {draftsLink && (
                        <a href={PRIVATE_PATH} className={`${navLinkClass(onDrafts)} pointer-coarse:py-2.5`}>
                            Drafts
                        </a>
                    )}
                    <NavDivider />
                    <ThemeToggle storageKey={THEME_STORAGE_KEY} />
                </div>

                <div className="flex items-center gap-1 md:hidden">
                    <ThemeToggle storageKey={THEME_STORAGE_KEY} />
                    <button
                        type="button"
                        onClick={openMobileNav}
                        className="rounded-control p-2 text-fg-muted transition-colors hover:bg-line/60 hover:text-fg"
                        aria-label="Open navigation"
                        aria-expanded={mobileOpen}
                        aria-controls="mobile-navigation"
                    >
                        <Menu size={18} />
                    </button>
                </div>
            </nav>

            {mobileOpen && (
                <div className="fixed inset-0 z-50 md:hidden">
                    <button
                        type="button"
                        className="absolute inset-0 bg-ground/65 backdrop-blur-sm"
                        aria-label="Close navigation"
                        onClick={closeMobileNav}
                    />
                    <div
                        id="mobile-navigation"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Mobile navigation"
                        className="absolute right-0 top-0 flex h-full w-[min(22rem,100vw)] flex-col border-l border-line bg-surface shadow-2xl animate-in slide-in-from-right-6 duration-200"
                    >
                        <div className="flex items-center justify-between border-b border-line px-4 py-4">
                            <div>
                                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-fg-muted/70">
                                    Navigation
                                </div>
                                <div className="mt-1 text-sm text-fg-muted">Vitavision sections</div>
                            </div>
                            <button
                                ref={closeButtonRef}
                                type="button"
                                onClick={closeMobileNav}
                                className="rounded-control p-2 text-fg-muted transition-colors hover:bg-line/60 hover:text-fg"
                                aria-label="Close navigation"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4">
                            {navItems.map((item) => (
                                <Link
                                    key={item.to}
                                    to={item.to}
                                    onClick={closeMobileNav}
                                    className={mobileLinkClass(item.active)}
                                >
                                    {item.label}
                                </Link>
                            ))}
                            {draftsLink && (
                                <a href={PRIVATE_PATH} className={mobileLinkClass(onDrafts)}>
                                    Drafts
                                </a>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
