import { useEffect, useState } from "react";
import { createBrowserRouter, Link, Navigate, Outlet, ScrollRestoration, useMatch, useOutletContext, useParams } from "react-router-dom";
import { api, LOGGED_OUT, useApi } from "./api.js";
import Menu from "./Menu.jsx";
import { AppContext, BackLink, Failed, Loading, useApp } from "./ui.jsx";
import Auth from "./pages/Auth.jsx";
import ChildData from "./pages/ChildData.jsx";
import Children from "./pages/Children.jsx";
import History from "./pages/History.jsx";
import Language from "./pages/Language.jsx";
import Learn from "./pages/Learn.jsx";
import Session from "./pages/Session.jsx";
import Stage from "./pages/Stage.jsx";

function Root() {
  const [user, setUser] = useState(undefined); // undefined = sedang dicek
  const [error, setError] = useState(null);

  const check = () => {
    setError(null);
    api("/auth/me").then(setUser, (e) => (e.status === 401 ? setUser(null) : setError(e)));
  };
  useEffect(() => {
    check();
    const out = () => setUser(null);
    window.addEventListener(LOGGED_OUT, out);
    return () => window.removeEventListener(LOGGED_OUT, out);
  }, []);

  if (error) return <Failed error={error} retry={check} />;
  if (user === undefined) return <Loading />;
  return (
    <AppContext value={{ user, setUser }}>
      <ScrollRestoration />
      <Outlet />
    </AppContext>
  );
}

function GuestOnly() {
  return useApp().user ? <Navigate to="/" replace /> : <Outlet />;
}

function ParentOnly() {
  return useApp().user ? <WithCurriculum /> : <Navigate to="/masuk" replace />;
}

function WithCurriculum() {
  const app = useApp();
  const { data, error, reload } = useApi("/curriculum");
  if (error) return <Failed error={error} retry={reload} />;
  if (!data) return <Loading />;
  return (
    <AppContext value={{ ...app, curriculum: data }}>
      <Outlet />
    </AppContext>
  );
}

function Shell() {
  const { user, setUser } = useApp();
  const [error, setError] = useState("");
  const children = useApi("/children");

  // Menu selalu menunjuk ke satu anak: yang sedang dibuka, yang tadi dibuka, atau yang terakhir belajar.
  const openId = useMatch("/anak/:childId/*")?.params.childId;
  const [lastId, setLastId] = useState(openId);
  useEffect(() => {
    if (openId) setLastId(openId);
  }, [openId]);
  const list = children.data ?? [];
  const recent = [...list].sort((a, b) => (b.last_activity ?? "").localeCompare(a.last_activity ?? ""));
  const child = list.find((c) => String(c.id) === (openId ?? lastId)) ?? recent[0];

  const logout = async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } catch (e) {
      if (e.status !== 401) return setError(e.message);
    }
    setUser(null);
  };
  return (
    <div className="shell">
      <header className="topbar">
        <div>
          <Link to="/" className="brand"><img src="/ikon.svg" alt="" /> Belajar Membaca</Link>
          <span className="who">{user.email}</span>
          <button className="btn btn-quiet" onClick={logout}>Keluar</button>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
      </header>
      <Menu child={child} />
      <main className="page">
        <Outlet context={children} />
      </main>
    </div>
  );
}

function ChildArea() {
  const { childId } = useParams();
  const { reload: reloadChildren } = useOutletContext();
  const inStage = useMatch("/anak/:childId/tahap/:number");
  const progress = useApi(`/children/${childId}/progress`);
  if (progress.error)
    return (
      <>
        <Failed error={progress.error} retry={progress.error.status === 404 ? null : progress.reload} />
        <p className="state"><BackLink to="/">Kembali ke beranda</BackLink></p>
      </>
    );
  if (!progress.data) return <Loading />;

  return (
    <>
      <div className="child-head">
        {inStage ? (
          <BackLink to={`/anak/${childId}`}>Kembali ke tahapan belajar</BackLink>
        ) : (
          <BackLink to="/">Kembali ke beranda</BackLink>
        )}
        <p className="child-name">{progress.data.child.name}</p>
      </div>
      <Outlet context={{ ...progress, reloadChildren }} />
    </>
  );
}

function NotFound() {
  return (
    <div className="state">
      <p>Halaman ini tidak ada.</p>
      <Link to="/">Ke halaman utama</Link>
    </div>
  );
}

export const router = createBrowserRouter([
  {
    element: <Root />,
    children: [
      {
        element: <GuestOnly />,
        children: [
          { path: "/masuk", element: <Auth key="masuk" mode="masuk" /> },
          { path: "/daftar", element: <Auth key="daftar" mode="daftar" /> },
        ],
      },
      {
        element: <ParentOnly />,
        children: [
          {
            element: <Shell />,
            children: [
              { path: "/", element: <Children /> },
              {
                path: "/anak/:childId",
                element: <ChildArea />,
                children: [
                  { index: true, element: <Learn /> },
                  { path: "tahap/:number", element: <Stage /> },
                  { path: "perkembangan", element: <History /> },
                  { path: "perkembangan/bahasa", element: <Language /> },
                  { path: "data", element: <ChildData key="data" /> },
                ],
              },
            ],
          },
          // Layar penuh, tanpa menu, supaya anak fokus ke bacaan.
          { path: "/anak/:childId/tahap/:number/latihan/:lessonId", element: <Session key="latihan" kind="latihan" /> },
          { path: "/anak/:childId/tahap/:number/ujian", element: <Session key="ujian" kind="ujian" /> },
        ],
      },
      { path: "*", element: <NotFound /> },
    ],
  },
]);
