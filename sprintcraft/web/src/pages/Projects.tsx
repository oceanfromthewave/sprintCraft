import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { useState } from "react";
import { useToast } from "../components/ToastProvider";
import Modal from "../components/Modal";

export default function ProjectsPage() {
  const qc = useQueryClient();
  const { success, error: toastError } = useToast();

  const {
    data,
    isLoading,
    error: qError,
  } = useQuery({
    queryKey: ["projects"],
    queryFn: async () =>
      (await api.get("/projects")).data.projects as Array<{
        id: number;
        name: string;
        description?: string;
        createdAt: string;
        updatedAt: string;
      }>,
  });

  const [name, setName] = useState("");
  const [description, setDesc] = useState("");
  const [creating, setCreating] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<{
    id: number;
    name: string;
  } | null>(null);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await api.post("/projects", {
        name: name.trim(),
        description: description.trim() || undefined,
      });
      setName("");
      setDesc("");
      await qc.invalidateQueries({ queryKey: ["projects"] });
      success("Project created");
    } catch (e: any) {
      toastError(e?.response?.data?.error || "Failed to create project");
    } finally {
      setCreating(false);
    }
  };

  const remove = async () => {
    if (!projectToDelete) return;
    try {
      await api.delete(`/projects/${projectToDelete.id}`);
      await qc.invalidateQueries({ queryKey: ["projects"] });
      success("Project deleted");
    } catch (e: any) {
      toastError(e?.response?.data?.error || "Failed to delete project");
    } finally {
      setProjectToDelete(null);
    }
  };

  if (isLoading) return <div>Loading...</div>;
  if (qError) return <div>Failed to load</div>;

  return (
    <div>
      <h2 className="page-title">Projects</h2>
      <form
        onSubmit={create}
        className="form-inline"
        style={{ marginBottom: ".75rem" }}
      >
        <input
          className="input"
          placeholder="New project name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <input
          className="input"
          placeholder="Description (optional)"
          value={description}
          onChange={(e) => setDesc(e.target.value)}
        />
        <button
          className="btn btn--primary"
          type="submit"
          disabled={creating || !name.trim()}
        >
          Create
        </button>
      </form>

      <div className="card card--hover list">
        <ul>
          {data!.map((p) => (
            <li key={p.id} className="list__item">
              <div>
                <Link className="link" to={`/projects/${p.id}`}>
                  {p.name}
                </Link>
                {p.description && <div className="muted">{p.description}</div>}
              </div>
              <div
                className="item-right"
                style={{ display: "flex", alignItems: "center", gap: 8 }}
              >
                <span className="muted">
                  {new Date(p.createdAt).toLocaleDateString()}
                </span>
                <button
                  type="button"
                  className="btn btn--outline btn--danger"
                  onClick={() => setProjectToDelete({ id: p.id, name: p.name })}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <Modal
        open={!!projectToDelete}
        title="Delete project"
        description={`"${projectToDelete?.name}" 프로젝트와 연결된 이슈와 댓글이 함께 삭제됩니다.`}
        confirmText="Delete"
        onCancel={() => setProjectToDelete(null)}
        onConfirm={remove}
      />
    </div>
  );
}

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { useState } from "react";
import { useToast } from "../components/ToastProvider";
import Modal from "../components/Modal";

export default function ProjectsPage() {
  const qc = useQueryClient();
  const { success, error: toastError } = useToast();

  // Filters and pagination
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<
    "newest" | "oldest" | "name_asc" | "name_desc"
  >("newest");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const {
    data,
    isLoading,
    error: qError,
  } = useQuery({
    queryKey: ["projects", q, sort, page, pageSize],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (sort === "name_asc" || sort === "name_desc") {
        params.set("sort", "name");
        params.set("dir", sort === "name_asc" ? "asc" : "desc");
      } else {
        params.set("sort", "createdAt");
        params.set("dir", sort === "newest" ? "desc" : "asc");
      }
      params.set("page", String(page));
      params.set("pageSize", String(pageSize));
      params.set("includeCounts", "true");
      const res = await api.get(`/projects?${params.toString()}`);
      return res.data as {
        projects: Array<{
          id: number;
          name: string;
          description?: string;
          createdAt: string;
          updatedAt: string;
          issueCount?: number;
        }>;
        total: number;
        page: number;
        pageSize: number;
      };
    },
    keepPreviousData: true,
    staleTime: 10_000,
  });

  const [name, setName] = useState("");
  const [description, setDesc] = useState("");
  const [creating, setCreating] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<{
    id: number;
    name: string;
  } | null>(null);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await api.post("/projects", {
        name: name.trim(),
        description: description.trim() || undefined,
      });
      setName("");
      setDesc("");
      // After creation, jump to first page to see newest
      setPage(1);
      await qc.invalidateQueries({ queryKey: ["projects"] });
      success("Project created");
    } catch (e: any) {
      toastError(e?.response?.data?.error || "Failed to create project");
    } finally {
      setCreating(false);
    }
  };

  const remove = async () => {
    if (!projectToDelete) return;
    try {
      await api.delete(`/projects/${projectToDelete.id}`);
      await qc.invalidateQueries({ queryKey: ["projects"] });
      success("Project deleted");
    } catch (e: any) {
      toastError(e?.response?.data?.error || "Failed to delete project");
    } finally {
      setProjectToDelete(null);
    }
  };

  const projects = data?.projects ?? [];
  const total = data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  if (isLoading && !data) return <div>Loading...</div>;
  if (qError) return <div>Failed to load</div>;

  return (
    <div>
      <h2 className="page-title">Projects</h2>

      {/* Create form */}
      <form
        onSubmit={create}
        className="form-inline"
        style={{ marginBottom: ".75rem" }}
      >
        <input
          className="input"
          placeholder="New project name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <input
          className="input"
          placeholder="Description (optional)"
          value={description}
          onChange={(e) => setDesc(e.target.value)}
        />
        <button
          className="btn btn--primary"
          type="submit"
          disabled={creating || !name.trim()}
        >
          Create
        </button>
      </form>

      {/* Filters */}
      <div className="form-inline" style={{ marginBottom: 12 }}>
        <input
          className="input"
          placeholder="Search projects..."
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          style={{ minWidth: 260 }}
        />
        <select
          className="select"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value as any);
            setPage(1);
          }}
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="name_asc">Name (A-Z)</option>
          <option value="name_desc">Name (Z-A)</option>
        </select>
        <button
          type="button"
          className="btn btn--outline"
          onClick={() => {
            setQ("");
            setSort("newest");
            setPage(1);
            setPageSize(10);
          }}
        >
          Clear
        </button>
      </div>

      {/* List */}
      <div className="card card--hover list">
        <ul>
          {projects.map((p) => (
            <li key={p.id} className="list__item">
              <div>
                <Link className="link" to={`/projects/${p.id}`}>
                  {p.name}
                </Link>
                {p.description && <div className="muted">{p.description}</div>}
              </div>
              <div
                className="item-right"
                style={{ display: "flex", alignItems: "center", gap: 8 }}
              >
                {typeof p.issueCount === "number" && (
                  <span className="badge" title="Issues in project">
                    {p.issueCount} issues
                  </span>
                )}
                <span className="muted">
                  {new Date(p.createdAt).toLocaleDateString()}
                </span>
                <button
                  type="button"
                  className="btn btn--outline btn--danger"
                  onClick={() => setProjectToDelete({ id: p.id, name: p.name })}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
          {projects.length === 0 && (
            <li className="list__item" style={{ justifyContent: "center" }}>
              <span className="muted">No projects found.</span>
            </li>
          )}
        </ul>
      </div>

      {/* Pagination */}
      <div
        className="form-inline"
        style={{ justifyContent: "space-between", marginTop: 8 }}
      >
        <div className="muted">
          Page {page} of {pageCount} · {total} total
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            className="btn btn--outline"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Prev
          </button>
          <button
            type="button"
            className="btn btn--outline"
            disabled={page >= pageCount}
            onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
          >
            Next
          </button>
          <select
            className="select"
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
          >
            {[10, 20, 50].map((n) => (
              <option key={n} value={n}>
                {n} / page
              </option>
            ))}
          </select>
        </div>
      </div>

      <Modal
        open={!!projectToDelete}
        title="Delete project"
        description={`"${projectToDelete?.name}" 프로젝트와 연결된 이슈와 댓글이 함께 삭제됩니다.`}
        confirmText="Delete"
        onCancel={() => setProjectToDelete(null)}
        onConfirm={remove}
      />
    </div>
  );
}
