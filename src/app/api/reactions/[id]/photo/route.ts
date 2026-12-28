import { readReactionHandler } from "../../../../../server/http/reactions";
import { photoDeps } from "../../../photo-deps";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return readReactionHandler(req, id, photoDeps());
}
