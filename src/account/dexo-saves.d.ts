export type Saved<T> = T & { t: number };
export interface Saves {
  get<T>(doc: string): Record<string, Saved<T>>;
  put(doc: string, key: string, value: object): void;
  /** This browser's own key for `name`, for totals that can't be merged. */
  mine(name: string): string;
  /** Every browser's entry for `name`, to add up. */
  everyDevice<T>(doc: string, name: string): Saved<T>[];
  onChange(fn: () => void): () => void;
  start(): Promise<void>;
}
export function createSaves(options: {
  app: string;
  docs: string[];
  rank?: Record<string, (entry: any) => number>;
}): Saves;
