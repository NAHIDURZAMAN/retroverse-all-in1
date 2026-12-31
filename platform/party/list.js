/* Party games: made to be played together in a room. One entry per game. */
window.PARTY_GAMES = [
  { id: 'draw-and-guess', title: 'Draw and Guess', icon: '🎨', min: 2, max: 10, cat: 'Word', url: 'platform/party/draw.html', desc: 'One draws, everyone else guesses.' },
  { id: 'colour-clash', title: 'Colour Clash', icon: '🃏', min: 2, max: 8, cat: 'Card', url: 'platform/party/cards.html', desc: 'Match colours and empty your hand first.' },
  { id: 'snake-arena', title: 'Snake Arena', icon: '🐍', min: 2, max: 8, cat: 'Arcade', desc: 'Grow long and trap your friends.' },
  { id: 'kart-dash', title: 'Kart Dash', icon: '🏎️', min: 2, max: 8, cat: 'Racing', desc: 'Three laps with boosts and pick-up items.' },
  { id: 'moto-hills', title: 'Moto Hills', icon: '🏍️', min: 2, max: 6, cat: 'Racing', desc: 'Race bikes over jumps and land them flat.' },
  { id: 'obstacle-rush', title: 'Obstacle Rush', icon: '🏃', min: 2, max: 8, cat: 'Arcade', desc: 'Dodge spinners and slime over three rounds.' },
  { id: 'head-ball', title: 'Noggin Kick', icon: '⚽', min: 2, max: 4, cat: 'Sports', desc: 'Head and kick the ball into their goal.' },
  { id: 'golf-battle', title: 'Putt Party', icon: '⛳', min: 2, max: 8, cat: 'Sports', desc: 'Everyone putts at once. Fewest strokes wins.' },
  { id: 'super-over', title: 'Super Over', icon: '🏏', min: 2, max: 6, cat: 'Sports', desc: 'Bowl to fool them, then time your shots.' },
  { id: 'night-visitor', title: 'Night Visitor', icon: '🏕️', min: 3, max: 10, cat: 'Social', desc: 'Find the secret cookie sneak and vote them out.' },
  { id: 'artillery-duel', title: 'Hill Poppers', icon: '💥', min: 2, max: 6, cat: 'Strategy', desc: 'Aim, allow for wind and pop your friends\' cannons.' },
  { id: 'lane-clash', title: 'Toy Box Clash', icon: '🤖', min: 2, max: 4, cat: 'Strategy', desc: 'March toys down three lanes and topple forts.' },
  { id: 'dance-beat', title: 'Dance Beat', icon: '🎵', min: 2, max: 8, cat: 'Arcade', desc: 'Tap the arrows in time and keep your combo.' },
  { id: 'dungeon-crew', title: 'Dungeon Crew', icon: '🗡️', min: 2, max: 4, cat: 'Adventure', desc: 'Team up to beat five waves and King Grumble.' },
  { id: 'word-bluff', title: 'Word Bluff', icon: '🔤', min: 2, max: 8, cat: 'Word', desc: 'Make real or fake words and spot your friends\' fakes.' },
  { id: 'blob-feast', title: 'Blob Feast', icon: '🫧', min: 2, max: 8, cat: 'Arcade', desc: 'Eat, grow and swallow smaller blobs.' },
  { id: 'arena-blasters', title: 'Foam Frenzy', icon: '🎯', min: 2, max: 6, cat: 'Action', desc: 'Foam-dart battle among crates and cushions.' },
  { id: 'tank-tussle', title: 'Tank Tussle', icon: '🛡️', min: 2, max: 6, cat: 'Action', desc: 'Bouncing shells in a fresh maze each round.' },
  { id: 'bomb-squad', title: 'Fizz Bombers', icon: '💣', min: 2, max: 6, cat: 'Action', desc: 'Drop fizz bombs, grab power-ups, win 3 rounds.' },
  { id: 'sky-brawlers', title: 'Sky Bouncers', icon: '🥊', min: 2, max: 4, cat: 'Action', desc: 'Jump, punch and knock friends off the islands.' },
];

/* Games from the main collection where friends play against each other in a room. */
window.ONLINE_GAMES = ['courtyard-ludo', 'royal-courtyard', 'tic-tac-toe', 'four-in-a-row', 'mancala', 'teahouse-checkers', 'clubhouse-pool',
  'village-football', 'pebble-flip', 'five-stones', 'ink-boxes', 'mill-masters', 'sunset-backgammon', 'carrom-club', 'lucky-pips', 'glow-trails',
  'frost-puck', 'tavern-darts', 'shuttle-court'];
