/*
 * Fixed-capacity ring buffer.
 * Holds the most recent N items; oldest are silently overwritten.
 * Used for the live packet feed — no DB by design.
 */

class RingBuffer {
  constructor(capacity) {
    this.capacity = capacity;
    this.buf = new Array(capacity);
    this.head = 0;
    this.size = 0;
  }

  push(item) {
    this.buf[this.head] = item;
    this.head = (this.head + 1) % this.capacity;
    if (this.size < this.capacity) this.size++;
  }

  toArray() {
    if (this.size < this.capacity) {
      return this.buf.slice(0, this.size);
    }
    return this.buf.slice(this.head).concat(this.buf.slice(0, this.head));
  }

  clear() {
    this.head = 0;
    this.size = 0;
    this.buf.fill(undefined);
  }
}

module.exports = RingBuffer;
