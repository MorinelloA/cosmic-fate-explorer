import type { ReactNode } from "react";

export const REPOSITORY = "https://github.com/MorinelloA/cosmic-fate-explorer";
/** The page links to the texts that belong to it, and not to later ones. */
export const COMMIT = import.meta.env.VITE_COMMIT || "main";

/** Where a file of the repository is, as it was in some commit */
export const addressOf = (page: string, commit: string = COMMIT): string => `${REPOSITORY}/blob/${commit}/${page}`;

/** A link to a file of the repository */
export const Doc = ({ page, children }: { readonly page: string; readonly children: ReactNode }) =>
  <a href={addressOf(page)}>{children}</a>;
