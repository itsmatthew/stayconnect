import { updateGroupHandler } from "../../../../server/http/groups";
import { deps } from "../../deps";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return updateGroupHandler(req, id, deps());
}
