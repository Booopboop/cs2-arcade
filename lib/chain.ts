// Ignores trailing punctuation (e.g. "huNter-") so the chain rule always
// lands on an actual letter.
export function firstLetter(name: string): string | null {
  const match = name.match(/[a-zA-Z]/);
  return match ? match[0].toUpperCase() : null;
}

export function lastLetter(name: string): string | null {
  const match = name.match(/[a-zA-Z](?=[^a-zA-Z]*$)/);
  return match ? match[0].toUpperCase() : null;
}
