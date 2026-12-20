import { useEffect, useState } from "react";
import { Link, Navigate, Outlet, ScrollRestoration, useMatch, useOutletContext, useParams } from "react-router-dom";
import { LOGGED_OUT, prefetch, rpc, useRpc } from "./rpc.js";
import { createHiddenAddressRouter } from "./hiddenAddress.js";
import Menu from "./Menu.jsx";
import { AppContext, BackLink, Failed, Loading, useApp } from "./ui.jsx";
import Arithmetic, { ArithmeticStage, ArithmeticTopic } from "./pages/Arithmetic.jsx";
import ArithmeticProgress from "./pages/ArithmeticProgress.jsx";
import ArithmeticSession from "./pages/ArithmeticSession.jsx";
import Calendar from "./pages/Calendar.jsx";
import ChoosePlayer from "./pages/ChoosePlayer.jsx";
import Auth from "./pages/Auth.jsx";
import ChildData from "./pages/ChildData.jsx";
import Children from "./pages/Children.jsx";
import History from "./pages/History.jsx";
import Curriculum from "./pages/Curriculum.jsx";
import Games, { GameLevels, GamePlay } from "./pages/Games.jsx";
import GamesProgress from "./pages/GamesProgress.jsx";
import Language from "./pages/Language.jsx";
import Learn from "./pages/Learn.jsx";
import Portal from "./pages/Portal.jsx";
import PlayTogether from "./pages/PlayTogether.jsx";
import SnakesLadders from "./pages/SnakesLadders.jsx";
import Chess from "./pages/Chess.jsx";
import Ludo from "./pages/Ludo.jsx";
import ParentRole from "./pages/ParentRole.jsx";
import Potential from "./pages/Potential.jsx";
import Grade, { SchoolSubject } from "./pages/School.jsx";
import SchoolProgress from "./pages/SchoolProgress.jsx";
import SchoolSession from "./pages/SchoolSession.jsx";
import Session from "./pages/Session.jsx";
import Stage from "./pages/Stage.jsx";

function Root() {
  const [user, setUser] = useState(undefined); // undefined = sedang dicek
  const [error, setError] = useState(null);

  const check = () => {
    setError(null);
    // Diambil bersamaan, bukan menunggu /auth/me selesai: keduanya pasti dibutuhkan setelah masuk.
    prefetch("getCurriculum");
    prefetch("listChildren");
    rpc("me").then(setUser, (e) => (e.status === 401 ? setUser(null) : setError(e)));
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
  const { data, error, reload } = useRpc("getCurriculum", {});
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
  const children = useRpc("listChildren", {});

  // Menu hanya menunjuk ke anak yang sedang dibuka. Di luar halaman anak, bila anaknya lebih dari satu,
  // Belajar, Permainan, dan Perkembangan meminta orang tua memilih anak dulu supaya hasilnya tidak tertukar.
  const openId = useMatch("/anak/:childId/*")?.params.childId;
  const list = children.data ?? [];
  const child = openId ? list.find((c) => String(c.id) === openId) : list.length === 1 ? list[0] : null;

  const logout = async () => {
    try {
      await rpc("logout");
    } catch (e) {
      if (e.status !== 401) return setError(e.message);
    }
    setUser(null);
  };
  return (
    <div className="shell">
      <header className="topbar">
        <div>
          <Link to="/" className="brand"><img src="/ikon.svg" alt="" /> Portal Belajar</Link>
          <span className="who">{user.email}</span>
          <button className="btn btn-quiet" onClick={logout}>Keluar</button>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
      </header>
      <Menu child={child} many={list.length > 1} />
      <main className="page">
        <Outlet context={children} />
      </main>
    </div>
  );
}

function ChildArea() {
  const { childId } = useParams();
  const { reload: reloadChildren, data: children } = useOutletContext();
  const inStage = useMatch("/anak/:childId/tahap/:number");
  const inTopic = useMatch("/anak/:childId/aritmatika/:topic");
  const inArithmeticStage = useMatch("/anak/:childId/aritmatika/:topic/:number");
  const inGrade = useMatch("/anak/:childId/kelas/:grade");
  const inUnits = useMatch("/anak/:childId/kelas/:grade/:subject");
  const page = useMatch("/anak/:childId/:page")?.params.page;
  const inGame = useMatch("/anak/:childId/permainan/:game");
  const inProgress = useMatch("/anak/:childId/perkembangan/*");
  const inSubject = page === "membaca" || page === "aritmatika";
  const progress = useRpc("getProgress", { child_id: childId });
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
          <BackLink to={`/anak/${childId}/membaca`}>Kembali ke tahapan membaca</BackLink>
        ) : inArithmeticStage ? (
          <BackLink to={`/anak/${childId}/aritmatika/${inArithmeticStage.params.topic}`}>Kembali ke tahapan</BackLink>
        ) : inTopic ? (
          <BackLink to={`/anak/${childId}/aritmatika`}>Kembali ke aritmatika</BackLink>
        ) : inGame ? (
          <BackLink to={`/anak/${childId}/permainan`}>Kembali ke permainan</BackLink>
        ) : inUnits ? (
          <BackLink to={`/anak/${childId}/kelas/${inUnits.params.grade}`}>Kembali ke kelas {inUnits.params.grade}</BackLink>
        ) : inSubject || inGrade ? (
          <BackLink to={`/anak/${childId}`}>Kembali ke pilihan pelajaran</BackLink>
        ) : (
          <BackLink to="/">Kembali ke beranda</BackLink>
        )}
        <p className="child-name">
          <span className={`avatar avatar-small tone-${(progress.data.child.id % 7) + 1}`} aria-hidden="true">{progress.data.child.name[0].toUpperCase()}</span>
          {progress.data.child.name}
          {children?.length > 1 && (
            <Link className="btn btn-quiet change-child" to={`/pilih/${page === "permainan" || inGame ? "permainan" : page === "perkembangan" || inProgress ? "perkembangan" : "belajar"}`}>
              Ganti anak
            </Link>
          )}
        </p>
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

