import jwt from "jsonwebtoken";
import { env } from "../env";

export type JwtUserPayload = { uid: number; email: string };

const EXPIRES_IN = "7d";

export function signJwt(payload: JwtUserPayload) {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: EXPIRES_IN });
}

export function verifyJwt(token: string): JwtUserPayload {
  return jwt.verify(token, env.JWT_SECRET) as JwtUserPayload;
}
