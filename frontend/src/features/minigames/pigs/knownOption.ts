/** `value` if it's one of `options`, else `fallback` (e.g. an option a newer server added). */
export function knownOption<Option extends string>(
  value: string | undefined,
  options: readonly Option[],
  fallback: Option,
): Option {
  const match = options.find((option) => option === value);
  return match ?? fallback;
}
