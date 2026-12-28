import { getFailureReason } from "trynot";

export function err(error: unknown, message?: string): Error {
  if (error instanceof Error && !message) {
    return error;
  }

  const reason = getFailureReason(error);

  let newMessage: string;
  if (message && reason) {
    newMessage = `${message} > ${reason}`;
  } else {
    newMessage = reason ?? message ?? "Unknown error";
  }

  const newError = new Error(newMessage);
  newError.cause = error;

  return newError;
}
