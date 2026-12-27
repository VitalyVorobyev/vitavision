import { renderToString } from "react-dom/server";
import { MemoryRouter, Routes, Route, Navigate } from "react-router";
import { TooltipProvider } from "@vitavision/ui";
import { ClerkProvider } from "@clerk/clerk-react";
import Home from "./pages/Home.tsx";
import About from "./pages/About.tsx";
import Blog from "./pages/Blog.tsx";
import BlogPost from "./pages/BlogPost.tsx";
import AlgorithmIndex from "./pages/AlgorithmIndex.tsx";
import AtlasPost from "./pages/AtlasPost.tsx";
import NarrativePage from "./pages/NarrativePage.tsx";
import AuthorPage from "./pages/AuthorPage.tsx";
import PaperPage from "./pages/PaperPage.tsx";
import LabsIndex from "./pages/LabsIndex.tsx";
import LabPage from "./pages/LabPage.tsx";
import DemoPage from "./pages/DemoPage.tsx";
import { CalibrateFallback, LabRunFallback, TargetGeneratorFallback } from "./components/seo/prerenderFallbacks.tsx";
import Navbar from "./components/layout/Navbar.tsx";
import Footer from "./components/layout/Footer.tsx";
import { type StaticContentContextValue } from "./lib/content/ssr-content.tsx";
import { StaticContentProvider } from "./lib/content/StaticContentProvider.tsx";
import { PapersProvider } from "./lib/atlas/papersIndex.tsx";
import type { PapersById } from "./generated/papers-index.ts";
import { AuthorsProvider } from "./lib/atlas/authorsIndex.tsx";
import { EMPTY_AUTHORS_INDEX } from "./lib/atlas/authorsContext.ts";
import type { AuthorsIndex } from "./generated/authors-index.ts";
import { ScholarlyProvider } from "./lib/atlas/scholarlyIndex.tsx";
import type { ScholarlyIndex } from "./generated/scholarly-index.ts";

// In SSR (postbuild), Vite doesn't substitute import.meta.env — read from process.env instead.
// ClerkProvider is required because Navbar renders <SignedOut>/<SignedIn>.
// In SSR there is no active session, so <SignedOut> renders and <SignedIn> is empty — correct for static HTML.
// The placeholder key must pass Clerk's format validation (third segment base64-decodes to
// a `.`-containing hostname ending in `$`). `clerk.example.com$` encoded → pk_test_Y2xlcmsuZXhhbXBsZS5jb20k.
const SSR_PUBLISHABLE_KEY = process.env.VITE_CLERK_PUBLISHABLE_KEY ?? "pk_test_Y2xlcmsuZXhhbXBsZS5jb20k";

/** React writes the metadata it hoists (SeoHead's tags) and its preloads ahead of the page's markup. */
const HOISTED_TAG = /^(?:<title>[^<]*<\/title>|<(?:meta|link)\b[^>]*>)/;
const HEAD_TAG = /^<(?:title>|meta |link rel="canonical")/;

/** Splits React's output into the tags that belong in the document's head and the markup of #root. */
function splitHead(output: string): { head: string[]; html: string } {
    const head: string[] = [];
    let preloads = "";
    let rest = output;
    for (let tag = HOISTED_TAG.exec(rest)?.[0]; tag !== undefined; tag = HOISTED_TAG.exec(rest)?.[0]) {
        if (HEAD_TAG.test(tag)) head.push(tag);
        else preloads += tag;
        rest = rest.slice(tag.length);
    }
    return { head, html: preloads + rest };
}

export function render(
    url: string,
    staticContent: StaticContentContextValue | null = null,
    papers: PapersById = {},
    authors: AuthorsIndex = EMPTY_AUTHORS_INDEX,
    scholarly: ScholarlyIndex | undefined = undefined,
): { head: string[]; html: string } {
    const output = renderToString(
        <ClerkProvider publishableKey={SSR_PUBLISHABLE_KEY}>
            <StaticContentProvider value={staticContent}>
                <PapersProvider initial={papers}>
                    <AuthorsProvider initial={authors}>
                        <ScholarlyProvider {...(scholarly !== undefined && { initial: scholarly })}>
                            {/* No theme provider: the theme is the `dark` class that the inline script in
                index.html paints from the stored choice ("system" when there is none) before
                the first paint, so the prerendered markup is the same for both themes.
                TooltipProvider: ui's ThemeToggle (in Navbar) throws without it. */}
                            <TooltipProvider>
                                <MemoryRouter initialEntries={[url]}>
                                    <div className="min-h-screen flex flex-col font-sans bg-ground text-fg">
                                        <Navbar />
                                        <main className="flex-1">
                                            <Routes>
                                                <Route path="/" element={<Home />} />
                                                <Route path="/about" element={<About />} />
                                                <Route path="/blog" element={<Blog />} />
                                                <Route path="/blog/:slug" element={<BlogPost />} />
                                                <Route path="/atlas" element={<AlgorithmIndex />} />
                                                {/* Static segment must be matched before the /atlas/:slug catch-all. */}
                                                <Route path="/atlas/narratives/:slug" element={<NarrativePage />} />
                                                <Route path="/atlas/:slug" element={<AtlasPost />} />
                                                <Route
                                                    path="/authors"
                                                    element={<Navigate to="/atlas?view=people" replace />}
                                                />
                                                <Route path="/authors/:id" element={<AuthorPage />} />
                                                <Route path="/papers/:id" element={<PaperPage />} />
                                                <Route path="/labs" element={<LabsIndex />} />
                                                <Route path="/labs/:slug" element={<LabPage />} />
                                                <Route path="/demos/:slug" element={<DemoPage />} />
                                                <Route path="/labs/:slug/run" element={<LabRunFallback />} />
                                                <Route
                                                    path="/tools/target-generator"
                                                    element={<TargetGeneratorFallback />}
                                                />
                                                <Route path="/tools/calibrate" element={<CalibrateFallback />} />
                                            </Routes>
                                        </main>
                                        <Footer />
                                    </div>
                                </MemoryRouter>
                            </TooltipProvider>
                        </ScholarlyProvider>
                    </AuthorsProvider>
                </PapersProvider>
            </StaticContentProvider>
        </ClerkProvider>,
    );
    return splitHead(output);
}
