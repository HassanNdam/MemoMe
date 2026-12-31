/** Assemble des classes en sautant les valeurs vides : cx('a', ok && 'b'). */
export function cx(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ')
}
