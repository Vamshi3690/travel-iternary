import { serve } from "inngest/next";
import { inngest } from "@/server/events/client";
import { inngestFunctions } from "@/server/events/functions";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: inngestFunctions,
});
