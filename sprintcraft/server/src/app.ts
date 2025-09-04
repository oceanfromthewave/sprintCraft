import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { env } from "./env";
import { attachUser } from "./middlewares/auth";
import { authRouter } from "./routes/auth";
import { projectsRouter } from "./routes/projects";
import { issuesRouter } from "./routes/issues";

export const app = express();

app.use(express.json());
app.use(cookieParser());
app.use(cors({ origin: env.CORS_ORIGIN ?? true, credentials: true }));
app.use(attachUser);

app.get("/health", (_req,res) => {
    res.json({ status: "ok" })
});

app.use("/auth", authRouter);
app.use("/projects", projectsRouter);
app.use("/issues", issuesRouter);

app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    console.error(err);
    res.status(err?.status ?? 500).json({ error: err?.message ?? "Internal Server Error" });
});
