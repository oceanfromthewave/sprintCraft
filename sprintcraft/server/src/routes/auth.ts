import { Router } from "express";
import { z } from "zod";
import bcrypt from "bcrypt";
import { prisma } from "../lib/prisma";
import { signJwt } from "../utils/jwt";
import { createHttpError } from "../utils/httpError";
import { asyncHandler } from "../utils/asyncHandler";
import { isProd } from "../env";

export const authRouter = Router();

const registerSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1),
  password: z.string().min(8),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

const cookieOptions = {
  httpOnly: true as const,
  secure: isProd,
  sameSite: (isProd ? "none" : "lax") as const,
  path: "/",
  maxAge: 7 * 24 * 3600 * 1000,
};

authRouter.post(
  "/register",
  asyncHandler(async (req, res) => {
    const { email, name, password } = registerSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(password, 10);
    try {
      const user = await prisma.user.create({
        data: { email, name, passwordHash },
        select: { id: true, email: true, name: true, createdAt: true },
      });
      const token = signJwt({ uid: user.id, email: user.email });
      res.cookie("token", token, cookieOptions);
      res.status(201).json({ user });
    } catch (err: any) {
      if (err?.code === "P2002") {
        throw createHttpError(409, "Email already in use");
      }
      throw err;
    }
  })
);

authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);
    const found = await prisma.user.findUnique({ where: { email } });
    if (!found) throw createHttpError(401, "Invalid credentials");
    const ok = await bcrypt.compare(password, found.passwordHash);
    if (!ok) throw createHttpError(401, "Invalid credentials");
    const token = signJwt({ uid: found.id, email: found.email });
    res.cookie("token", token, cookieOptions);
    const user = { id: found.id, email: found.email, name: found.name, createdAt: found.createdAt };
    res.json({ user });
  })
);

authRouter.post(
  "/logout",
  asyncHandler(async (_req, res) => {
    res.clearCookie("token", { ...cookieOptions, maxAge: undefined });
    res.json({ ok: true });
  })
);

authRouter.get(
  "/me",
  asyncHandler(async (req, res) => {
    if (!req.user) return res.status(200).json({ user: null });
    const user = await prisma.user.findUnique({
      where: { id: req.user.uid },
      select: { id: true, email: true, name: true, createdAt: true },
    });
    res.json({ user });
  })
);
