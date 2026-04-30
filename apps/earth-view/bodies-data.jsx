// Bodies rendered on the sky dome. Colors echo the Solar System Explorer palette.
// `body` is the string used to look up Astronomy.Body[name] at runtime.
const BODIES = [
  { id: 'sun',     name: 'Sun',     body: 'Sun',     color: '#ffd86b', glow: '#ff8a1a', size: 14 },
  { id: 'moon',    name: 'Moon',    body: 'Moon',    color: '#e8e8ec', glow: '#9aa0a6', size: 12 },
  { id: 'mercury', name: 'Mercury', body: 'Mercury', color: '#a8a098', glow: '#6b635a', size: 5  },
  { id: 'venus',   name: 'Venus',   body: 'Venus',   color: '#e8c89a', glow: '#a07c4a', size: 7  },
  { id: 'mars',    name: 'Mars',    body: 'Mars',    color: '#c1644a', glow: '#7a3520', size: 6  },
  { id: 'jupiter', name: 'Jupiter', body: 'Jupiter', color: '#d4a373', glow: '#8b6240', size: 9  },
  { id: 'saturn',  name: 'Saturn',  body: 'Saturn',  color: '#e3cb96', glow: '#9a8456', size: 8  },
  { id: 'uranus',  name: 'Uranus',  body: 'Uranus',  color: '#9ec9d8', glow: '#5a8a99', size: 5  },
  { id: 'neptune', name: 'Neptune', body: 'Neptune', color: '#4a6dc4', glow: '#243670', size: 5  },
  { id: 'pluto',   name: 'Pluto',   body: 'Pluto',   color: '#c8a88a', glow: '#7a5a44', size: 4  },
];

window.BODIES = BODIES;
