type ClassValue = string | false | null | undefined;

/** Small class combiner for the project's local, copyable UI primitives. */
export function cn(...values: ClassValue[]) {
  return values.filter(Boolean).join(" ");
}
