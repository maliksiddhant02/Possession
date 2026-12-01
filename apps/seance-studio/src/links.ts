// Where the two apps live. In dev they're two Vite servers; deployed, set the env vars.
export const FAMILIAR_URL: string = import.meta.env.VITE_FAMILIAR_URL ?? (import.meta.env.DEV ? "http://localhost:5174/" : "/familiar/");
export const REPO_URL = "https://github.com/maliksiddhant02/possession";
