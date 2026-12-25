export function toggleMark(markedNumbers: number[], number: number): number[] {
  const marks = new Set(markedNumbers);
  if (marks.has(number)) {
    marks.delete(number);
  } else {
    marks.add(number);
  }
  return [...marks].sort((left, right) => left - right);
}
