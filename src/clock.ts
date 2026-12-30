export class Clock {
  private remainder = 0;
  private last = 0;
  speed = 1;
  running = false;
  start(now: number) {
    this.last = now;
    this.running = true;
  }
  pause() {
    this.running = false;
  }
  update(now: number, tick: () => void) {
    if (!this.running) return;
    this.remainder += Math.max(0, now - this.last) * this.speed;
    this.last = now;
    while (this.running && this.remainder >= 1000) {
      this.remainder -= 1000;
      tick();
    }
  }
}
export type Entry<T> = { time: number; action: T };
export class Recording<T> {
  events: Entry<T>[] = [];
  end = 0;
  record(time: number, action: T) {
    this.events.push({ time, action: structuredClone(action) });
  }
  restore(to: number, apply: (a: T) => void, tick: () => void) {
    let t = 0;
    for (const event of this.events) {
      if (event.time > to) break;
      while (t < event.time) {
        tick();
        t++;
      }
      apply(event.action);
    }
    while (t < to) {
      tick();
      t++;
    }
  }
}
