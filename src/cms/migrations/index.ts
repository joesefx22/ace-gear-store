import * as migration0001 from "./0001_initial_schema";

/**
 * After running `pnpm payload migrate:create base_payload_tables`,
 * import the generated base migration here BEFORE migration0001.
 */
export const migrations = [
  { name: "0001_initial_schema", up: migration0001.up, down: migration0001.down },
];
