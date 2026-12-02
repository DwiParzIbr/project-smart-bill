export const ALLOWED_GEMINI_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-1.5-flash",
] as const;

export function resolveAllowedGeminiModels(preferredHeader: string | null): string[] {
  const defaults: string[] = [...ALLOWED_GEMINI_MODELS];
  if (!preferredHeader || preferredHeader === "auto") {
    return defaults;
  }
  const normalized = preferredHeader.trim();
  if ((ALLOWED_GEMINI_MODELS as readonly string[]).includes(normalized)) {
    return [normalized, ...defaults.filter((m) => m !== normalized)];
  }
  return defaults;
}
