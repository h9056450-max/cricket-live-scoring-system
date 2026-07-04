/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useCricket } from '../CricketContext';
import { getOversString, calculateStrikeRate, calculateEconomy } from '../utils/cricketHelpers';
import { Trophy, Calendar, Award, ChevronRight, RefreshCw, Star, Info, ArrowLeft } from 'lucide-react';
import { motion } from 'motion/react';
import { BatsmanStats, BowlerStats } from '../types';

export default function MatchSummary() {
  const { matchId } = useParams<{ matchId: string }>();
  const { matches } = useCricket();
  const navigate = useNavigate();

  // Find match from central database to survive page refreshes
  const match = useMemo(() => {
    return matches.find(m => m.id === matchId);
  }, [matches, matchId]);

  // Tab state: view 1st Innings or 2nd Innings scorecard
  const [activeTab, setActiveTab] = useState<'i1' | 'i2'>('i1');

  if (!match) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-4 gap-4">
        <p className="text-sm text-slate-400">Match scorecard not found or has been deleted.</p>
        <button
          onClick={() => navigate('/')}
          className="text-xs bg-slate-900 border border-slate-850 py-2 px-4 rounded-xl text-emerald-400"
        >
          Return Home
        </button>
      </div>
    );
  }

  const innings = activeTab === 'i1' ? match.innings1 : match.innings2;

  // Render stats tables
  const batsmanList: BatsmanStats[] = innings ? Object.values(innings.batsmen) : [];
  const bowlerList: BowlerStats[] = innings ? Object.values(innings.bowlers) : [];

  // Filter batsmen who actually batted (or we can show all, but showing who faced balls or got out is standard)
  const battedBatsmen = batsmanList.filter(b => b.balls > 0 || b.isOut);
  const dnbBatsmen = batsmanList.filter(b => b.balls === 0 && !b.isOut);

  // Filter bowlers who actually bowled
  const activeBowlers = bowlerList.filter(b => b.ballsBowled > 0);

  return (
    <div id="match-summary-page" className="min-h-screen bg-slate-950 text-slate-100 font-sans p-4 md:p-8 space-y-6">
      
      {/* Navbar/Header */}
      <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            id="btn-summary-back"
            onClick={() => navigate('/')}
            className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <span className="text-[10px] uppercase tracking-widest text-emerald-500 font-bold">MATCH SCORECARD LEDGER</span>
            <h1 className="text-xl font-bold flex items-center gap-2 italic uppercase text-white">
              {match.settings.team1Name} <span className="text-slate-500 text-xs not-italic font-medium">vs</span> {match.settings.team2Name}
            </h1>
          </div>
        </div>
        <div className="text-right">
          <span className="text-[10px] text-slate-400 font-mono font-bold block uppercase tracking-widest text-emerald-500">COMPLETED</span>
          <span className="text-xs text-slate-500 uppercase tracking-wider font-bold">
            {match.settings.overs} OVERS LIMIT
          </span>
        </div>
      </div>

      {/* WINNER CHAMPION CARDS */}
      <motion.div 
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-5xl mx-auto bg-slate-900 border border-slate-800 rounded-2xl p-6 md:p-8 shadow-2xl relative overflow-hidden"
      >
        <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-48 h-48 bg-emerald-500/5 rounded-full blur-3xl"></div>
        
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative z-10">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-amber-500/10 rounded-lg flex items-center justify-center border border-amber-500/20 shadow-md">
                <Trophy className="w-4 h-4 text-amber-400" />
              </div>
              <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400">Match Verdict Summary</h2>
            </div>
            
            <div className="space-y-1">
              <p className="text-3xl font-black text-white italic uppercase tracking-tight">
                {match.winner} <span className="text-emerald-400 font-black">{match.marginOfVictory}</span>
              </p>
              <p className="text-[11px] text-slate-400 uppercase tracking-wider font-mono">
                1st Innings: {match.innings1.runs}/{match.innings1.wickets} ({getOversString(match.innings1.ballsBowled)} ov) &bull; 
                2nd Innings: {match.innings2 ? `${match.innings2.runs}/${match.innings2.wickets} (${getOversString(match.innings2.ballsBowled)} ov)` : 'DNB'}
              </p>
            </div>
          </div>

          {/* Player of match details */}
          {match.playerOfTheMatch && (
            <div className="bg-slate-950 border border-slate-850 rounded-xl p-4 flex items-center gap-3 shrink-0">
              <div className="w-10 h-10 bg-slate-900 border border-slate-800 rounded-lg flex items-center justify-center">
                <Award className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <span className="text-[10px] text-slate-500 font-bold uppercase block tracking-widest">Player of the Match</span>
                <span className="text-sm font-black text-emerald-300 uppercase italic">{match.playerOfTheMatch}</span>
              </div>
            </div>
          )}
        </div>
      </motion.div>

      {/* Innings Selector Tabs */}
      <div className="max-w-5xl mx-auto flex border-b border-slate-800 gap-1 pt-2">
        <button
          id="btn-tab-innings-1"
          onClick={() => setActiveTab('i1')}
          className={`px-5 py-3 text-[10px] font-black uppercase tracking-widest border-b-2 transition-all cursor-pointer ${
            activeTab === 'i1' 
              ? 'border-emerald-500 text-emerald-400 bg-slate-900/40' 
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          {match.innings1.battingTeam} Innings
        </button>
        {match.innings2 && (
          <button
            id="btn-tab-innings-2"
            onClick={() => setActiveTab('i2')}
            className={`px-5 py-3 text-[10px] font-black uppercase tracking-widest border-b-2 transition-all cursor-pointer ${
              activeTab === 'i2' 
                ? 'border-emerald-500 text-emerald-400 bg-slate-900/40' 
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {match.innings2.battingTeam} Innings
          </button>
        )}
      </div>

      {/* Dynamic Tab Contents */}
      {innings ? (
        <div className="max-w-5xl mx-auto space-y-6">
          
          {/* Innings High-level recap */}
          <div className="flex justify-between items-center bg-slate-900/30 p-4 border border-slate-900 rounded-xl">
            <div className="space-y-0.5">
              <span className="text-xs text-slate-400">Total Innings Runs</span>
              <div className="text-xl font-bold font-mono text-emerald-400">
                {innings.runs} / {innings.wickets} <span className="text-xs text-slate-400 font-normal">({getOversString(innings.ballsBowled)} Overs)</span>
              </div>
            </div>
            <div className="text-right space-y-0.5">
              <span className="text-xs text-slate-400">Extras</span>
              <div className="text-sm font-semibold font-mono text-slate-200">
                {innings.extras.total} <span className="text-[10px] text-slate-500 font-sans font-normal">(Wd {innings.extras.wide}, Nb {innings.extras.noBall}, B {innings.extras.bye}, Lb {innings.extras.legBye})</span>
              </div>
            </div>
          </div>

          {/* BATTING SCORECARD */}
          <div className="bg-slate-900/30 border border-slate-900 rounded-2xl p-5 md:p-6 space-y-4">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400 block border-b border-slate-900 pb-1.5">Batting Scorecard</span>
            
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="text-slate-500 border-b border-slate-900/60 pb-2">
                    <th className="py-2.5 font-semibold">Batsman</th>
                    <th className="py-2.5 font-semibold">Dismissal</th>
                    <th className="py-2.5 font-semibold text-center w-14">Runs</th>
                    <th className="py-2.5 font-semibold text-center w-14">Balls</th>
                    <th className="py-2.5 font-semibold text-center w-12">4s</th>
                    <th className="py-2.5 font-semibold text-center w-12">6s</th>
                    <th className="py-2.5 font-semibold text-right w-16">S/R</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/40 font-mono text-slate-300">
                  {battedBatsmen.map((b) => (
                    <tr key={b.playerId} className="hover:bg-slate-900/20">
                      <td className="py-3 font-sans font-semibold text-slate-200">{b.name}</td>
                      <td className="py-3 text-xs text-slate-500 italic font-sans">{b.isOut ? (b.howOut || 'Out') : 'Not Out'}</td>
                      <td className="py-3 text-center text-sm font-bold text-white">{b.runs}</td>
                      <td className="py-3 text-center text-slate-400">{b.balls}</td>
                      <td className="py-3 text-center text-slate-500">{b.fours}</td>
                      <td className="py-3 text-center text-slate-500">{b.sixes}</td>
                      <td className="py-3 text-right text-emerald-400">{b.strikeRate.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Did not bat players list */}
            {dnbBatsmen.length > 0 && (
              <div className="pt-2 text-xs text-slate-500 flex gap-2">
                <span className="font-semibold text-slate-400">Did Not Bat:</span>
                <span>{dnbBatsmen.map(b => b.name).join(', ')}</span>
              </div>
            )}
          </div>

          {/* BOWLING SCORECARD */}
          <div className="bg-slate-900/30 border border-slate-900 rounded-2xl p-5 md:p-6 space-y-4">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400 block border-b border-slate-900 pb-1.5">Bowling Scorecard</span>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="text-slate-500 border-b border-slate-900/60 pb-2">
                    <th className="py-2.5 font-semibold">Bowler</th>
                    <th className="py-2.5 font-semibold text-center w-16">Overs</th>
                    <th className="py-2.5 font-semibold text-center w-14">Maidens</th>
                    <th className="py-2.5 font-semibold text-center w-14">Runs</th>
                    <th className="py-2.5 font-semibold text-center w-14">Wickets</th>
                    <th className="py-2.5 font-semibold text-right w-16">Economy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/40 font-mono text-slate-300">
                  {activeBowlers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-4 text-center text-slate-500 italic font-sans">No bowler deliveries logged for this innings.</td>
                    </tr>
                  ) : (
                    activeBowlers.map((b) => (
                      <tr key={b.playerId} className="hover:bg-slate-900/20">
                        <td className="py-3 font-sans font-semibold text-slate-200">{b.name}</td>
                        <td className="py-3 text-center text-slate-200">{getOversString(b.ballsBowled)}</td>
                        <td className="py-3 text-center text-slate-400">{b.maidens}</td>
                        <td className="py-3 text-center text-red-400/80">{b.runs}</td>
                        <td className="py-3 text-center text-emerald-400 font-bold">{b.wickets}</td>
                        <td className="py-3 text-right text-slate-400">{calculateEconomy(b.runs, b.ballsBowled).toFixed(2)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* FALL OF WICKETS CHRONOLOGY */}
          <div className="bg-slate-900/30 border border-slate-900 rounded-2xl p-5 md:p-6 space-y-4">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-400 block border-b border-slate-900 pb-1.5">Fall of Wickets ledger</span>
            
            {innings.fallOfWickets.length === 0 ? (
              <p className="text-xs text-slate-500 italic py-2">No wickets fell during this innings.</p>
            ) : (
              <div className="flex flex-wrap gap-3">
                {innings.fallOfWickets.map((fow) => (
                  <div key={fow.wickets} className="bg-slate-950/60 border border-slate-900 py-2.5 px-3.5 rounded-xl text-xs font-mono flex items-center gap-2">
                    <span className="text-red-400 font-bold">{fow.wickets}-{fow.runs}</span>
                    <span className="text-slate-500">({fow.batsmanName}, {fow.over} ov)</span>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      ) : null}

      {/* FOOTER ACTIONS BAR */}
      <div className="max-w-5xl mx-auto flex flex-col sm:flex-row gap-3 pt-6 border-t border-slate-900 justify-end">
        <button
          id="btn-return-home-final"
          onClick={() => navigate('/')}
          className="bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 font-medium text-xs py-3 px-5 rounded-xl cursor-pointer transition-colors text-center"
        >
          Return to Dashboard Home
        </button>
        <button
          id="btn-score-another-match"
          onClick={() => navigate('/create')}
          className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs py-3 px-6 rounded-xl cursor-pointer transition-all shadow-lg text-center"
        >
          Score Another Match
        </button>
      </div>

    </div>
  );
}
