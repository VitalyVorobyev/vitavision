import { useSearchParams } from "react-router";
import useAlgorithmsFilters from "../hooks/useAlgorithmsFilters.ts";
import AtlasCatalogView from "../components/algorithms/AtlasCatalogView.tsx";
import AtlasGraphView from "../components/algorithms/AtlasGraphView.tsx";
import AtlasNarrativesView from "../components/algorithms/AtlasNarrativesView.tsx";
import AtlasPeopleView from "../components/people/AtlasPeopleView.tsx";
import AtlasPapersView from "../components/papersIndex/AtlasPapersView.tsx";
import useMediaQuery from "../hooks/useMediaQuery.ts";

export default function AlgorithmIndex() {
    const { filters, setKind, setQuery, setView, setProblem, patch, toggleTag, setTags, reset } =
        useAlgorithmsFilters();
    const [searchParams] = useSearchParams();
    const focusParam = searchParams.get("focus") ?? undefined;

    // Per handoff: `lg` and up (≥1024px) = sidebar layout; below = sheet layout.
    const isDesktop = useMediaQuery("(min-width: 1024px)", true);

    if (filters.view === "narratives") {
        return <AtlasNarrativesView isDesktop={isDesktop} view={filters.view} setView={setView} />;
    }

    if (filters.view === "graph") {
        return <AtlasGraphView isDesktop={isDesktop} view={filters.view} setView={setView} focusParam={focusParam} />;
    }

    if (filters.view === "people") {
        return <AtlasPeopleView isDesktop={isDesktop} filters={filters} setView={setView} patch={patch} />;
    }

    if (filters.view === "papers") {
        return <AtlasPapersView isDesktop={isDesktop} filters={filters} setView={setView} patch={patch} />;
    }

    return (
        <AtlasCatalogView
            isDesktop={isDesktop}
            filters={filters}
            setKind={setKind}
            setQuery={setQuery}
            setView={setView}
            setProblem={setProblem}
            toggleTag={toggleTag}
            setTags={setTags}
            reset={reset}
        />
    );
}
