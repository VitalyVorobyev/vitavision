import { Navigate, useLocation } from "react-router";

import { editorRedirect } from "../lib/editorRedirect.ts";

/** The former `/editor` address: its links continue on the run page of a lab. */
export default function EditorRedirect() {
    const { search, hash } = useLocation();
    return <Navigate to={editorRedirect(search, hash)} replace />;
}
