/** Join Tailwind class lists, skipping empty ones: `joinClassNames(BASE_CLASSES, className)`. */
export function joinClassNames(...classLists: (string | undefined)[]): string {
  return classLists.filter((classList) => classList !== undefined && classList !== "").join(" ");
}
