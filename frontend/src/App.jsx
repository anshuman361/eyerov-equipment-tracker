import React, { useEffect, useState } from "react";
import { io } from "socket.io-client";
import { API_URL, apiRequest } from "./api";

const STATUSES = ["Available", "Deployed", "Maintenance", "Offline"];

export default function App() {
  const [token, setToken] = useState(localStorage.getItem("token"));
  const [user, setUser] = useState(null);
  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({
    name: "",
    email: "operator@eyerov.com",
    password: "",
  });

  const [items, setItems] = useState([]);
  const [filterStatus, setFilterStatus] = useState("");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState({
    name: "",
    type: "ROV",
    status: "Available",
  });
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(false);

  // Load current user if token exists
  useEffect(() => {
    if (!token) {
      setUser(null);
      return;
    }
    apiRequest("/api/auth/me", {}, token)
      .then((data) => setUser(data.user))
      .catch(() => {
        localStorage.removeItem("token");
        setToken(null);
      });
  }, [token]);

  // Initial list fetch
  useEffect(() => {
    apiRequest("/api/equipment")
      .then(setItems)
      .catch((err) => setError(err.message));
  }, []);

  // Real-time WebSocket updates across all open tabs
  useEffect(() => {
    const socket = io(API_URL, { transports: ["websocket", "polling"] });
    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));

    socket.on("equipment:created", (item) => {
      setItems((prev) =>
        prev.some((x) => x.id === item.id) ? prev : [item, ...prev],
      );
    });
    socket.on("equipment:updated", (item) => {
      setItems((prev) => prev.map((x) => (x.id === item.id ? item : x)));
    });
    socket.on("equipment:deleted", ({ id }) => {
      setItems((prev) => prev.filter((x) => x.id !== id));
    });

    return () => socket.disconnect();
  }, []);

  async function handleAuth(e) {
    e.preventDefault();
    setError("");
    try {
      const endpoint =
        authMode === "login" ? "/api/auth/login" : "/api/auth/register";
      const data = await apiRequest(endpoint, {
        method: "POST",
        body: JSON.stringify(authForm),
      });
      localStorage.setItem("token", data.token);
      setToken(data.token);
      setUser(data.user);
      setAuthForm((f) => ({ ...f, password: "" }));
    } catch (err) {
      setError(err.message);
    }
  }

  function logout() {
    localStorage.removeItem("token");
    setToken(null);
    setUser(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    try {
      if (editingId) {
        await apiRequest(
          `/api/equipment/${editingId}`,
          { method: "PUT", body: JSON.stringify(form) },
          token,
        );
        setEditingId(null);
      } else {
        await apiRequest(
          "/api/equipment",
          { method: "POST", body: JSON.stringify(form) },
          token,
        );
      }
      setForm({ name: "", type: "ROV", status: "Available" });
    } catch (err) {
      setError(err.message);
    }
  }

  async function quickStatusChange(item, nextStatus) {
    setError("");
    try {
      await apiRequest(
        `/api/equipment/${item.id}`,
        { method: "PUT", body: JSON.stringify({ status: nextStatus }) },
        token,
      );
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    setError("");
    try {
      await apiRequest(`/api/equipment/${id}`, { method: "DELETE" }, token);
    } catch (err) {
      setError(err.message);
    }
  }

  const visibleItems = items.filter((item) => {
    const matchesStatus = !filterStatus || item.status === filterStatus;
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.type.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  return (
    <div className="container">
      <div className="card header">
        <div>
          <h2 style={{ margin: 0 }}>EyeROV Equipment Tracker</h2>
          <small style={{ color: "#475569" }}>
            <span
              className="status-dot"
              style={{ background: connected ? "#16a34a" : "#dc2626" }}
            />
            {connected ? "Live sync active (WebSockets)" : "Disconnected"}
          </small>
        </div>
        {user ? (
          <div className="row">
            <span style={{ fontSize: 14 }}>
              Signed in as <strong>{user.name}</strong>
            </span>
            <button className="secondary" onClick={logout}>
              Logout
            </button>
          </div>
        ) : (
          <span style={{ fontSize: 13, color: "#64748b" }}>
            Read-only mode — sign in to modify
          </span>
        )}
      </div>

      {!user && (
        <form className="card" onSubmit={handleAuth}>
          <div className="row" style={{ marginBottom: 8 }}>
            <strong>
              {authMode === "login" ? "Operator Login" : "Create Account"}
            </strong>
            <button
              type="button"
              className="secondary"
              onClick={() =>
                setAuthMode(authMode === "login" ? "register" : "login")
              }
            >
              Switch to {authMode === "login" ? "Register" : "Login"}
            </button>
          </div>
          <div className="row">
            {authMode === "register" && (
              <input
                placeholder="Full name"
                value={authForm.name}
                onChange={(e) =>
                  setAuthForm({ ...authForm, name: e.target.value })
                }
                required
              />
            )}
            <input
              type="email"
              placeholder="Email"
              value={authForm.email}
              onChange={(e) =>
                setAuthForm({ ...authForm, email: e.target.value })
              }
              required
            />
            <input
              type="password"
              placeholder="Password (demo: eyerov123)"
              value={authForm.password}
              onChange={(e) =>
                setAuthForm({ ...authForm, password: e.target.value })
              }
              required
            />
            <button type="submit">
              {authMode === "login" ? "Sign In" : "Register"}
            </button>
          </div>
          {error && <p className="error">{error}</p>}
        </form>
      )}

      {user && (
        <form className="card" onSubmit={handleSubmit}>
          <div style={{ marginBottom: 8, fontWeight: 600 }}>
            {editingId ? `Edit Equipment #${editingId}` : "Add New Equipment"}
          </div>
          <div className="row">
            <input
              placeholder="Equipment name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
            <input
              placeholder="Type (e.g., ROV, Sonar)"
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
              required
            />
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <button type="submit">
              {editingId ? "Save Changes" : "Add Equipment"}
            </button>
            {editingId && (
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setEditingId(null);
                  setForm({ name: "", type: "ROV", status: "Available" });
                }}
              >
                Cancel
              </button>
            )}
          </div>
          {error && <p className="error">{error}</p>}
        </form>
      )}

      <div className="card">
        <div
          className="row"
          style={{ marginBottom: 12, justifyContent: "space-between" }}
        >
          <input
            placeholder="Search name or type..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="">All Statuses</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Type</th>
              <th>Status</th>
              <th>Last Updated</th>
              {user && <th>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {visibleItems.map((item) => (
              <tr key={item.id}>
                <td>
                  <strong>{item.name}</strong>
                </td>
                <td>{item.type}</td>
                <td>
                  {user ? (
                    <select
                      className={`badge ${item.status}`}
                      value={item.status}
                      onChange={(e) => quickStatusChange(item, e.target.value)}
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className={`badge ${item.status}`}>
                      {item.status}
                    </span>
                  )}
                </td>
                <td style={{ color: "#64748b", fontSize: 12 }}>
                  {new Date(item.updated_at).toLocaleString()}
                  {item.updated_by_name ? ` · ${item.updated_by_name}` : ""}
                </td>
                {user && (
                  <td>
                    <div className="row">
                      <button
                        className="secondary"
                        onClick={() => {
                          setEditingId(item.id);
                          setForm({
                            name: item.name,
                            type: item.type,
                            status: item.status,
                          });
                        }}
                      >
                        Edit
                      </button>
                      <button
                        className="danger"
                        onClick={() => handleDelete(item.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
            {visibleItems.length === 0 && (
              <tr>
                <td
                  colSpan={user ? 5 : 4}
                  style={{ textAlign: "center", color: "#64748b" }}
                >
                  No equipment matches your filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
