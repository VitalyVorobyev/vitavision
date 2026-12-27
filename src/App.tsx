import { lazy, Suspense } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, matchPath, useLocation, useParams } from "react-router";
import Home from "./pages/Home";
import NotFound from "./pages/NotFound";
import Navbar from "./components/layout/Navbar";
import Footer from "./components/layout/Footer";
import LoadingIndicator from "./components/shared/LoadingIndicator";
import RouteErrorBoundary from "./components/layout/RouteErrorBoundary";
import ScrollToTop from "./components/layout/ScrollToTop";
import "./index.css";

import { MotionConfig, useReducedMotion } from "motion/react";
import { Toaster, TooltipProvider } from "@vitavision/ui";
import { HelmetProvider } from "react-helmet-async";
import { ClerkProvider, SignIn, AuthenticateWithRedirectCallback } from "@clerk/clerk-react";
import { PapersProvider } from "./lib/atlas/papersIndex.tsx";
import { AuthorsProvider } from "./lib/atlas/authorsIndex.tsx";
import { ScholarlyProvider } from "./lib/atlas/scholarlyIndex.tsx";
import { type StaticContentContextValue } from "./lib/content/ssr-content.tsx";
import { isRunLab } from "./lib/labRunLink.ts";
import { StaticContentProvider } from "./lib/content/StaticContentProvider.tsx";

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined;
if (!PUBLISHABLE_KEY) {
    throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY environment variable. Add it to .env.local.");
}

const Blog = lazy(() => import("./pages/Blog"));
const BlogPost = lazy(() => import("./pages/BlogPost"));
const AlgorithmIndex = lazy(() => import("./pages/AlgorithmIndex"));
const AtlasPost = lazy(() => import("./pages/AtlasPost"));
const NarrativePage = lazy(() => import("./pages/NarrativePage"));
const AuthorPage = lazy(() => import("./pages/AuthorPage"));
const PaperPage = lazy(() => import("./pages/PaperPage"));
const LabsIndex = lazy(() => import("./pages/LabsIndex"));
const LabPage = lazy(() => import("./pages/LabPage"));
const DemoPage = lazy(() => import("./pages/DemoPage"));
const LabRun = lazy(() => import("./pages/LabRun"));
const EditorRedirect = lazy(() => import("./pages/EditorRedirect"));
const TargetGenerator = lazy(() => import("./pages/TargetGenerator"));
const Calibrate = lazy(() => import("./pages/Calibrate"));
const About = lazy(() => import("./pages/About"));
const AdminLayout = lazy(() => import("./pages/admin/AdminLayout"));
const AdminDrafts = lazy(() => import("./pages/admin/Drafts"));
const AdminUsers = lazy(() => import("./pages/admin/Users"));
const AdminAnalytics = lazy(() => import("./pages/admin/Analytics"));

function LegacyAtlasRedirect() {
    const { slug } = useParams<{ slug: string }>();
    return <Navigate to={slug ? `/atlas/${slug}` : "/atlas"} replace />;
}

