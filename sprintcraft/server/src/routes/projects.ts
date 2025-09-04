import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../utils/asynchandler";
import { requireAuth } from "../middlewares/auth";
import { createHttpError } from "../utils/httpError";

export const projectsRouter = Router();
projectsRouter.use(requireAuth);

const projectBody = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
});
const idParam = z.object({ id: z.coerce.number().int().positive() });
const pidParam = z.object({ projectId: z.coerce.number().int().positive() });

const listQuery = z.object({
  q: z.string().trim().optional(),
  sort: z.enum(["createdAt", "name"]).default("createdAt"),
  dir: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(50).default(10),
  includeCounts: z.coerce.boolean().optional().default(true),
});

projectsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const { q, sort, dir, page, pageSize, includeCounts } = listQuery.parse(req.query);

const where = {
      ownerId: req.user!.uid,
      ...(q
        ? {
            OR: [
              { name: { contains: q } },
              { description: { contains: q } },
            ],
          }
        : {}),
    } as const;


    const [rows, total] = await prisma.$transaction([
      prisma.project.findMany({
        where,
        orderBy: { [sort]: dir },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          name: true,
          description: true,
          createdAt: true,
          updatedAt: true,
          ...(includeCounts ? { _count: { select: { issues: true } } } : {}),
        },
      }),
      prisma.project.count({ where }),
    ]);

    const projects = rows.map((p: any) =>
      includeCounts
        ? {
            id: p.id,
            name: p.name,
            description: p.description,
            createdAt: p.createdAt,
            updatedAt: p.updatedAt,
            issueCount: p._count.issues,
          }
        : p
    );

    res.json({ projects, total, page, pageSize });
  })
);

projectsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = projectBody.parse(req.body);
    const project = await prisma.project.create({
      data: { ...body, ownerId: req.user!.uid },
      select: { id: true, name: true, description: true, createdAt: true, updatedAt: true },
    });
    res.status(201).json({ project });
  })
);

projectsRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);
    const proj = await prisma.project.findUnique({
      where: { id },
      select: { id: true, name: true, description: true, ownerId: true, createdAt: true, updatedAt: true },
    });
    if (!proj || proj.ownerId !== req.user!.uid) throw createHttpError(404, "Not found");
    const { ownerId, ...project } = proj;
    res.json({ project });
  })
);

projectsRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);
    const body = projectBody.partial().parse(req.body);
    const own = await prisma.project.findUnique({ where: { id }, select: { ownerId: true } });
    if (!own || own.ownerId !== req.user!.uid) throw createHttpError(404, "Not found");
    const project = await prisma.project.update({
      where: { id },
      data: body,
      select: { id: true, name: true, description: true, createdAt: true, updatedAt: true },
    });
    res.json({ project });
  })
);

projectsRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const { id } = idParam.parse(req.params);
    const own = await prisma.project.findUnique({ where: { id }, select: { ownerId: true } });
    if (!own || own.ownerId !== req.user!.uid) throw createHttpError(404, "Not found");
    await prisma.$transaction([
      // Remove comments under issues of this project first
      prisma.comment.deleteMany({ where: { issue: { projectId: id } } }),
      // Then remove the issues of this project
      prisma.issue.deleteMany({ where: { projectId: id } }),
      // Finally delete the project itself
      prisma.project.delete({ where: { id } }),
    ]);
    res.status(204).end();
  })
);

/* Project-scoped issues: list/create */
const issueQuery = z.object({
  status: z.enum(["TODO", "IN_PROGRESS", "DONE"]).optional(),
  q: z.string().trim().optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(50).default(10),
  sort: z.enum(["createdAt", "updatedAt", "status"]).default("createdAt"),
  dir: z.enum(["asc", "desc"]).default("desc"),
});

// Body schema for creating a new issue under a project
const issueBody = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  assigneeId: z.coerce.number().int().positive().optional(),
  status: z.enum(["TODO", "IN_PROGRESS", "DONE"]).optional(),
});

projectsRouter.get(
  "/:projectId/issues",
  asyncHandler(async (req, res) => {
    const { projectId } = pidParam.parse(req.params);
    const own = await prisma.project.findUnique({ where: { id: projectId }, select: { ownerId: true } });
    if (!own || own.ownerId !== req.user!.uid) throw createHttpError(404, "Not found");

    const { status, q, page, pageSize, sort, dir } = issueQuery.parse(req.query);

    const where = {
      projectId,
      ...(status ? { status } : {}),
      ...(q ? { OR: [{ title: { contains: q } }, { description: { contains: q } }] } : {}),
    };

    const [issues, total] = await prisma.$transaction([
      prisma.issue.findMany({
        where,
        orderBy: { [sort]: dir },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true, title: true, description: true, status: true,
          assigneeId: true, reporterId: true, projectId: true,
          createdAt: true, updatedAt: true,
        },
      }),
      prisma.issue.count({ where }),
    ]);

    res.json({ issues, total, page, pageSize });
  })
);

projectsRouter.post(
  "/:projectId/issues",
  asyncHandler(async (req, res) => {
    const { projectId } = pidParam.parse(req.params);
    const own = await prisma.project.findUnique({ where: { id: projectId }, select: { ownerId: true } });
    if (!own || own.ownerId !== req.user!.uid) throw createHttpError(404, "Not found");
    const body = issueBody.parse(req.body);
    const issue = await prisma.issue.create({
      data: {
        projectId,
        title: body.title,
        description: body.description,
        reporterId: req.user!.uid,
        assigneeId: body.assigneeId,
        status: body.status ?? "TODO",
      },
      select: {
        id: true, title: true, description: true, status: true,
        assigneeId: true, reporterId: true, projectId: true,
        createdAt: true, updatedAt: true,
      },
    });
    res.status(201).json({ issue });
  })
);
