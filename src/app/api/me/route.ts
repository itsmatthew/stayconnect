import { updateMeHandler } from "../../../server/http/me";
import { deps } from "../deps";

export const PATCH = (req: Request) => updateMeHandler(req, deps());
