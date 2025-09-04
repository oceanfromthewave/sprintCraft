import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";

export default function LoginPage() {
  const nav = useNavigate();
  const { login, register } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register(email, name, password);
      }
      nav("/projects");
    } catch (e: any) {
      setErr(e?.response?.data?.error || "Request failed");
    }
  };

  return (
    <div className="container-slim" style={{ maxWidth: 480, marginTop: 40 }}>
      <h2 className="page-title">{mode === "login" ? "Login" : "Register"}</h2>
      <form onSubmit={submit} className="card form" style={{ padding: 16 }}>
        <div>
          <label className="label">Email</label>
          <input className="input" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        {mode === "register" && (
          <div>
            <label className="label">Name</label>
            <input className="input" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
        )}
        <div>
          <label className="label">Password</label>
          <input className="input" placeholder="••••••••" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        {err && <div className="muted" style={{ color: '#b91c1c' }}>{err}</div>}
        <button type="submit" className="btn btn--primary">
          {mode === "login" ? "Login" : "Create account"}
        </button>
      </form>
      <div style={{ marginTop: 12 }}>
        {mode === "login" ? (
          <button className="btn btn--outline" onClick={() => setMode("register")}>Need an account? Register</button>
        ) : (
          <button className="btn btn--outline" onClick={() => setMode("login")}>Have an account? Login</button>
        )}
      </div>
    </div>
  );
}
