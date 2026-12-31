import type { ReactNode } from "react";

export const REPOSITORY = "https://github.com/MorinelloA/cosmic-fate-explorer";
/** The page links to the texts that belong to it, and not to later ones. */
const COMMIT = import.meta.env.VITE_COMMIT || "main";

/** A link to a file of the repository */
export const Doc = ({ page, children }: { readonly page: string; readonly children: ReactNode }) =>
  <a href={`${REPOSITORY}/blob/${COMMIT}/${page}`}>{children}</a>;
