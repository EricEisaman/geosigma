export type Transition<S extends string, E extends string> = {
  readonly from: S;
  readonly event: E;
  readonly to: S;
};

export type Listener<S extends string, E extends string> = (
  state: S,
  event: E,
) => void;

export class Fsm<S extends string, E extends string> {
  #state: S;
  readonly #next = new Map<string, S>();
  readonly #listeners = new Set<Listener<S, E>>();

  constructor(initial: S, transitions: readonly Transition<S, E>[]) {
    this.#state = initial;
    for (const t of transitions) {
      const key = Fsm.key(t.from, t.event);
      if (this.#next.has(key)) {
        throw new Error("Duplicate transition: " + key);
      }
      this.#next.set(key, t.to);
    }
  }

  get state(): S {
    return this.#state;
  }

  can(event: E): boolean {
    return this.#next.has(Fsm.key(this.#state, event));
  }

  send(event: E): boolean {
    const to = this.#next.get(Fsm.key(this.#state, event));
    if (to === undefined) return false;
    this.#state = to;
    for (const listener of this.#listeners) listener(to, event);
    return true;
  }

  subscribe(listener: Listener<S, E>): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  private static key(state: string, event: string): string {
    return state + ":" + event;
  }
}
