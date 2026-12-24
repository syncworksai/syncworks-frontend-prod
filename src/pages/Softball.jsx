import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { mountDerby } from "../games/derby.mjs";
import "./Softball.css";

export default function Softball() {
  const game = useRef(null);
  useEffect(() => mountDerby(game.current), []);
  return <main className="sb-page">
    <div className="sb-frame">
      <header><Link to="/customer/games">‹ Games</Link><strong>Softball</strong><small>DEMO</small></header>
      <div ref={game} className="sb-game" />
    </div>
  </main>;
}
