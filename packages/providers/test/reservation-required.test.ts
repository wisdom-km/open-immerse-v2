import type { Reservation } from "@oi/contracts";
import { expectTypeOf, it } from "vitest";

import type { ChatTransport } from "../src/index.js";

it("requires a Reservation argument when ChatTransport.send is typed", () => {
  expectTypeOf<
    Parameters<ChatTransport["send"]>[1]
  >().toEqualTypeOf<Reservation>();
});
