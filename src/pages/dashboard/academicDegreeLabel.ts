const degrees = [
  ['Bachelor of Technology', 'B.Tech'], ['Master of Technology', 'M.Tech'],
  ['Bachelor of Engineering', 'B.E'], ['Master of Engineering', 'M.E'],
  ['Bachelor of Science', 'B.Sc'], ['Master of Science', 'M.Sc'],
  ['Bachelor of Commerce', 'B.Com'], ['Master of Commerce', 'M.Com'],
  ['Bachelor of Arts', 'B.A'], ['Master of Arts', 'M.A'],
  ['Bachelor of Business Administration', 'BBA'], ['Master of Business Administration', 'MBA'],
  ['Bachelor of Computer Applications', 'BCA'], ['Master of Computer Applications', 'MCA'],
  ['Bachelor of Medicine and Bachelor of Surgery', 'MBBS'],
  ['Bachelor of Education', 'B.Ed'], ['Master of Education', 'M.Ed'],
  ['Doctor of Philosophy', 'Ph.D'],
] as const;
const normalized = (value: string) => value.toLowerCase().replace(/[^a-z]/g, '');

/** Degree labels never append department names or replace stored catalog data. */
export function shortDegreeName(code: string, displayName = ''): string {
  for (const value of [displayName, code]) {
    const name = normalized(value);
    const full = degrees.find(([full]) => name.startsWith(normalized(full)));
    if (full) return full[1];
    const first = normalized(value.trim().split(/[\s_(/-]/)[0]);
    const short = degrees.find(([, short]) => first === normalized(short));
    if (short) return short[1];
    if (name.includes('computerappilcations')) return name.startsWith('bachelor') ? 'BCA' : 'MCA';
  }
  return code;
}
