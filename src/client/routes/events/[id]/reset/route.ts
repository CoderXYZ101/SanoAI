import { ApiError, authed } from "@/client/http";
import { getEvent, LOCKED_EVENT_MESSAGE, resetEvent } from "@/lib/repo";

export const POST = authed<{ params: Promise<{ id: string }> }>(async (_req, { user, params }) => {
  const { id } = await params;
  const cur = await getEvent(user.id, id);
  if (!cur) throw new ApiError(404, "Event not found.");
  if (!cur.manual) throw new ApiError(403, LOCKED_EVENT_MESSAGE);
  (await resetEvent(user.id, id));
  return { event: (await getEvent(user.id, id))?.event };
});