// Alamat di browser selalu "/"; halaman yang dibuka disimpan di memori (lihat hiddenAddress.js).
export const router = createHiddenAddressRouter([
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
              { path: "/kurikulum", element: <Curriculum /> },
              { path: "/pilih/:target", element: <ChoosePlayer /> },
              {
                path: "/anak/:childId",
                element: <ChildArea />,
                children: [
                  { index: true, element: <Portal /> },
                  { path: "membaca", element: <Learn /> },
                  { path: "aritmatika", element: <Arithmetic /> },
                  { path: "aritmatika/:topic", element: <ArithmeticTopic /> },
                  { path: "aritmatika/:topic/:number", element: <ArithmeticStage /> },
                  { path: "permainan", element: <Games /> },
                  { path: "permainan/:game", element: <GameLevels /> },
                  { path: "kelas/:grade", element: <Grade /> },
                  { path: "kelas/:grade/:subject", element: <SchoolSubject /> },
                  { path: "tahap/:number", element: <Stage /> },
                  { path: "perkembangan", element: <History /> },
                  { path: "perkembangan/aritmatika", element: <ArithmeticProgress /> },
                  { path: "perkembangan/kelas", element: <SchoolProgress /> },
                  { path: "perkembangan/permainan", element: <GamesProgress /> },
                  { path: "perkembangan/bahasa", element: <Language /> },
                  { path: "perkembangan/potensi", element: <Potential /> },
                  { path: "perkembangan/orang-tua", element: <ParentRole /> },
                  { path: "perkembangan/kalender", element: <Calendar /> },
                  { path: "data", element: <ChildData key="data" /> },
                ],
              },
            ],
          },
          // Layar penuh, tanpa menu, supaya anak fokus ke bacaan.
          { path: "/anak/:childId/tahap/:number/latihan/:lessonId", element: <Session key="latihan" kind="latihan" /> },
          { path: "/anak/:childId/tahap/:number/ujian", element: <Session key="ujian" kind="ujian" /> },
          { path: "/anak/:childId/aritmatika/:topic/:number/latihan", element: <ArithmeticSession key="hitung-latihan" kind="latihan" /> },
          { path: "/anak/:childId/aritmatika/:topic/:number/ujian", element: <ArithmeticSession key="hitung-ujian" kind="ujian" /> },
          { path: "/anak/:childId/kelas/:grade/:subject/:kind/:number", element: <SchoolSession /> },
          { path: "/anak/:childId/permainan/:game/:level", element: <GamePlay /> },
          { path: "/anak/:childId/main-bersama", element: <PlayTogether /> },
          { path: "/anak/:childId/ular-tangga", element: <SnakesLadders /> },
          { path: "/anak/:childId/catur", element: <Chess /> },
          { path: "/anak/:childId/ludo", element: <Ludo /> },
        ],
      },
      { path: "*", element: <NotFound /> },
    ],
  },
]);
