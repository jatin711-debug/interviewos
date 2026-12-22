// Separate from lib/theme.ts, which is client-only, because the root layout renders this on the server.
export const THEME_KEY = "interviewos:ui:theme";

export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});if(t==="light"||(t==="system"&&matchMedia("(prefers-color-scheme: light)").matches))document.documentElement.setAttribute("data-theme","light")}catch(e){}})()`;
