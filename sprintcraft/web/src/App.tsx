import { Navigate, Route, Routes, Link, useNavigate } from "react-router-dom";
import { useAuth } from "./auth/AuthProvider";
import LoginPage from "./pages/Login";
import ProjectsPage from "./pages/Projects";
import ProjectPage from "./pages/Project";
import IssuePage from "./pages/issue";

function Protected({ children }: { children: JSX.Element }) {
  const { user, loading } = useAuth();
  if (loading) return <div style={{ padding: 16 }}>Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function Nav() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="topbar">
      <div className="container-slim nav">
        <Link to="/projects" className="brand">SprintCraft</Link>
        <Link to="/projects" className="link">Projects</Link>
        <div className="nav__right">
          {user ? (
            <>
              <span className="muted">{user.email}</span>
              <button
                className="btn btn--outline"
                onClick={async () => {
                  await logout();
                  navigate("/login");
                }}
              >
                Logout
              </button>
            </>
          ) : (
            <Link to="/login" className="btn btn--primary">Login</Link>
          )}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <>
      <Nav />
      <div className="container-slim" style={{ padding: "1.5rem 0" }}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/projects"
            element={
              <Protected>
                <ProjectsPage />
              </Protected>
            }
          />
          <Route
            path="/projects/:id"
            element={
              <Protected>
                <ProjectPage />
              </Protected>
            }
          />
          <Route
            path="/issues/:id"
            element={
              <Protected>
                <IssuePage />
              </Protected>
            }
          />
          <Route path="*" element={<Navigate to="/projects" replace />} />
        </Routes>
      </div>
    </>
  );
}
