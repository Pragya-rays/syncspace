// Kept apart from theme.ts (a client module) so the root layout, a server component, can use it.
export const THEME_KEY = "syncspace-theme";
export const DARK_QUERY = "(prefers-color-scheme: dark)";

/**
 * Runs in <head> before the page draws, so a dark page never flashes light. App pages only:
 * when you arrive from the landing page without a reload, useAppTheme does the same job.
 */
export const themeScript = `(function(){try{var p=location.pathname;if(p!=="/workspaces"&&p.indexOf("/w/")!==0)return;var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark")t=matchMedia("${DARK_QUERY}").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}})()`;
