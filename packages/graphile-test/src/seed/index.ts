import { compose, fn, sqlfile } from './adapters';

export * from './types';

export const seed = {
  sqlfile,
  fn,
  compose
};
