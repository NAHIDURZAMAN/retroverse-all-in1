/* Sky Rescue: operations. Each is data: rings to fly, people to save, fires to
   put out, cargo to place, and sometimes a pad to finish on. */
'use strict';

(function () {
  const SR = (window.SR = window.SR || {});

  /* people: {x, z} on land or sea, {ship, side, along} on a deck, {roof:true, x, z} */
  SR.MISSIONS = [
    { name: 'Check Ride', time: 9.5, pay: 400, par: 150,
      brief: 'Chief Ines Aubry wants to see you handle Kestrel 7. Lift off, fly through the four rings, then set down on the base pad.',
      rings: [[-260, 45, 140], [-130, 95, 60], [-330, 70, -60], [-420, 45, 160]], land: 'base' },
    { name: 'Man Overboard', time: 11, pay: 700, par: 160,
      brief: 'A kayaker is adrift west of the harbour. Hover over them, press WINCH, then bring them to St. Orla Hospital.',
      people: [{ x: -640, z: 330, name: 'Pim the kayaker' }] },
    { name: 'Ledge on Varga', time: 15, pay: 1100, par: 240, wind: 2,
      brief: 'Two climbers are stuck high on Mount Varga. Winch both up. Any rescue pad will take them, the mountain hut is nearest.',
      people: [{ x: -1080, z: -830, name: 'Dana' }, { x: -1073, z: -836, name: 'Teo' }] },
    { name: 'Ember Burning', time: 14, pay: 1400, par: 300, wind: 3,
      brief: 'Wildfire on Ember Isle. Dip the bucket in the sea (hover low), fly over the flames and press DROP.',
      fires: [[1220, -640], [1160, -750], [1080, -610]] },
    { name: 'Light the Lantern', time: 17.6, pay: 1100, par: 220, wind: 4,
      brief: 'The Lantern Rock light needs its new generator. Hook the crate at base with WINCH and set it down in the green ring.',
      cargo: [{ from: [-225, 262], to: [902, 852], label: 'Generator' }] },
    { name: 'Trawler Mayday', time: 18.4, pay: 1800, par: 300, wind: 5, weather: 'rain',
      brief: 'The trawler Marigold is taking water and listing. Lift her three crew off the deck and fly them to safety.',
      ships: { trawler: { x: -700, z: 120, v: 0.8, list: 0.07 } },
      people: [{ ship: 'trawler', side: 0, along: 7, name: 'Skipper Roe' }, { ship: 'trawler', side: 1.5, along: 0, name: 'Juno' }, { ship: 'trawler', side: -1.5, along: 2.5, name: 'Bram' }] },
    { name: 'Campfire Lost', time: 22.5, pay: 2000, par: 330, wind: 3,
      brief: 'Three campers never came down. It is dark on Varga: look for their red flares and use the searchlight (LIGHT).',
      people: [{ x: -1240, z: -720, name: 'Noor' }, { x: -1236, z: -726, name: 'Sami' }, { x: -1246, z: -716, name: 'Kit' }] },
    { name: 'Gannet Evacuation', time: 16, pay: 2600, par: 330, wind: 8, weather: 'rain', storm: true,
      brief: 'A squall is hitting the Gannet platform. Four workers are waiting on deck. Watch the gusts.',
      people: [{ x: 238, z: 1456, roof: true, name: 'Okafor' }, { x: 244, z: 1445, roof: true, name: 'Lind' }, { x: 252, z: 1438, roof: true, name: 'Vera' }, { x: 240, z: 1464, roof: true, name: 'Marek' }] },
    { name: 'Tower Blaze', time: 20.2, pay: 3000, par: 380, wind: 4,
      brief: 'The Corvane tower roof is on fire with two people trapped at one corner. Beat the flames back with the bucket and lift them out.',
      fires: [[-55, -117], [-68, -131]],
      people: [{ x: -74, z: -112, roof: true, name: 'Aya' }, { x: -74, z: -116, roof: true, name: 'Rui' }] },
    { name: 'The Long Night', time: 1.5, pay: 4500, par: 540, wind: 10, weather: 'rain', storm: true,
      brief: 'The ferry Saltwind has lost power in a night gale. Take a pump to her deck, then lift four passengers from the sea.',
      ships: { ferry: { x: -520, z: 820, v: 0, list: 0.09 } },
      cargo: [{ from: [-225, 262], ship: 'ferry', along: 12, label: 'Bilge pump' }],
      people: [{ x: -480, z: 790, name: 'Ilse' }, { x: -470, z: 800, name: 'Oren' }, { x: -562, z: 850, name: 'Mei' }, { x: -556, z: 860, name: 'Pax' }] },
  ];

  SR.UPGRADES = [
    { id: 'engine', name: 'Turbine tune', note: 'faster, stronger climb', max: 3, price: 900 },
    { id: 'winch', name: 'Winch motor', note: 'longer cable, faster reel', max: 3, price: 700 },
    { id: 'cabin', name: 'Cabin stretchers', note: '+1 seat', max: 3, price: 600 },
    { id: 'bucket', name: 'Big bucket', note: 'more water, fills faster', max: 2, price: 800 },
    { id: 'hull', name: 'Reinforced airframe', note: 'less damage', max: 3, price: 750 },
    { id: 'fuel', name: 'Aux fuel tank', note: 'longer range', max: 2, price: 500 },
    { id: 'gyro', name: 'Stability gyro', note: 'steadier in wind', max: 2, price: 850 },
  ];
})();
