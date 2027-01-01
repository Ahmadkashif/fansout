/** Why a record of a job can only be deleted by an owner. */
import type { Workspace } from "../server/workspace.ts";
import { askOwner, assertCanDelete, canDelete, type Finished } from "./finished.ts";

export const JOB = "This job has a signed room or a report that went out, or it was closed.";
export const ROOM = "This room was signed off, went out in a report, or was part of a closed job.";
export const PART = "This belongs to a room that was signed off, went out in a report, or was part of a closed job.";
type Ws = Pick<Workspace, "id" | "role">;
export const assertPart = (ws: Ws, row: Finished) => assertCanDelete(ws, row, PART);
/** What the page says in place of a delete button. Empty when this person may delete it. */
export const noDelete = (ws: Ws, row: Finished, why = PART) => (canDelete(ws, row) ? "" : `${why} ${askOwner(ws)}`);
