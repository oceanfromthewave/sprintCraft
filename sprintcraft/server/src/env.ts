import { z } from "zod";
const envSchema = z.object({
NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
PORT: z.string().default("4000"),
DATABASE_URL: z.string(),
JWT_SECRET: z.string().min(10),
CORS_ORIGIN: z.string().optional()
});

export const env = envSchema.parse(process.env);
export const isProd = env.NODE_ENV === "production";