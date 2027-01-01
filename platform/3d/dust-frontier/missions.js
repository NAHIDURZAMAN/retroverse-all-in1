/* Dust Frontier: the story (eight missions) and the side jobs */
'use strict';

(function () {
  const DF = window.DF;

  const PEOPLE = {
    odalys: { name: 'Odalys Marsh', x: -232, z: 125.5 },
    tobias: { name: 'Tobias Reed', x: -90.5, z: 123 },
    boone: { name: 'Marshal Ines Boone', x: -35, z: 9 },
  };
  const at = (key) => () => DF.PLACES[key];
  const person = (key) => () => PEOPLE[key];
  const point = (x, z, r) => () => ({ x, z, r });
  const cleared = (tag) => (G) => G.alive(tag) === 0;
  const spawn = (G, tag, list, opts) => list.forEach(([x, z]) => G.spawnBandit(x, z, Object.assign({ tag }, opts)));

  const MISSIONS = [
    {
      name: 'A Dry Welcome', giver: 'odalys', reward: 40,
      text: 'Wren. Five years, and you come home to a river you could step over.\nLucan Pryce walled off the Ochre upstream and calls what is left his. Your father tried to prove him wrong.\nFirst things first: Ember remembers you. Saddle up and fetch my order from Pettibone\'s in town.',
      steps: [
        { text: 'Mount Ember, your horse (USE beside the horse; HORSE whistles).', at: (G) => G.horse, done: (G) => G.player.mounted },
        { text: "Ride east to Pettibone's General Store and collect the order.", at: at('store'), use: 'Collect the order' },
        { text: 'Take the supplies back to Odalys on the ranch porch.', at: person('odalys'), use: 'Hand over the supplies' },
      ],
    },
    {
      name: 'Strays', giver: 'odalys', reward: 60,
      text: 'The fence gave way last night and three head wandered east. Get behind them on Ember and they will move away from you. Push them through the corral gate.',
      start: (G) => [[-178, 150], [-170, 176], [-176, 132]].forEach(([x, z]) => G.spawnCow(x, z)),
      steps: [{ text: 'Drive the three strays into the corral (get behind them).', at: (G) => G.strayTarget(), done: (G) => G.penned() >= 3, info: (G) => `Penned ${G.penned()}/3` }],
    },
    {
      name: "Father's Iron", giver: 'tobias', reward: 30,
      text: 'I rode with your father twenty years. He left this revolver with me and said you would want it the day you came back angry.\nFive bottles on the fence. Show me the hand is still steady.',
      start: (G) => { G.giveWeapon('revolver', 36); G.spawnBottles(); },
      steps: [{ text: 'Shoot the five bottles on the camp fence (FIRE).', at: point(-82, 110, 3), done: (G) => G.bottlesLeft() === 0, info: (G) => { G.topUp('revolver', 12); return `Bottles left ${G.bottlesLeft()}`; } }],
    },
    {
      name: 'The Long Hunt', giver: 'tobias', reward: 120,
      text: 'Nobody fights on an empty belly, and Pettibone pays fair for pelts. Take my old repeating rifle north-west to Pinewood and bring back three deer pelts. Walk soft: they bolt if you run or ride close.',
      start: (G) => { G.giveWeapon('rifle', 30); G.stockHerd(); },
      steps: [
        { text: 'Ride north-west to the Pinewood hunting grounds.', at: () => Object.assign({ r: 45 }, DF.PLACES.hunting), done: (G) => G.near(DF.PLACES.hunting, 45) },
        { text: 'Hunt deer with the rifle and collect 3 pelts.', at: (G) => G.huntTarget(), done: (G) => G.pelts() >= 3, info: (G) => { G.topUp('rifle', 8); return `Pelts ${G.pelts()}/3`; } },
        { text: "Sell the three pelts at Pettibone's store.", at: at('store'), use: 'Sell the pelts', act: (G) => G.takePelts(3, 20) },
      ],
    },
    {
      name: 'Night Riders', giver: 'odalys', reward: 150,
      text: "Pryce's hired guns, the Ledger Riders, mean to burn me off this land tonight. Crane Mott leads them. Stand by the house and do not let them reach it.",
      start: (G) => { G.setTime(21.6); G.supply(); },
      steps: [
        { text: 'Take position by the ranch house.', at: point(-226, 130, 12), done: (G) => G.near({ x: -226, z: 130 }, 12) },
        { text: 'Hold off the first riders.', enter: (G) => spawn(G, 'raid1', [[-150, 120], [-146, 134], [-152, 150]], { alerted: true }), at: (G) => G.nearestFoe(), done: cleared('raid1'), info: (G) => `Riders left ${G.alive('raid1')}` },
        { text: 'More are coming. Hold the ranch!', enter: (G) => { G.supply(); spawn(G, 'raid2', [[-160, 100], [-148, 128], [-150, 160], [-170, 188]], { alerted: true }); }, at: (G) => G.nearestFoe(), done: cleared('raid2'), info: (G) => `Riders left ${G.alive('raid2')}` },
        { text: 'Speak with Odalys.', at: person('odalys'), use: 'Talk to Odalys' },
      ],
    },
    {
      name: 'Paper Trail', giver: 'boone', reward: 200,
      text: "Your father was the county surveyor. His field books show the Ochre belongs to the valley, not to Pryce. The Riders took them to their camp under Red Tooth mesa. I can't ride in without a warrant, and I can't get a warrant without the books.",
      start: (G) => { G.supply(); spawn(G, 'camp', [[238, -160], [254, -166], [244, -184], [263, -176], [230, -172]], { guard: true }); },
      steps: [
        { text: 'Ride to the Red Tooth camp, east across the bridge.', at: () => Object.assign({ r: 55 }, DF.PLACES.redtooth), done: (G) => G.near(DF.PLACES.redtooth, 55) },
        { text: 'Deal with the guards.', at: (G) => G.nearestFoe() || DF.PLACES.redtooth, done: cleared('camp'), info: (G) => `Guards left ${G.alive('camp')}` },
        { text: 'Open the strongbox and take the field books.', at: point(250, -173, 3), use: 'Open the strongbox' },
        { text: 'Bring the field books to Marshal Boone in town.', at: person('boone'), use: 'Hand over the books' },
      ],
    },
    {
      name: 'Break the Wall', giver: 'tobias', reward: 250,
      text: "Boone has sent for a judge, but the herds will be dead before the circuit comes round. Pryce's timber dam never had a lawful permit. Fetch two powder kegs from the gunsmith and let the river go home.",
      start: (G) => G.supply(),
      steps: [
        { text: 'Collect the powder kegs from the gunsmith in town.', at: at('gunsmith'), use: 'Load the powder kegs' },
        { text: "Ride north to Pryce's dam.", at: () => ({ x: 14, z: -250, r: 35 }), done: (G) => G.near({ x: 14, z: -260 }, 40) },
        { text: 'Clear the dam guards.', enter: (G) => { G.supply(); const x = DF.riverX(DF.DAM_Z); spawn(G, 'dam', [[x - 26, -288], [x - 30, -300], [x + 26, -290], [x + 32, -280]], { guard: true }); }, at: (G) => G.nearestFoe(), done: cleared('dam'), info: (G) => `Guards left ${G.alive('dam')}` },
        { text: 'Set the first charge at the west end of the dam.', at: () => ({ x: DF.riverX(DF.DAM_Z) - 18, z: DF.DAM_Z + 5, r: 4 }), use: 'Set the charge' },
        { text: 'Set the second charge at the east end.', at: () => ({ x: DF.riverX(DF.DAM_Z) + 18, z: DF.DAM_Z + 5, r: 4 }), use: 'Set the charge' },
        { text: 'The fuse is lit. Get clear!', time: 30, at: () => ({ x: 8, z: -230, r: 6 }), done: (G) => !G.near({ x: DF.riverX(DF.DAM_Z), z: DF.DAM_Z }, 48), leave: (G) => G.blowDam() },
      ],
    },
    {
      name: 'High Noon at Saltlick', giver: 'boone', reward: 500,
      text: "The river is back and Pryce knows who did it. Crane Mott is standing in the main street calling your name; he says he shot your father and will do the same for you. Wait for the word DRAW. Fire before it and you're a murderer in front of the whole town.",
      start: (G) => { G.setTime(12); G.supply(); G.spawnBandit(-30, 0, { tag: 'mott', hp: 20, passive: true, boss: true }); },
      steps: [
        { text: 'Face Crane Mott in the main street.', at: point(-52, 0, 5), use: 'Face Mott', act: (G) => G.placeForDuel(-52, 0) },
        { text: 'Wait for DRAW, then FIRE.', enter: (G) => G.startDuel(), at: (G) => G.nearestFoe(), done: cleared('mott') },
        { text: "Mott is down. His riders won't take it kindly!", enter: (G) => { G.supply(); spawn(G, 'last', [[-118, 3], [-116, -6], [18, 4], [24, -5]], { alerted: true }); }, at: (G) => G.nearestFoe(), done: cleared('last'), info: (G) => `Riders left ${G.alive('last')}` },
        { text: 'Confront Lucan Pryce at the Valley Bank.', at: () => ({ x: -14, z: -9, r: 3 }), use: 'Confront Pryce' },
      ],
    },
  ];

  const ENDING = "Pryce has his hand on the safe when Marshal Boone walks in behind you with the judge's warrant.\n\nBy autumn the Ochre runs bank to bank. Odalys brands forty new calves, Tobias complains about the damp, and the county offers you your father's old post.\n\nThe frontier is yours to ride. Side jobs wait on the board by the Marshal's office.";

  /* ---------------- the mission runner ---------------- */
  const M = {
    progress: 0,
    active: null, /* {step, clock} */
    list: MISSIONS,
    PEOPLE,
    ENDING,
    current() { return MISSIONS[M.progress] || null; },
    step() { return M.active ? MISSIONS[M.progress].steps[M.active.step] : null; },
    giver() { const m = M.current(); return m && !M.active ? PEOPLE[m.giver] : null; },
    offer(G) {
      const m = M.current();
      if (!m || M.active) return;
      G.menu({
        title: `${M.progress + 1}. ${m.name}`, text: `${PEOPLE[m.giver].name}:\n${m.text}`, close: false,
        items: [{ label: 'Accept', note: `$${m.reward}`, action: () => M.start(G) }, { label: 'Not yet' }],
      });
    },
    start(G) {
      const m = M.current();
      if (!m || M.active) return;
      M.active = { step: -1 };
      if (m.start) m.start(G);
      M.enter(G, 0);
    },
    enter(G, i) {
      const s = MISSIONS[M.progress].steps[i];
      M.active.step = i;
      M.active.clock = s.time || 0;
      if (s.enter) s.enter(G);
      G.message(s.text, 4);
    },
    advance(G) {
      const m = MISSIONS[M.progress], s = m.steps[M.active.step];
      if (s.act) s.act(G);
      if (s.leave) s.leave(G);
      if (M.active.step + 1 < m.steps.length) { M.enter(G, M.active.step + 1); return; }
      const last = M.progress === MISSIONS.length - 1;
      M.active = null;
      M.progress++;
      G.cleanup();
      G.reward(m.reward, `"${m.name}" complete`);
      if (last) G.menu({ title: 'The Ochre runs free', text: ENDING });
    },
    use(G) {
      const s = M.step();
      if (s && s.use) { G.sound('pickup'); M.advance(G); }
    },
    update(G, dt) {
      const s = M.step();
      if (!s) return;
      if (s.time) {
        M.active.clock -= dt;
        if (M.active.clock <= 0) { G.hurt(45, 'The blast caught you'); if (M.step() === s) M.advance(G); return; }
      }
      if (s.done && s.done(G)) M.advance(G);
    },
    fail(G, why) {
      if (!M.active) return;
      M.active = null;
      G.cleanup();
      G.message(`Mission failed: ${why}. Return to ${PEOPLE[MISSIONS[M.progress].giver].name} to try again.`, 5);
    },
  };

  /* ---------------- side jobs ---------------- */
  const HIDEOUTS = [[150, 190], [-330, 60], [190, -80], [-60, -240], [120, 120], [-150, -40]];
  const DROPS = [['ranch', -214, 128], ['your camp', -95, 122], ['the north trail post', -150, -108], ['the east road shrine', 150, -40], ['the dam road', 14, -160]];
  const Jobs = {
    active: null,
    count: 0,
    board: { x: -25, z: 9.6 },
    bounty(G) {
      const [x, z] = HIDEOUTS[Jobs.count % HIDEOUTS.length];
      Jobs.active = { kind: 'bounty', x, z, pay: 90 };
      G.supply();
      spawn(G, 'bounty', [[x, z], [x + 6, z + 4], [x - 5, z + 6]], { guard: true });
      G.message('Bounty posted: three Ledger Riders hiding out. Follow the marker.', 4);
    },
    delivery(G) {
      const [name, x, z] = DROPS[Jobs.count % DROPS.length];
      const dist = Math.hypot(x - G.player.x, z - G.player.z);
      Jobs.active = { kind: 'delivery', x, z, name, clock: 30 + dist / 5, pay: 35 + Math.round(dist / 5) };
      G.message(`Deliver the parcel to ${name} before time runs out.`, 4);
    },
    text() {
      const j = Jobs.active;
      if (!j) return null;
      return j.kind === 'bounty' ? 'Bounty: deal with the wanted riders.' : `Deliver the parcel to ${j.name}.`;
    },
    update(G, dt) {
      const j = Jobs.active;
      if (!j) return;
      if (j.kind === 'delivery') {
        j.clock -= dt;
        if (j.clock <= 0) { Jobs.active = null; G.message('Too slow — the delivery is cancelled.', 3); G.sound('fail'); return; }
        if (!G.near(j, 5)) return;
      } else if (G.alive('bounty') > 0) return;
      Jobs.active = null;
      Jobs.count++;
      G.reward(j.pay, j.kind === 'bounty' ? 'Bounty collected' : 'Parcel delivered');
    },
    cancel(G) {
      if (!Jobs.active) return;
      Jobs.active = null;
      G.clearTag('bounty');
    },
  };

  Object.assign(DF, { Missions: M, Jobs });
})();
