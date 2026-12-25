import { removeClassicHandler } from "../../../../server/http/reactions";
import { photoDeps } from "../../photo-deps";

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return removeClassicHandler(req, id, photoDeps());
}
