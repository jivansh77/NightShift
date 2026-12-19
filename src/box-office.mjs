const allowed = {
  inventory: ['snapshot', 'commit'],
  recovery: ['attempt', 'intent'],
  discount: ['cached', 'current'],
};

export function validateRules(obj) {
  if (
    !obj ||
    Object.keys(obj).length !== 3 ||
    Object.entries(allowed).some(([key, values]) => !values.includes(obj[key]))
  ) {
    throw Error('Unsupported checkout rules');
  }
  return obj;
}

export function policies(source) {
  const line = source.split('\n', 1)[0].match(/^window\.checkoutRules = (.+);$/);
  if (!line) throw Error('Missing checkout rules');
  return validateRules(JSON.parse(line[1]));
}

export { office } from '../report/office.mjs';
