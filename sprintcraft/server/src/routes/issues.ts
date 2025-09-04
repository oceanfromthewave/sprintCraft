import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/asynchandler";
import { requireAuth } from "../middlewares/auth";
import { createHttpError } from "../utils/httpError";

export const issuesRouter = Router();
issuesRouter.use(requireAuth);

const idParam = z.object({ id: z.coerce.number().int().positive() });
const statusEnum = z.enum(["TODO", "IN_PROGRESS", "DONE"]);

const issuePatch = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional(),
  status: statusEnum.optional(),
  assigneeId: z.coerce.number().int().positive().nullable().optional(),
});

async function ensureIssueOwned(id: number, userId: number) {
  const found = await prisma.issue.findUnique({
    where: { id },
    select: { project: { select: { ownerId: true } } },
  });
  return !!found && found.project.ownerId === userId;
}

issuesRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);
    const owned = await ensureIssueOwned(id, req.user!.uid);
    if (!owned) throw createHttpError(404, "Not found");
    const issue = await prisma.issue.findUnique({
      where: { id },
      select: {
        id: true, title: true, description: true, status: true,
        assigneeId: true, reporterId: true, projectId: true,
        createdAt: true, updatedAt: true,
      },
    });
    res.json({ issue });
  })
);

issuesRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);
    const body = issuePatch.parse(req.body);
    const owned = await ensureIssueOwned(id, req.user!.uid);
    if (!owned) throw createHttpError(404, "Not found");
    const issue = await prisma.issue.update({
      where: { id },
      data: body,
      select: {
        id: true, title: true, description: true, status: true,
        assigneeId: true, reporterId: true, projectId: true,
        createdAt: true, updatedAt: true,
      },
    });
    res.json({ issue });
  })
);

issuesRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);
    const owned = await ensureIssueOwned(id, req.user!.uid);
    if (!owned) throw createHttpError(404, "Not found");
    await prisma.$transaction([
      prisma.comment.deleteMany({ where: { issueId: id } }),
      prisma.issue.delete({ where: { id } }),
    ]);
    res.status(204).end();
  })
);

/* Comments under issues */
const issueIdParam = z.object({ issueId: z.coerce.number().int().positive() });
const commentBody = z.object({ body: z.string().min(1) });

async function ensureIssueOwnedByIssueId(issueId: number, userId: number) {
  const found = await prisma.issue.findUnique({
    where: { id: issueId },
    select: { project: { select: { ownerId: true } } },
  });
  return !!found && found.project.ownerId === userId;
}

issuesRouter.get(
  "/:issueId/comments",
  asyncHandler(async (req, res) => {
    const { issueId } = issueIdParam.parse(req.params);
    const owned = await ensureIssueOwnedByIssueId(issueId, req.user!.uid);
    if (!owned) throw createHttpError(404, "Not found");
    const comments = await prisma.comment.findMany({
      where: { issueId },
      orderBy: { createdAt: "asc" },
      select: { id: true, body: true, authorId: true, issueId: true, createdAt: true },
    });
    res.json({ comments });
  })
);

issuesRouter.post(
  "/:issueId/comments",
  asyncHandler(async (req, res) => {
    const { issueId } = issueIdParam.parse(req.params);
    const body = commentBody.parse(req.body);
    const owned = await ensureIssueOwnedByIssueId(issueId, req.user!.uid);
    if (!owned) throw createHttpError(404, "Not found");
    const comment = await prisma.comment.create({
      data: { issueId, body: body.body, authorId: req.user!.uid },
      select: { id: true, body: true, authorId: true, issueId: true, createdAt: true },
    });
    res.status(201).json({ comment });
  })
);
