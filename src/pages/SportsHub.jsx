import "./PersonalSocialMobile.css";
import SoftballGroups from "./SoftballGroups";
import React, { useEffect, useMemo, useState } from "react";
import MySports from "./MySports";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, ChevronRight, Loader2, Plus, ShieldCheck, Trophy, Users } from "lucide-react";

import ModeBar from "../components/ModeBar";
import SportsLeagueManager from "../components/sports/SportsLeagueManager";
import { useAuth } from "../auth/AuthContext";
import { getGroups, getMemberships } from "../api/social";
import { getSportsOrganizationMemberships, getSportsTeams } from "../api/sports";

const list = (value) => (Array.isArray(value) ? value : []);
const cx = (...values) => values.filter(Boolean).join(" ");
const errorText = (error) => error?.response?.data?.detail || error?.message || "Something went wrong.";

export default function SportsHub(props) {
  const { user } = useAuth();
  return <AccountSports key={user?.id} {...props} />;
}

function AccountSports({softball=false}) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const userId = Number(user?.id || 0);
  const [groups, setGroups] = useState([]);
  const [memberships, setMemberships] = useState([]);
  const [sportsTeams, setSportsTeams] = useState([]);
  const [organizationMemberships, setOrganizationMemberships] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      setError("");
      try {
        const [groupRows, membershipRows, teamRows, organizationRows] = await Promise.all([
          getGroups(),
          getMemberships(),
          getSportsTeams(),
          getSportsOrganizationMemberships().catch(() => []),
        ]);
        if (!alive) return;
        setGroups(list(groupRows));
        setMemberships(list(membershipRows));
        setSportsTeams(list(teamRows));
        setOrganizationMemberships(list(organizationRows));
      } catch (err) {
        if (alive) setError(errorText(err));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [userId]);

  const activeGroupIds = useMemo(
    () => new Set(memberships.filter((row) => Number(row.user) === userId && row.status === "ACTIVE").map((row) => Number(row.group))),
    [memberships, userId],
  );
  const teamGroups = groups.filter((group) => group.kind === "TEAM" && (activeGroupIds.has(Number(group.id)) || Number(group.created_by) === userId));
  const sportsByGroup = new Map(sportsTeams.map((team) => [Number(team.group), team]));
  const commissionerMembership = organizationMemberships.find((row) => row.status === "ACTIVE" && ["COMMISSIONER", "ADMIN"].includes(row.role));

  if (softball) return <SoftballGroups key={userId} groups={teamGroups.filter(g=>!sportsByGroup.get(Number(g.id))?.sport || sportsByGroup.get(Number(g.id)).sport==="SOFTBALL")} loading={loading} error={error} />;
  if (params.get("view") !== "clubs") {
    const clubs = teamGroups.flatMap(group => {
      const team = sportsByGroup.get(Number(group.id));
      return team?.sport === "SOFTBALL" ? [{group, team}] : [];
    });
    return <div data-simple-sports-hub="true" className="min-h-screen bg-black text-white">
      <ModeBar title="SYNCSPORTS" subtitle="My Sports" />
      <MySports key={userId} clubs={clubs} loading={loading} error={error} />
    </div>;
  }
  return (
    <div data-simple-sports-hub="true" className="min-h-screen bg-[#02060c] pb-28 text-slate-100">
      <ModeBar title="Teams & Clubs" subtitle="SyncWorks Social" />
      <main className="mx-auto max-w-6xl space-y-4 px-3 py-4 sm:px-5">
        <button className="sw-sports-hub-link mr-2" onClick={() => navigate("/connect/sports")}>My Sports</button>
        <button type="button" onClick={() => navigate("/connect")} className="sw-sports-hub-link min-h-11 rounded-2xl border border-white/10 bg-white/[.04] px-4 text-sm font-black"><ArrowLeft className="mr-2 inline h-4 w-4" />Back to Social</button>
        <button type="button" onClick={()=>navigate("/connect/softball")} className="sw-sports-hub-link ml-2 min-h-11 rounded-2xl bg-lime-300 px-4 text-sm font-black text-black">Softball groups</button>

        <section className="sw-sports-hub-intro overflow-hidden rounded-[2rem] border border-cyan-400/20 bg-[radial-gradient(circle_at_85%_5%,rgba(34,211,238,.18),transparent_34%),radial-gradient(circle_at_10%_105%,rgba(139,92,246,.16),transparent_35%),#07111f] p-5 sm:p-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1 text-[10px] font-black uppercase tracking-[.15em] text-cyan-100"><Trophy className="h-4 w-4 text-amber-300" />Competition tools inside Social</div>
          <h1 className="mt-4 max-w-3xl text-3xl font-black sm:text-5xl">Softball clubs, leagues, game day and stats.</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">Your club starts as a SyncWorks Social group. Team tools add lineups, schedules, live scoring, leagues and analytics without creating a separate sports identity.</p>
          {commissionerMembership ? <button type="button" onClick={() => navigate("/connect/sports/commissioner/" + commissionerMembership.organization)} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl border border-amber-300/25 bg-amber-300/10 px-3 text-[10px] font-black text-amber-100"><ShieldCheck className="h-4 w-4" />Commissioner Command Center</button> : null}
        </section>

        {error ? <div className="rounded-2xl border border-rose-400/20 bg-rose-400/10 p-3 text-sm text-rose-100">{error}</div> : null}

        {loading ? (
          <div className="grid min-h-56 place-items-center"><Loader2 className="h-8 w-8 animate-spin text-cyan-300" /></div>
        ) : (
          <>
            <SportsLeagueManager sportsTeams={sportsTeams} />

            <section className="sw-sports-hub-clubs rounded-[1.65rem] border border-white/10 bg-[#07111f] p-4 sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div><h2 className="font-black text-white">Teams & clubs in Social</h2><p className="mt-1 text-sm text-slate-400">Choose one of your Social Team groups to open or set up its softball club tools.</p></div>
                <Users className="h-5 w-5 text-cyan-300" />
              </div>
              <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {teamGroups.map((group) => {
                  const sports = sportsByGroup.get(Number(group.id));
                  return (
                    <button
                      type="button"
                      key={group.id}
                      onClick={() => navigate(`/connect/groups/${group.id}/sports`)}
                      className={cx("rounded-2xl border p-4 text-left transition", sports ? "border-cyan-400/20 bg-cyan-400/[.05]" : "border-white/10 bg-white/[.025]")}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div><b className="text-white">{group.name}</b><div className="mt-1 text-xs text-slate-500">{group.member_count || 0} Social members</div></div>
                        <span className={cx("rounded-full px-2 py-1 text-[9px] font-black uppercase", sports ? "bg-emerald-300/15 text-emerald-100" : "bg-white/[.06] text-slate-400")}>{sports ? sports.sport : "Set up"}</span>
                      </div>
                      <div className="mt-5 flex items-center justify-between text-xs font-black text-cyan-100"><span>{sports ? "Open club dashboard" : "Set up softball club"}</span><ChevronRight className="h-4 w-4" /></div>
                    </button>
                  );
                })}
              </div>
              {!teamGroups.length ? (
                <div className="mt-4 rounded-2xl border border-dashed border-white/10 p-6 text-center">
                  <Plus className="mx-auto h-6 w-6 text-slate-500" />
                  <b className="mt-3 block text-white">Create a Team group first</b>
                  <p className="mt-1 text-sm text-slate-500">Go back to Social → Groups → Create and choose Team. Then you can add softball club tools to that Social group.</p>
                  <button className="sw-sports-hub-link mr-2" onClick={() => navigate("/connect/sports")}>My Sports</button>
        <button type="button" onClick={() => navigate("/connect")} className="mt-4 min-h-11 rounded-2xl bg-cyan-300 px-4 text-sm font-black text-slate-950">Open Social Groups</button>
                </div>
              ) : null}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
