export function yearRange(start: string, end: string) {
    const first = start.split('.')[0];
    const last = end.split('.')[0];
    return first === last ? first : `${first} – ${last}`;
}
