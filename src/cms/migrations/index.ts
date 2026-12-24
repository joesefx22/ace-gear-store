import * as basePayloadTables from "./20261223_182343_base_payload_tables";
import * as migration0001 from "./0001_initial_schema";

export const migrations = [
  { up: basePayloadTables.up, down: basePayloadTables.down, name: "20261223_182343_base_payload_tables" },
  { up: migration0001.up, down: migration0001.down, name: "0001_initial_schema" },
];
