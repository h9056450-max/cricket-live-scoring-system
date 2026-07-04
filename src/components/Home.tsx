/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useCricket } from '../CricketContext';
import { MatchState, MatchStatus } from '../types';
import { 
  Play, Plus, Award, Calendar, ChevronRight, Trash2, 
  Clock, CheckCircle, LogOut, LayoutGrid, CalendarDays, BarChart4 
} from 'lucide-react';
import { motion } from 'motion/react';

export default function Home() {
  const { matches, deleteMatch, setActiveMatch, logout } = useCricket();
  const navigate = useNavigate();

  const activeGames = matches.filter(m => m.status === MatchStatus.LIVE);
  const completedGames = matches.filter(m => m.status === MatchStatus.COMPLETED);

  const handleResumeMatch = (match: MatchState) => {
    setActiveMatch(match);
    navigate(`/live/${match.id}`);
  };

  const handleViewSummary = (match: MatchState) => {
    setActiveMatch(match);
    navigate(`/summary/${match.id}`);
  };

  return (
    <div id="home-page" className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      
      {/* Top Navbar */}
      <nav className="border-b border-slate-800 bg-slate-900/60 backdrop-blur-md sticky top-0 z-10 px-4 md:px-8 py-5 flex items-center justify-between shadow-lg">
        <div className="flex items-center gap-3">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-widest text-emerald-500 font-bold">Scoring Console</span>
            <h1 className="text-xl font-bold tracking-tight italic flex items-center gap-2 text-white">
              SCORER <span className="text-slate-500 text-xs not-italic font-medium">LIVE</span> PANEL
            </h1>
          </div>
        </div>
        <button
          id="btn-logout"
          onClick={logout}
          className="flex items-center gap-1.5 text-[10px] uppercase tracking-widest bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-400 hover:text-slate-200 transition-colors py-2 px-3.5 rounded-xl cursor-pointer font-bold"
        >
          <LogOut className="w-3.5 h-3.5 text-emerald-500" /> Sign Out
        </button>
      </nav>

      <main className="max-w-6xl mx-auto px-4 md:px-8 py-8 space-y-8">
        
        {/* Welcome Block */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-slate-900 border border-slate-800 rounded-2xl p-6 md:p-8 shadow-xl relative overflow-hidden">
          <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-48 h-48 bg-emerald-500/5 rounded-full blur-3xl"></div>
          <div className="space-y-1.5 relative z-10">
            <span className="text-[9px] uppercase tracking-widest text-emerald-500 font-bold font-mono">Terminal Engine</span>
            <h1 className="text-2xl font-black italic tracking-tight text-white uppercase">Cricket Scoring Terminal</h1>
            <p className="text-slate-400 text-xs max-w-xl">Create and record live matches, track ball-by-ball events, batsman strike rates, and bowler history statistics in real time.</p>
          </div>
          <button
            id="btn-start-new-match"
            onClick={() => navigate('/create')}
            className="flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-750 border border-slate-700 text-white font-bold text-xs uppercase tracking-widest py-3.5 px-6 rounded-xl transition-all shadow-lg shrink-0 cursor-pointer relative z-10"
          >
            <Plus className="w-4 h-4 text-emerald-400" /> Start New Match
          </button>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-1 shadow-sm">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Matches Scoreboarded</span>
            <div className="text-3xl font-black font-mono text-white italic">{matches.length}</div>
            <p className="text-[9px] text-slate-500 font-mono uppercase tracking-wider">Total games registered</p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-1 shadow-sm">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Active Scoring Sessions</span>
            <div className="text-3xl font-black font-mono text-amber-400 flex items-center gap-2 italic">
              {activeGames.length}
            </div>
            <p className="text-[9px] text-slate-500 font-mono uppercase tracking-wider">Live games awaiting finalization</p>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-1 shadow-sm">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Completed Match Logs</span>
            <div className="text-3xl font-black font-mono text-teal-400 flex items-center gap-2 italic">
              {completedGames.length}
            </div>
            <p className="text-[9px] text-slate-500 font-mono uppercase tracking-wider">Archived completed scorecards</p>
          </div>
        </div>

        {/* Matches Section */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <LayoutGrid className="w-4 h-4 text-emerald-500" />
            <h2 className="text-sm font-bold uppercase tracking-widest text-slate-400">Recent Scored Matches</h2>
          </div>

          {matches.length === 0 ? (
            <div className="text-center py-16 border border-dashed border-slate-800 rounded-2xl bg-slate-900/20 space-y-3">
              <div className="w-12 h-12 bg-slate-900 border border-slate-800 rounded-xl flex items-center justify-center mx-auto">
                <CalendarDays className="w-5 h-5 text-slate-600" />
              </div>
              <p className="text-sm text-slate-400">No scored matches in database yet.</p>
              <button
                id="btn-create-first-match"
                onClick={() => navigate('/create')}
                className="text-xs text-emerald-400 hover:text-emerald-300 font-medium transition-colors cursor-pointer"
              >
                Create your first match setup &rarr;
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {matches.map((match) => (
                <motion.div
                  key={match.id}
                  layoutId={match.id}
                  className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4 hover:border-slate-700 transition-all flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    {/* Status Header */}
                    <div className="flex justify-between items-center">
                      <span className="text-[9px] text-slate-500 font-mono flex items-center gap-1.5 uppercase font-bold">
                        <Calendar className="w-3.5 h-3.5 text-slate-500" /> 
                        {new Date(parseInt(match.id.split('_')[1])).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                      </span>
                      <span className={`text-[10px] px-2.5 py-0.5 rounded font-mono uppercase font-black tracking-wider ${
                        match.status === MatchStatus.LIVE 
                          ? 'bg-amber-500/10 text-amber-400 border border-amber-500/25' 
                          : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/25'
                      }`}>
                        {match.status}
                      </span>
                    </div>

                    {/* Match Score Display */}
                    <div className="space-y-2 pt-1">
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-sm tracking-tight text-white uppercase italic">
                          {match.settings.team1Name}
                        </span>
                        <span className="font-mono text-sm font-bold text-slate-300">
                          {match.innings1.runs}/{match.innings1.wickets}
                          <span className="text-xs text-slate-500 font-normal ml-1">
                            ({Math.floor(match.innings1.ballsBowled / 6)}.{match.innings1.ballsBowled % 6} ov)
                          </span>
                        </span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-sm tracking-tight text-white uppercase italic">
                          {match.settings.team2Name}
                        </span>
                        <span className="font-mono text-sm font-bold text-slate-300">
                          {match.innings2 
                            ? `${match.innings2.runs}/${match.innings2.wickets}` 
                            : 'Yet to bat'}
                          {match.innings2 && (
                            <span className="text-xs text-slate-500 font-normal ml-1">
                              ({Math.floor(match.innings2.ballsBowled / 6)}.{match.innings2.ballsBowled % 6} ov)
                            </span>
                          )}
                        </span>
                      </div>
                    </div>

                    {/* Result or Target description */}
                    <div className="pt-2 border-t border-slate-800/60">
                      {match.status === MatchStatus.COMPLETED ? (
                        <p className="text-xs text-emerald-400 font-medium flex items-center gap-1">
                          <Award className="w-4 h-4 text-amber-500" />
                          <span>{match.winner} {match.marginOfVictory}</span>
                        </p>
                      ) : (
                        <p className="text-xs text-slate-400 uppercase tracking-wider font-semibold text-[10px] text-amber-500">
                          Live Scoring: {match.currentInningsIndex === 1 ? '1st' : '2nd'} Innings in progress
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-800/40">
                    <button
                      id={`btn-delete-match-${match.id}`}
                      onClick={() => {
                        if (confirm('Are you sure you want to delete this match record? This is irreversible.')) {
                          deleteMatch(match.id);
                        }
                      }}
                      className="p-2 rounded-xl bg-slate-950 hover:bg-red-950/40 border border-slate-850 text-slate-500 hover:text-red-400 hover:border-red-900/40 transition-all cursor-pointer shrink-0"
                      title="Delete Match"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>

                    {match.status === MatchStatus.LIVE ? (
                      <button
                        id={`btn-resume-match-${match.id}`}
                        onClick={() => handleResumeMatch(match)}
                        className="flex-1 bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px] uppercase tracking-wider py-2.5 px-3.5 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors shadow-sm"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" /> Resume Scoring <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        id={`btn-view-summary-${match.id}`}
                        onClick={() => handleViewSummary(match)}
                        className="flex-1 bg-slate-850 hover:bg-slate-850/80 text-slate-200 border border-slate-750 font-bold text-[11px] uppercase tracking-wider py-2.5 px-3.5 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        View Full Scorecard &rarr;
                      </button>
                    )}
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>

      </main>
    </div>
  );
}
