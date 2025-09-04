import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import { useEffect, useMemo, useState } from "react";
import { useToast } from "../components/ToastProvider";
import Modal from "../components/Modal";
import StatusPill from "../components/StatusPill";

type Issue = {
  id: number;
  title: string;
  description?: string;
  status: "TODO" | "IN_PROGRESS" | "DONE";
  projectId: number;
};

type Comment = {
  id: number;
  body: string;
  authorId: number;
  createdAt: string;
};

const STATUSES: Issue["status"][] = ["TODO", "IN_PROGRESS", "DONE"];

export default function IssuePage() {
  const { id } = useParams();
  const issueId = Number(id);
  const qc = useQueryClient();
  const nav = useNavigate();
  const { success, error } = useToast();

  const issueQ = useQuery({
    queryKey: ["issue", issueId],
    queryFn: async () =>
      (await api.get(`/issues/${issueId}`)).data.issue as Issue,
    enabled: !!issueId,
  });

  const commentsQ = useQuery({
    queryKey: ["comments", issueId],
    queryFn: async () =>
      (await api.get(`/issues/${issueId}/comments`)).data.comments as Comment[],
    enabled: !!issueId,
  });

  // Local edit state
  const [title, setTitle] = useState("");
  const [description, setDesc] = useState("");
  const [status, setStatus] = useState<Issue["status"]>("TODO");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Initialize form when issue loads
  useEffect(() => {
    if (issueQ.data) {
      setTitle(issueQ.data.title);
      setDesc(issueQ.data.description || "");
      setStatus(issueQ.data.status);
    }
  }, [issueQ.data?.id]); // re-init when switching issue

  const projectId = useMemo(
    () => issueQ.data?.projectId,
    [issueQ.data?.projectId]
  );

  // Save edits (title/description/status)
  const save = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!issueId) return;
    setSaving(true);
    setErr(null);
    try {
      const payload: Partial<Issue> = {};
      if (title !== issueQ.data?.title) payload.title = title;
      if ((description || "") !== (issueQ.data?.description || ""))
        payload.description = description || undefined;
      if (status !== issueQ.data?.status) payload.status = status;
      if (Object.keys(payload).length === 0) return; // no changes
      await api.patch(`/issues/${issueId}`, payload);
      await qc.invalidateQueries({ queryKey: ["issue", issueId] });
      success("Issue updated");
    } catch (e: any) {
      error(e?.response?.data?.error || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  // Delete issue
  const [confirmOpen, setConfirmOpen] = useState(false);
  const remove = async () => {
    if (!issueId || !projectId) return;
    try {
      await api.delete(`/issues/${issueId}`);
      success("Issue deleted");
      nav(`/projects/${projectId}`);
    } catch (e: any) {
      alert(e?.response?.data?.error || "Failed to delete");
    }
  };

  // Comment form
  const [body, setBody] = useState("");
  const addComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    try {
      await api.post(`/issues/${issueId}/comments`, { body });
      setBody("");
      await qc.invalidateQueries({ queryKey: ["comments", issueId] });
      success("Comment added");
    } catch (e: any) {
      alert(e?.response?.data?.error || "Failed to add comment");
    }
  };

  if (issueQ.isLoading) return <div>Loading...</div>;
  if (!issueQ.data) return <div>Not found</div>;

  return (
    <div>
      <div className="nav">
        <h2 className="page-title" style={{ margin: 0 }}>
          Issue #{issueQ.data.id}
        </h2>
        <div className="nav__right">
          <StatusPill status={issueQ.data.status} />
        </div>
      </div>

      <form
        onSubmit={save}
        className="card form"
        style={{ maxWidth: 640, padding: 16, marginTop: 8 }}
      >
        <label>
          <span className="label">Title</span>
          <input
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </label>

        <label>
          <span className="label">Description</span>
          <textarea
            className="textarea"
            value={description}
            onChange={(e) => setDesc(e.target.value)}
            rows={4}
          />
        </label>

        <label>
          <span className="label">Status</span>
          <select
            className="select"
            value={status}
            onChange={(e) => setStatus(e.target.value as Issue["status"])}
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>

        {err && (
          <div className="muted" style={{ color: "#b91c1c" }}>
            {err}
          </div>
        )}

        <div className="form-inline">
          <button className="btn btn--primary" type="submit" disabled={saving}>
            Save
          </button>
          <button
            className="btn btn--outline btn--danger"
            type="button"
            onClick={() => setConfirmOpen(true)}
          >
            Delete
          </button>
        </div>
      </form>

      <h3 className="section-title">Comments</h3>
      <form
        onSubmit={addComment}
        className="form-inline"
        style={{ maxWidth: 640, marginBottom: 12 }}
      >
        <input
          className="input"
          placeholder="Write a comment..."
          value={body}
          onChange={(e) => setBody(e.target.value)}
          required
        />
        <button className="btn btn--primary" type="submit">
          Add
        </button>
      </form>

      <ul className="card card--hover" style={{ maxWidth: 640 }}>
        {commentsQ.data?.map((c) => (
          <li key={c.id} className="list__item">
            {c.body} <small className="muted">by #{c.authorId}</small>
          </li>
        ))}
      </ul>

      <Modal
        open={confirmOpen}
        title="Delete issue"
        description="This will remove the issue and its comments."
        confirmText="Delete"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setConfirmOpen(false);
          remove();
        }}
      />
    </div>
  );
}