function AppLayout() {
    const { pathname } = useLocation();
    const isTool = isRunLab(matchPath("/labs/:slug/run", pathname)?.params.slug) || pathname.startsWith("/tools/");

    return (
        <div className="min-h-screen flex flex-col font-sans bg-ground text-fg">
            <ScrollToTop />
            <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-control focus:bg-signal focus:px-4 focus:py-2 focus:text-signal-fg focus:text-sm focus:font-medium focus:shadow-lg"
            >
                Skip to content
            </a>
            <Navbar />
            <main id="main-content" className="flex flex-1 flex-col">
                <RouteErrorBoundary>
                    <Suspense fallback={<LoadingIndicator className="flex-1 py-32" />}>
                        <Routes>
                            <Route path="/" element={<Home />} />
                            <Route path="/blog" element={<Blog />} />
                            <Route path="/blog/:slug" element={<BlogPost />} />
                            <Route path="/atlas" element={<AlgorithmIndex />} />
                            {/* Static segment must be matched before the /atlas/:slug catch-all. */}
                            <Route path="/atlas/narratives/:slug" element={<NarrativePage />} />
                            <Route path="/atlas/:slug" element={<AtlasPost />} />
                            {/* The People view replaces the old unlisted author register. */}
                            <Route path="/authors" element={<Navigate to="/atlas?view=people" replace />} />
                            <Route path="/authors/:id" element={<AuthorPage />} />
                            {/* Unlisted paper register — reached from source strips/bylines, not the navbar. */}
                            <Route path="/papers/:id" element={<PaperPage />} />
                            {/* Legacy redirects — preserve inbound links and old SEO URLs. */}
                            <Route path="/algorithms" element={<Navigate to="/atlas" replace />} />
                            <Route path="/algorithms/models" element={<Navigate to="/atlas?kind=model" replace />} />
                            <Route path="/algorithms/models/:slug" element={<LegacyAtlasRedirect />} />
                            <Route path="/algorithms/:slug" element={<LegacyAtlasRedirect />} />
                            <Route path="/concepts/:slug" element={<LegacyAtlasRedirect />} />
                            {/* The Demos index became the Labs hub; individual demo pages keep their URLs. */}
                            <Route path="/demos" element={<Navigate to="/labs" replace />} />
                            <Route path="/labs" element={<LabsIndex />} />
                            <Route path="/labs/:slug" element={<LabPage />} />
                            <Route path="/labs/:slug/run" element={<LabRun />} />
                            <Route path="/demos/:slug" element={<DemoPage />} />
                            {/* The editor became the labs' run pages; its links keep their algorithm, sample and config. */}
                            <Route path="/editor" element={<EditorRedirect />} />
                            <Route path="/tools/target-generator" element={<TargetGenerator />} />
                            <Route path="/tools/calibrate" element={<Calibrate />} />
                            <Route path="/about" element={<About />} />
                            <Route
                                path="/sign-in/*"
                                element={
                                    <div className="flex flex-1 items-center justify-center py-20">
                                        <SignIn routing="path" path="/sign-in" />
                                    </div>
                                }
                            />
                            <Route path="/sso-callback" element={<AuthenticateWithRedirectCallback />} />
                            <Route path="/admin" element={<AdminLayout />}>
                                <Route index element={<Navigate to="/admin/drafts" replace />} />
                                <Route path="drafts" element={<AdminDrafts />} />
                                <Route path="users" element={<AdminUsers />} />
                                <Route path="analytics" element={<AdminAnalytics />} />
                            </Route>
                            <Route path="*" element={<NotFound />} />
                        </Routes>
                    </Suspense>
                </RouteErrorBoundary>
            </main>
            {!isTool && <Footer />}
        </div>
    );
}

function App({ ssrSnapshot = {} }: { ssrSnapshot?: StaticContentContextValue }) {
    // `reducedMotion="user"` would stop only transforms: the logo's path draw and the delayed fades
    // would still play, and hold Home back for more than a second.
    const skipAnimations = useReducedMotion() ?? false;

    return (
        <ClerkProvider publishableKey={PUBLISHABLE_KEY!}>
            <HelmetProvider>
                <StaticContentProvider value={ssrSnapshot}>
                    {/* ui's ThemeToggle, Tooltip and InfoHint throw without it. */}
                    <TooltipProvider>
                        <PapersProvider>
                            <AuthorsProvider>
                                <ScholarlyProvider>
                                    <Router>
                                        <MotionConfig skipAnimations={skipAnimations}>
                                            <AppLayout />
                                        </MotionConfig>
                                    </Router>
                                </ScholarlyProvider>
                            </AuthorsProvider>
                        </PapersProvider>
                        <Toaster />
                    </TooltipProvider>
                </StaticContentProvider>
            </HelmetProvider>
        </ClerkProvider>
    );
}

export default App;
