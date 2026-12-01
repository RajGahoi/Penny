import { handle } from "@/server/lib/api-error";
import { NextResponse } from "next/server";
import { AGGREGATOR_REGISTRY } from "@/server/aggregators/registry";

/** The registry as the settings screen sees it: no secrets and no provider-specific branches. */
export const GET = handle("aggregators", async () =>
  NextResponse.json({ providers: AGGREGATOR_REGISTRY }),
);
