/* Game sounds were too quiet on phones. Every sound a game makes now passes
   through one louder channel, with a limiter so that it does not crackle. */
(function () {
  'use strict';
  const Base = window.AudioContext || window.webkitAudioContext;
  if (!Base || Base.retroLoud) return;
  const LOUDER = 3;
  class Loud extends Base {
    constructor(...args) {
      super(...args);
      const gain = this.createGain(), limit = this.createDynamicsCompressor();
      gain.gain.value = LOUDER;
      limit.threshold.value = -10;
      limit.knee.value = 6;
      limit.ratio.value = 12;
      limit.attack.value = 0.003;
      limit.release.value = 0.15;
      gain.connect(limit).connect(super.destination);
      // Games connect to "destination", so that is now the louder channel.
      Object.defineProperty(this, 'destination', { value: gain });
    }
  }
  Loud.retroLoud = LOUDER;
  window.AudioContext = Loud;
  if (window.webkitAudioContext) window.webkitAudioContext = Loud;
})();
