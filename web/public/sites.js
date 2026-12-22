// Each public installation opts in separately at /ghost-user.txt.
export const sites = [
  {
    id: 'todo',
    name: 'TodoMVC · Knockout',
    url: 'https://todomvc-nightshift.vercel.app/',
    kind: 'list',
    tip: 'The open-source TodoMVC app. Type a task and press Enter. Try saving another from a tab you opened earlier.',
  },
  {
    id: 'luna',
    name: 'Luna Cinema',
    url: 'https://luna-cinema-nightshift.vercel.app/',
    kind: 'duplicate',
    tip: 'Double-click Book and count the tickets. All purchases are simulated.',
  },
  {
    id: 'fern',
    name: 'Fern Park',
    url: 'https://fern-park-nightshift.vercel.app/',
    kind: 'explore',
    tip: 'Follow Help or try the home page on a narrow phone screen.',
  },
  {
    id: 'notes',
    name: 'Field Notes',
    url: 'https://field-notes-nightshift.vercel.app/',
    kind: 'list',
    tip: 'Open two tabs before saving. Add a note in each, then reload and count them.',
  },
];
