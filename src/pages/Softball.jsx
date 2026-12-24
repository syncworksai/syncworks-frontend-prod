import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Expand, House, Minimize } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { mountDerby } from "../games/derby.mjs";
import "./Softball.css";

export default function Softball() {
  const game = useRef(null);
  const page = useRef(null);
  const [full, setFull] = useState(false);
  const { user } = useAuth();
  useEffect(() => mountDerby(game.current, user?.id), [user?.id]);

  useEffect(() => {
    if (!full) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const changed = () => {
      if (!document.fullscreenElement) setFull(false);
    };
    const key = event => {
      if (event.key === "Escape" && !page.current.querySelector("dialog[open]")) setFull(false);
    };
    document.addEventListener("fullscreenchange", changed);
    document.addEventListener("keydown", key);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("fullscreenchange", changed);
      document.removeEventListener("keydown", key);
    };
  }, [full]);

  async function toggle() {
    const node = page.current;
    setFull(!full);
    try {
      if (full && document.fullscreenElement === node) await document.exitFullscreen();
      else if (!full && document.fullscreenEnabled) await node.requestFullscreen();
    } catch { /* The fixed viewport layout also works without the native API. */ }
  }

  return <main ref={page} className={full ? "sb-page sb-full" : "sb-page"}>
    <div className="sb-frame">
      <div className="sb-top">
        <div className="sb-links">
          <Link to="/customer" aria-label="SyncWorks Home"><House size={17} aria-hidden="true"/>Home</Link>
          <Link to="/customer/games">Games</Link>
        </div>
        <strong>Softball</strong>
        <button type="button" onClick={toggle} aria-pressed={full} aria-label={full ? "Exit full screen" : "Full screen"}>
          {full ? <Minimize size={16}/> : <Expand size={16}/>}
          <span>{full ? "Exit" : "Full screen"}</span>
        </button>
      </div>
      <div ref={game} className="sb-game" />
    </div>
  </main>;
}
