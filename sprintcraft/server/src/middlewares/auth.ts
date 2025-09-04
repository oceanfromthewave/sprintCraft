import { Request, Response, NextFunction } from "express";
import { verifyJwt } from "../utils/jwt";
import { createHttpError } from "../utils/httpError";

function getToken(req: Request): string | undefined {
  const fromCookie = (req as any).cookies?.token as string | undefined;
  const auth = req.header("authorization");
  const fromHeader = auth?.startsWith("Bearer ") ? auth.slice(7) : undefined;
  return fromCookie ?? fromHeader;
}

export function attachUser(req: Request, _res: Response, next: NextFunction) {
  const token = getToken(req);
  if (!token) return next();
  try {
    req.user = verifyJwt(token);
  } catch {}
  next();
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  if (!req.user) return next(createHttpError(401, "Unauthorized"));
  next();
}
