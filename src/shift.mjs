import { parseArgs } from 'node:util';
import { startShift } from './start.mjs';
const {
  values: { id, live, minutes, 'pause-before': pauseBefore, 'candidate-sha': candidateSha },
} = parseArgs({
  options: {
    id: { type: 'string' },
    live: { type: 'boolean', default: false },
    minutes: { type: 'string', default: '0' },
    'pause-before': { type: 'string' },
    'candidate-sha': { type: 'string' },
  },
});

await startShift({ id, live, minutes, pauseBefore, candidateSha });
