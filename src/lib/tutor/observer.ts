/**
 * Observer: keeps a running summary between turns (current line, where the
 * student is stuck, mistakes so far, hints used). Feeds the gate and the
 * end-of-practice recap. Never grades.
 *
 * TODO(D): derive from the session event log; optional model summary between turns.
 */
export interface ObserverState {
  currentRow?: number;
  mistakes: { reasonCode: string; skillId?: string; row: number }[];
  hintsUsed: number;
}

export const emptyObserverState = (): ObserverState => ({ mistakes: [], hintsUsed: 0 });
