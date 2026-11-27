/* A dedicated module worker. Its results keep BigInt values via structured clone. */
import { G, parseInteger, egcd, factor } from './gaussian.js';

function readCoordinates(value) {
  if (!value || typeof value.re !== 'string' || typeof value.im !== 'string') {
    throw new TypeError('Enter both integer coordinates for each required number.');
  }
  return G(parseInteger(value.re), parseInteger(value.im));
}

self.onmessage = ({ data }) => {
  const { id, operation, alpha, beta } = data || {};
  try {
    const first = readCoordinates(alpha);
    let result;
    if (operation === 'gcd') result = egcd(first, readCoordinates(beta));
    else if (operation === 'factor') result = factor(first);
    else throw new TypeError('Choose GCD or factorization.');
    self.postMessage({ id, ok: true, result });
  } catch (error) {
    self.postMessage({ id, ok: false, message: error instanceof Error ? error.message : String(error) });
  }
};
