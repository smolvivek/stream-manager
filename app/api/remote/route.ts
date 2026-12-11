import { COMMANDS, sendCommand } from "@/lib/remote";
import { fail } from "@/lib/validate";

/** POST {"command":"open"|"tune"|"break"}. `open` in the reply says whether a tab will pick it up. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const command = COMMANDS.find((c) => c === body?.command);
  if (!command) return fail("Unknown command.");
  return Response.json(sendCommand(command));
}
