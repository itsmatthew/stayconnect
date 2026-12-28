import { listMessagesHandler } from "../../../server/http/messages";
import { deps } from "../deps";

export const GET = (req: Request) => listMessagesHandler(req, deps());
