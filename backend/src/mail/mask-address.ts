const MASK = '***';

/**
 * Reduces a display-name form (`Name <addr>`) to the address inside the last
 * pair of angle brackets. Input without a bracket pair is returned unchanged.
 * @param {string} value - The trimmed address text.
 * @returns {string} The bare address candidate.
 */
function stripDisplayName(value: string): string {
  const open = value.lastIndexOf('<');
  const close = open === -1 ? -1 : value.indexOf('>', open);

  return close === -1 ? value : value.slice(open + 1, close).trim();
}

/**
 * Masks one address, keeping the first character of the local part and the
 * whole domain (`user@example.com` becomes `u***@example.com`). Anything
 * malformed becomes `***`. Never throws and never returns the raw value.
 * @param {string} address - The raw address, optionally in `Name <addr>` form.
 * @returns {string} The masked address, or `***` when it cannot be parsed.
 */
export function maskAddress(address: string): string {
  const candidate = stripDisplayName(String(address).trim());
  const at = candidate.lastIndexOf('@');
  const local = at === -1 ? '' : candidate.slice(0, at);
  const domain = at === -1 ? '' : candidate.slice(at + 1);

  if (!local || !domain) {
    return MASK;
  }

  return `${[...local][0]}${MASK}@${domain}`;
}

/**
 * Masks a comma-separated recipient list, preserving count and order. Each
 * part is trimmed and masked with {@link maskAddress}; the results are joined
 * with `, `.
 * @param {string} to - The raw comma-separated recipient list.
 * @returns {string} The masked list, one entry per comma-separated part.
 */
export function maskRecipients(to: string): string {
  return String(to)
    .split(',')
    .map((part) => maskAddress(part.trim()))
    .join(', ');
}
