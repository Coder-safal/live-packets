/*
 * Rolling stats: per-protocol counters + packets-per-second over last 1s.
 */

class Stats {
  constructor() {
    this.protocols = {};
    this.total = 0;
    this.recentTimestamps = [];
  }

  record(packet) {
    this.total++;
    const p = packet.protocol || 'OTHER';
    this.protocols[p] = (this.protocols[p] || 0) + 1;
    this.recentTimestamps.push(Date.now());
    this._evict();
  }

  _evict() {
    const cutoff = Date.now() - 1000;
    while (this.recentTimestamps.length && this.recentTimestamps[0] < cutoff) {
      this.recentTimestamps.shift();
    }
  }

  snapshot() {
    this._evict();
    return {
      total: this.total,
      protocols: { ...this.protocols },
      pps: this.recentTimestamps.length,
    };
  }

  reset() {
    this.protocols = {};
    this.total = 0;
    this.recentTimestamps = [];
  }
}

module.exports = Stats;
