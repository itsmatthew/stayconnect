import { sendPhotoHandler } from "../../../../../server/http/photos";
import { photoDeps } from "../../../photo-deps";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return sendPhotoHandler(req, id, photoDeps());
}
