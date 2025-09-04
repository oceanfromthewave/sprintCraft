import { useParams, Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import { useEffect, useMemo, useState } from "react";
import { useToast } from "../components/ToastProvider";
import Modal from "../components/Modal";
import StatusPill from "../components/StatusPill";

type Project = { id: number; name: string; description?: string };
type IssueBrief = {
  id: number;
  title: string;
  status: "TODO" | "IN_PROGRESS" | "DONE";
  createdAt: string;
};

const STATUSES: IssueBrief["status"][] = ["TODO", "IN_PROGRESS", "DONE"];

export default function ProjectPage() {
  const { id } = useParams();
  const projectId = Number(id);
  const qc = useQueryClient();
  const nav = useNavigate();
  const { success, error } = useToast();

  const projectQ = useQuery({
    queryKey: ["project", projectId],
    queryFn: async () =>
      (await api.get(`/projects/${projectId}`)).data.project as Project,
    enabled: !!projectId,
  });

  const issuesQ = useQuery({
    queryKey: ["issues", projectId],
    queryFn: async () =>
      (await api.get(`/projects/${projectId}/issues`)).data
        .issues as IssueBrief[],
    enabled: !!projectId,
  });

  // Edit state for project
  const [pName, setPName] = useState("");
  const [pDesc, setPDesc] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (projectQ.data) {
      setPName(projectQ.data.name);
      setPDesc(projectQ.data.description ?? "");
    }
  }, [projectQ.data?.id]);

  const isDirty = useMemo(() => {
    if (!projectQ.data) return false;
    return (
      pName !== projectQ.data.name ||
      (pDesc || "") !== (projectQ.data.description || "")
    );
  }, [projectQ.data?.id, pName, pDesc]);

  const saveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId || !projectQ.data) return;
    const patch: Partial<Project> = {};
    if (pName !== projectQ.data.name) patch.name = pName;
    if ((pDesc || "") !== (projectQ.data.description || ""))
      patch.description = pDesc || undefined;
    if (Object.keys(patch).length === 0) return;

    setSaving(true);
    setErr(null);
    try {
      await api.patch(`/projects/${projectId}`, patch);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["project", projectId] }),
        qc.invalidateQueries({ queryKey: ["projects"] }),
      ]);
      success("Project updated");
    } catch (e: any) {
      error(e?.response?.data?.error || "Failed to save project");
    } finally {
      setSaving(false);
    }
  };

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [issueToDelete, setIssueToDelete] = useState<number | null>(null);
  const deleteProject = async () => {
    if (!projectId) return;
    try {
      await api.delete(`/projects/${projectId}`);
      await qc.invalidateQueries({ queryKey: ["projects"] });
      nav("/projects");
    } catch (e: any) {
      error(e?.response?.data?.error || "Failed to delete project");
    }
  };

  // Issue create
  const [title, setTitle] = useState("");
  const [description, setDesc] = useState("");
  const [creating, setCreating] = useState(false);
  const createIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    try {
      await api.post(`/projects/${projectId}/issues`, {
        title: title.trim(),
        description: description.trim() || undefined,
      });
      setTitle("");
      setDesc("");
      await qc.invalidateQueries({ queryKey: ["issues", projectId] });
      success("Issue created");
    } catch (e: any) {
      error(e?.response?.data?.error || "Failed to create issue");
    } finally {
      setCreating(false);
    }
  };

  // Filters/search/sort for issues
  const [fStatus, setFStatus] = useState<"ALL" | IssueBrief["status"]>("ALL");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest">("newest");

  const filteredIssues = useMemo(() => {
    let list = (issuesQ.data ?? []).slice();
    if (fStatus !== "ALL") list = list.filter((i) => i.status === fStatus);
    if (q.trim()) {
      const needle = q.trim().toLowerCase();
      list = list.filter((i) => i.title.toLowerCase().includes(needle));
    }
    list.sort((a, b) =>
      sort === "newest"
        ? new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        : new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    return list;
  }, [issuesQ.data, fStatus, q, sort]);

  // Inline actions on issues
  const changeIssueStatus = async (
    issueId: number,
    status: IssueBrief["status"]
  ) => {
    try {
      await api.patch(`/issues/${issueId}`, { status });
      await qc.invalidateQueries({ queryKey: ["issues", projectId] });
      success("Status updated");
    } catch (e: any) {
      error(e?.response?.data?.error || "Failed to update status");
    }
  };

  const deleteIssue = async (issueId: number) => {
    try {
      await api.delete(`/issues/${issueId}`);
      await qc.invalidateQueries({ queryKey: ["issues", projectId] });
      success("Issue deleted");
    } catch (e: any) {
      error(e?.response?.data?.error || "Failed to delete issue");
    }
  };

  const stats = useMemo(() => {
    const list = issuesQ.data ?? [];
    return {
      todo: list.filter((i) => i.status === "TODO").length,
      doing: list.filter((i) => i.status === "IN_PROGRESS").length,
      done: list.filter((i) => i.status === "DONE").length,
    };
  }, [issuesQ.data]);

  if (projectQ.isLoading) return <div>Loading...</div>;
  if (!projectQ.data) return <div>Not found</div>;

  return (
      <div>
        <div className="nav">
          <h2 className="page-title" style={{ margin: 0 }}>
            {projectQ.data.name}
          </h2>
          <div className="nav__right">
            <button
              onClick={() => setConfirmOpen(true)}
              className="btn btn--outline btn--danger"
            >
              Delete Project
            </button>
          </div>
        </div>
        {projectQ.data.description && (
          <p className="muted">{projectQ.data.description}</p>
        )}

        <h3 className="section-title">Edit Project</h3>
        <form
          onSubmit={saveProject}
          className="card form"
          style={{ maxWidth: 640, padding: 16 }}
        >
          <label>
            <span className="label">Name</span>
            <input
              className="input"
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              required
            />
          </label>
          <label>
            <span className="label">Description</span>
            <input
              className="input"
              value={pDesc}
              onChange={(e) => setPDesc(e.target.value)}
            />
          </label>
          {err && (
            <div className="muted" style={{ color: "#b91c1c" }}>
              {err}
            </div>
          )}
          <div>
            <button
              className="btn btn--primary"
              type="submit"
              disabled={saving || !isDirty}
              title={!isDirty ? "No changes to save" : undefined}
            >
              Save Project
            </button>
          </div>
        </form>

        <h3 className="section-title">Create Issue</h3>
        <form
          onSubmit={createIssue}
          className="form-inline"
          style={{ marginBottom: 12 }}
        >
          <input
            className="input"
            placeholder="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <input
            className="input"
            placeholder="Description (optional)"
            value={description}
            onChange={(e) => setDesc(e.target.value)}
          />
          <button className="btn btn--primary" type="submit" disabled={creating || !title.trim()}>
            Add
          </button>
        </form>

        <div className="muted" style={{ marginBottom: 8 }}>
          Status: TODO {stats.todo} · IN_PROGRESS {stats.doing} · DONE{" "}
          {stats.done}
        </div>

        <div className="form-inline" style={{ marginBottom: 12 }}>
          <select
            className="select"
            value={fStatus}
            onChange={(e) => setFStatus(e.target.value as any)}
          >
            <option value="ALL">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <input
            className="input"
            placeholder="Search title..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <select
            className="select"
            value={sort}
            onChange={(e) => setSort(e.target.value as any)}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
          <button
            type="button"
            className="btn btn--outline"
            onClick={() => {
              setFStatus("ALL");
              setQ("");
              setSort("newest");
            }}
          >
            Clear
          </button>
        </div>

        <h3 className="section-title">Issues</h3>
        <div className="card card--hover table">
          <div className="table__head">
            <div>Title</div>
            <div>Status</div>
            <div>Created At</div>
            <div>Actions</div>
          </div>
          {filteredIssues.length === 0 ? (
            <div
              className="table__row"
              style={{ justifyContent: "center", gridTemplateColumns: "1fr" }}
            >
              <span className="muted">No issues found. Try adjusting filters.</span>
            </div>
          ) : (
            filteredIssues.map((i) => (
              <div key={i.id} className="table__row">
                <Link
                  to={`/issues/${i.id}`}
                  className="link"
                  style={{ fontWeight: 500 }}
                >
                  {i.title}
                </Link>
                <div>
                  <StatusPill status={i.status} />
                </div>
                <div className="muted">
                  {new Date(i.createdAt).toLocaleString()}
                </div>
                <div
                  style={{
                    display: "flex",
                    gap: 8,
                    justifyContent: "flex-end",
                  }}
                >
                  <select
                    className="select"
                    value={i.status}
                    onChange={(e) =>
                      changeIssueStatus(
                        i.id,
                        e.target.value as IssueBrief["status"]
                      )
                    }
                    style={{ maxWidth: 160 }}
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => setIssueToDelete(i.id)}
                    className="btn btn--outline btn--danger"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <Modal
          open={confirmOpen}
          title="Delete project"
          description="This will delete the project and all related issues and comments."
          confirmText="Delete"
          onCancel={() => setConfirmOpen(false)}
          onConfirm={() => {
            setConfirmOpen(false);
            deleteProject();
          }}
        />
        <Modal
          open={issueToDelete !== null}
          title="Delete issue"
          description="This will remove the issue and its comments."
          confirmText="Delete"
          onCancel={() => setIssueToDelete(null)}
          onConfirm={() => {
            const id = issueToDelete!;
            setIssueToDelete(null);
            deleteIssue(id);
          }}
        />
      </div>
    );
  }
