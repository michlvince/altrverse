/** Time source injectable into the engine; deterministic in tests. */
export interface Clock {
  now(): Date;
}