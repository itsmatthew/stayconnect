import { takeBackHandler } from "../../../../server/http/reactions";
import { photoDeps } from "../../photo-deps";

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return takeBackHandler(req, id, photoDeps());
}
