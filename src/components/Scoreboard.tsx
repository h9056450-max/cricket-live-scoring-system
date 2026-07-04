/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCricket } from '../CricketContext';
import { WicketType, MatchStatus, Player } from '../types';
import { 
  getOversString, calculateStrikeRate, calculateEconomy, 
  calculateRunRate, calculateRequiredRunRate 
} from '../utils/cricketHelpers';
import { 
  Undo2, RefreshCw, Calendar, ArrowRight, UserPlus, 
  AlertTriangle, Flame, Shield, HelpCircle, Trophy, Award, MessageSquare 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function Scoreboard() {
  const { 
    activeMatch, historyStack, scoreBall, undoLastBall, 
    selectNextBatsman, selectNewBowler, completeInnings, completeMatch 
  } = useCricket();
  const navigate = useNavigate();

  // Redirect to home if no active match loaded
  React.useEffect(() => {
    if (!activeMatch) {
      navigate('/');
    }
  }, [activeMatch, navigate]);

  if (!activeMatch) return null;

  const currentInnings = activeMatch.currentInningsIndex === 1 
    ? activeMatch.innings1 
    : activeMatch.innings2!;

  const striker = currentInnings.batsmen[currentInnings.currentBatsman1Id];
  const nonStriker = currentInnings.batsmen[currentInnings.currentBatsman2Id];
  const bowler = currentInnings.bowlers[currentInnings.currentBowlerId];

  // Scoring controls UI state
  const [extraMode, setExtraMode] = useState<'none' | 'wide' | 'no_ball' | 'bye' | 'leg_bye'>('none');
  const [showWicketModal, setShowWicketModal] = useState(false);
  const [showInningsEndModal, setShowInningsEndModal] = useState(false);
  const [showMatchEndModal, setShowMatchEndModal] = useState(false);

  // Wicket Form State
  const [wicketType, setWicketType] = useState<WicketType>(WicketType.BOWLED);
  const [fielderName, setFielderName] = useState('');
  const [runOutPlayerId, setRunOutPlayerId] = useState('');
  const [runOutRuns, setRunOutRuns] = useState(0);

  // Player of match state
  const [pomName, setPomName] = useState('');

  // Active batsman selector helper
  const isAwaitingBatsman = !currentInnings.currentBatsman1Id || !currentInnings.currentBatsman2Id;
  const isAwaitingBowler = !currentInnings.currentBowlerId && currentInnings.ballsBowled < activeMatch.settings.overs * 6;

  // 1. Calculate Partnership runs
  const currentPartnership = useMemo(() => {
    if (currentInnings.balls.length === 0) return 0;
    
    // Find index of the most recent wicket
    let lastWicketIndex = -1;
    for (let i = currentInnings.balls.length - 1; i >= 0; i--) {
      if (currentInnings.balls[i].isWicket) {
        lastWicketIndex = i;
        break;
      }
    }

    let sum = 0;
    const startIndex = lastWicketIndex === -1 ? 0 : lastWicketIndex + 1;
    for (let i = startIndex; i < currentInnings.balls.length; i++) {
      const b = currentInnings.balls[i];
      // Sum runs off the bat + extras that add to the team total
      sum += b.runs + b.extrasRuns;
      if (b.extrasType === 'wide') sum += 1;
      if (b.extrasType === 'no_ball') sum += 1;
    }
    return sum;
  }, [currentInnings.balls]);

  // 2. Identify remaining Batsmen (who haven't batted yet and aren't at the crease)
  const remainingBatsmen = useMemo(() => {
    const battingPlayers = currentInnings.battingTeam === activeMatch.settings.team1Name 
      ? activeMatch.settings.team1Players 
      : activeMatch.settings.team2Players;

    return battingPlayers.filter(p => {
      const stats = currentInnings.batsmen[p.id];
      const isAtCrease = p.id === currentInnings.currentBatsman1Id || p.id === currentInnings.currentBatsman2Id;
      const alreadyOut = stats?.isOut;
      return !isAtCrease && !alreadyOut;
    });
  }, [currentInnings, activeMatch.settings]);

  // 3. Identify eligible Bowlers (all bowling team players except the immediate previous over's bowler)
  const eligibleBowlers = useMemo(() => {
    const bowlingPlayers = currentInnings.bowlingTeam === activeMatch.settings.team1Name 
      ? activeMatch.settings.team1Players 
      : activeMatch.settings.team2Players;

    // Find who bowled the previous over
    let lastBowlerId = '';
    if (currentInnings.balls.length > 0) {
      // Find the last ball of the previous over
      const currentBallIndex = currentInnings.balls.length;
      // An over ends at 6, 12, 18 legal deliveries. We check if balls completed is a multiple of 6
      // and we find the bowler of that over to disallow them.
      const lastLegalBall = currentInnings.balls[currentInnings.balls.length - 1];
      lastBowlerId = lastLegalBall.bowlerId;
    }

    return bowlingPlayers.filter(p => p.id !== lastBowlerId);
  }, [currentInnings, activeMatch.settings]);

  // 4. Calculate core match statistics
  const currentCRR = calculateRunRate(currentInnings.runs, currentInnings.ballsBowled);
  const ballsRemaining = Math.max(0, (activeMatch.settings.overs * 6) - currentInnings.ballsBowled);
  
  const targetScore = activeMatch.currentInningsIndex === 2 
    ? activeMatch.innings1.runs + 1 
    : null;

  const currentRRR = targetScore !== null 
    ? calculateRequiredRunRate(targetScore, currentInnings.runs, ballsRemaining) 
    : null;

  // Handlers for scoring legal runs
  const handleScoreRuns = (runs: number) => {
    scoreBall({
      runs,
      extrasRuns: 0,
      isWicket: false
    });
    setExtraMode('none');
  };

  // Handlers for scoring extras
  const handleScoreExtra = (runs: number) => {
    if (extraMode === 'wide') {
      scoreBall({
        runs: 0,
        extrasType: 'wide',
        extrasRuns: runs - 1, // runs specifies total penalty runs. e.g. Wide of 1 means 0 extra run, Wide of 2 means +1 run
        isWicket: false
      });
    } else if (extraMode === 'no_ball') {
      scoreBall({
        runs, // runs scored by batter off the bat
        extrasType: 'no_ball',
        extrasRuns: 0, // standard no ball overstep penalty is 1
        isWicket: false
      });
    } else if (extraMode === 'bye') {
      scoreBall({
        runs: 0,
        extrasType: 'bye',
        extrasRuns: runs,
        isWicket: false
      });
    } else if (extraMode === 'leg_bye') {
      scoreBall({
        runs: 0,
        extrasType: 'leg_bye',
        extrasRuns: runs,
        isWicket: false
      });
    }
    setExtraMode('none');
  };

  // Submit wicket event
  const handleSubmitWicket = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate
    if (wicketType === WicketType.CAUGHT && !fielderName.trim()) {
      alert('Please enter fielder name for catch.');
      return;
    }
    if (wicketType === WicketType.RUN_OUT && !runOutPlayerId) {
      alert('Please select which player was run out.');
      return;
    }

    scoreBall({
      runs: wicketType === WicketType.RUN_OUT ? runOutRuns : 0,
      isWicket: true,
      wicketType,
      fielderName: fielderName.trim(),
      runOutPlayerId: wicketType === WicketType.RUN_OUT ? runOutPlayerId : undefined,
      extrasRuns: 0
    });

    // Reset Form
    setShowWicketModal(false);
    setWicketType(WicketType.BOWLED);
    setFielderName('');
    setRunOutPlayerId('');
    setRunOutRuns(0);
  };

  // Complete Match Flow
  const handleCompleteMatchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pomName.trim()) {
      alert('Please select or specify a Player of the Match.');
      return;
    }
    completeMatch(pomName.trim());
    navigate(`/summary/${activeMatch.id}`);
  };

  const allPlayersList = useMemo(() => {
    return [...activeMatch.settings.team1Players, ...activeMatch.settings.team2Players];
  }, [activeMatch.settings]);

  // Strike rotate helper
  const handleManualRotateStrike = () => {
    if (!currentInnings.currentBatsman1Id || !currentInnings.currentBatsman2Id) return;
    scoreBall({
      runs: 1,
      extrasType: 'bye',
      extrasRuns: 0, // This is basically a mock leg-bye/strike swap with undo potential
      isWicket: false
    });
    // Add custom commentary
    currentInnings.commentaries.unshift({
      id: 'comm_rotate_' + Date.now(),
      overNum: getOversString(currentInnings.ballsBowled),
      event: 'info',
      description: `Scorer rotated strike manually.`,
      timestamp: new Date().toLocaleTimeString()
    });
  };

  return (
    <div id="scoreboard-page" className="min-h-screen bg-slate-950 text-slate-100 font-sans p-4 md:p-6 space-y-6">
      
      {/* Top Match Navbar info */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-slate-900 border border-slate-800 rounded-2xl px-5 py-4 shadow-md">
        <div className="flex items-center gap-3">
          <span className="text-[10px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 px-2.5 py-1 rounded font-mono font-bold uppercase tracking-wider">
            Innings {activeMatch.currentInningsIndex}
          </span>
          <span className="text-xs text-slate-300 font-bold uppercase tracking-wide">
            {activeMatch.settings.team1Name} <span className="text-slate-500 text-[10px] not-italic">VS</span> {activeMatch.settings.team2Name} &bull; <span className="font-mono text-emerald-400">{activeMatch.settings.overs} OVERS LIMIT</span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            id="btn-undo-ball"
            disabled={historyStack.length === 0}
            onClick={undoLastBall}
            className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest bg-slate-950 hover:bg-slate-900 disabled:opacity-30 border border-slate-800 rounded-xl px-3.5 py-2 cursor-pointer text-slate-400 hover:text-slate-200 transition-colors"
          >
            <Undo2 className="w-3.5 h-3.5 text-emerald-500" /> Undo last ball
          </button>
          <button
            id="btn-scoreboard-abort"
            onClick={() => navigate('/')}
            className="text-[10px] font-bold uppercase tracking-widest bg-slate-950 hover:bg-red-950/20 border border-red-900/30 text-red-400 rounded-xl px-3.5 py-2 cursor-pointer transition-colors"
          >
            Quit Scoring
          </button>
        </div>
      </div>

      {/* Main Score & Target Block */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        
        {/* Core Score Display (Left 2 cols) */}
        <div className="md:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-6 shadow-xl relative overflow-hidden">
          <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-32 h-32 bg-emerald-500/5 rounded-full blur-3xl"></div>
          
          <div className="flex justify-between items-start relative z-10">
            <div className="space-y-1">
              <span className="text-[10px] text-emerald-500 font-bold uppercase tracking-widest">{currentInnings.battingTeam} Batting</span>
              <div className="flex items-baseline gap-2">
                <span className="text-5xl font-black tracking-tighter font-mono text-white italic">{currentInnings.runs}</span>
                <span className="text-3xl font-black font-mono text-slate-500">/ {currentInnings.wickets}</span>
              </div>
            </div>

            <div className="text-right space-y-1">
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest block">Overs completed</span>
              <span className="text-3xl font-mono font-black text-white italic">{getOversString(currentInnings.ballsBowled)}</span>
              <span className="text-[10px] text-slate-500 font-mono block uppercase">Limit: {activeMatch.settings.overs}.0 ov</span>
            </div>
          </div>

          {/* Innings Target & Progress bar */}
          {targetScore && (
            <div className="bg-slate-950 border border-slate-850 rounded-xl p-4 flex flex-col justify-between gap-3 relative z-10">
              <div className="flex justify-between text-[11px] uppercase tracking-wider font-bold">
                <span className="text-emerald-400 flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-amber-500" /> Target: {targetScore} runs
                </span>
                <span className="text-slate-300">
                  Need {targetScore - currentInnings.runs} runs from {ballsRemaining} balls
                </span>
              </div>
              <div className="w-full h-1 bg-slate-900 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${Math.min(100, (currentInnings.runs / targetScore) * 100)}%` }}
                ></div>
              </div>
            </div>
          )}

          {/* Run Rates Stats Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-800/80 text-center relative z-10">
            <div className="space-y-0.5">
              <span className="text-[9px] text-slate-500 font-bold uppercase tracking-widest block">Current RR</span>
              <span className="text-base font-mono font-bold text-slate-200">{currentCRR.toFixed(2)}</span>
            </div>
            <div className="space-y-0.5">
              <span className="text-[9px] text-slate-500 font-bold uppercase tracking-widest block">Req Run Rate</span>
              <span className="text-base font-mono font-bold text-slate-200">
                {currentRRR !== null ? currentRRR.toFixed(2) : '-'}
              </span>
            </div>
            <div className="space-y-0.5">
              <span className="text-[9px] text-slate-500 font-bold uppercase tracking-widest block">Partnership</span>
              <span className="text-base font-mono font-bold text-emerald-400">{currentPartnership} runs</span>
            </div>
            <div className="space-y-0.5">
              <span className="text-[9px] text-slate-500 font-bold uppercase tracking-widest block">Balls Left</span>
              <span className="text-base font-mono font-bold text-amber-400">{ballsRemaining} / {activeMatch.settings.overs * 6}</span>
            </div>
          </div>
        </div>

        {/* Current Active Over History (Right 1 col) */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-4 shadow-xl">
          <div className="space-y-2">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest block">Current Over Tracker</span>
            
            {currentInnings.overHistory.length === 0 ? (
              <p className="text-xs text-slate-500 italic py-3 uppercase tracking-wider font-mono">Over starting...</p>
            ) : (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {currentInnings.overHistory.map((ball, idx) => {
                  let badgeColor = 'bg-slate-950 border-slate-850 text-slate-400';
                  if (ball === '4') badgeColor = 'bg-blue-950 text-blue-400 border-blue-900/50 font-bold';
                  else if (ball === '6') badgeColor = 'bg-emerald-950 text-emerald-400 border-emerald-900/50 font-bold';
                  else if (ball === 'W') badgeColor = 'bg-red-950 text-red-400 border-red-900/50 font-bold';
                  else if (ball.includes('Wd') || ball.includes('Nb')) badgeColor = 'bg-amber-950 text-amber-400 border-amber-900/50';

                  return (
                    <span 
                      key={idx} 
                      className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-mono border shadow-sm ${badgeColor}`}
                    >
                      {ball}
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-slate-800/80 space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Extras Breakdown</span>
            <div className="grid grid-cols-4 gap-1.5 text-center text-xs font-mono">
              <div className="bg-slate-950 p-2 rounded-xl border border-slate-855">
                <span className="text-[9px] text-slate-500 block uppercase font-sans font-bold">Wd</span>
                <span className="text-slate-300 font-bold">{currentInnings.extras.wide}</span>
              </div>
              <div className="bg-slate-950 p-2 rounded-xl border border-slate-855">
                <span className="text-[9px] text-slate-500 block uppercase font-sans font-bold">Nb</span>
                <span className="text-slate-300 font-bold">{currentInnings.extras.noBall}</span>
              </div>
              <div className="bg-slate-950 p-2 rounded-xl border border-slate-855">
                <span className="text-[9px] text-slate-500 block uppercase font-sans font-bold">By</span>
                <span className="text-slate-300 font-bold">{currentInnings.extras.bye}</span>
              </div>
              <div className="bg-slate-950 p-2 rounded-xl border border-slate-855">
                <span className="text-[9px] text-slate-500 block uppercase font-sans font-bold">Lb</span>
                <span className="text-slate-300 font-bold">{currentInnings.extras.legBye}</span>
              </div>
            </div>
            <div className="text-right text-[10px] text-slate-500 font-bold uppercase tracking-wider">
              Total Extras: <span className="font-mono text-emerald-400 font-bold">{currentInnings.extras.total}</span>
            </div>
          </div>
        </div>

      </div>

      {/* Batsmen & Bowlers Active stats cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        
        {/* Batsmen Box */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
          <div className="flex justify-between items-center border-b border-slate-800/80 pb-2">
            <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-500">Batting CREASE</span>
            <button
              id="btn-rotate-strike"
              onClick={handleManualRotateStrike}
              disabled={isAwaitingBatsman}
              className="text-[10px] font-bold uppercase tracking-widest text-emerald-400 hover:text-emerald-300 flex items-center gap-1 transition-colors bg-slate-950 px-3 py-1.5 rounded-xl border border-slate-800 disabled:opacity-25 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3 text-emerald-400" /> Swap Strike
            </button>
          </div>

          <div className="space-y-3">
            {/* Striker */}
            <div className={`p-3.5 rounded-xl border transition-all ${
              striker ? 'bg-slate-950 border-slate-850' : 'bg-slate-900/10 border-dashed border-slate-850'
            }`}>
              {striker ? (
                <div className="flex justify-between items-center">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
                      <span className="font-bold text-sm text-white uppercase tracking-tight">{striker.name}</span>
                      <span className="text-[9px] bg-emerald-500/15 text-emerald-400 border border-emerald-500/20 px-1.5 py-0.5 rounded font-bold uppercase tracking-wider ml-1">Striker*</span>
                    </div>
                    <div className="text-[10px] text-slate-500 font-mono uppercase">
                      Strike Rate: <span className="font-bold text-slate-400">{striker.strikeRate.toFixed(1)}</span>
                    </div>
                  </div>
                  
                  {/* Stats columns */}
                  <div className="flex gap-4 text-center font-mono text-sm">
                    <div className="w-10">
                      <span className="text-[9px] text-slate-500 font-sans font-bold block uppercase tracking-wider">Runs</span>
                      <span className="font-black text-emerald-400 italic text-base">{striker.runs}</span>
                    </div>
                    <div className="w-10">
                      <span className="text-[9px] text-slate-500 font-sans font-bold block uppercase tracking-wider">Balls</span>
                      <span className="text-slate-300 font-bold">{striker.balls}</span>
                    </div>
                    <div className="w-8">
                      <span className="text-[9px] text-slate-500 font-sans font-bold block uppercase tracking-wider">4s</span>
                      <span className="text-slate-400">{striker.fours}</span>
                    </div>
                    <div className="w-8">
                      <span className="text-[9px] text-slate-500 font-sans font-bold block uppercase tracking-wider">6s</span>
                      <span className="text-slate-400">{striker.sixes}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-4 text-xs text-slate-500 font-mono uppercase tracking-wider">
                  No Striker selected.
                </div>
              )}
            </div>

            {/* Non-Striker */}
            <div className={`p-3.5 rounded-xl border transition-all ${
              nonStriker ? 'bg-slate-950 border-slate-850' : 'bg-slate-900/10 border-dashed border-slate-850'
            }`}>
              {nonStriker ? (
                <div className="flex justify-between items-center">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 bg-slate-700 rounded-full"></span>
                      <span className="font-bold text-sm text-slate-300 uppercase tracking-tight">{nonStriker.name}</span>
                    </div>
                    <div className="text-[10px] text-slate-500 font-mono uppercase">
                      Strike Rate: <span className="font-bold text-slate-400">{nonStriker.strikeRate.toFixed(1)}</span>
                    </div>
                  </div>

                  {/* Stats columns */}
                  <div className="flex gap-4 text-center font-mono text-sm">
                    <div className="w-10">
                      <span className="text-[9px] text-slate-500 font-sans font-bold block uppercase tracking-wider">Runs</span>
                      <span className="font-black text-slate-200 italic text-base">{nonStriker.runs}</span>
                    </div>
                    <div className="w-10">
                      <span className="text-[9px] text-slate-500 font-sans font-bold block uppercase tracking-wider">Balls</span>
                      <span className="text-slate-400 font-bold">{nonStriker.balls}</span>
                    </div>
                    <div className="w-8">
                      <span className="text-[9px] text-slate-500 font-sans font-bold block uppercase tracking-wider">4s</span>
                      <span className="text-slate-500">{nonStriker.fours}</span>
                    </div>
                    <div className="w-8">
                      <span className="text-[9px] text-slate-500 font-sans font-bold block uppercase tracking-wider">6s</span>
                      <span className="text-slate-500">{nonStriker.sixes}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-4 text-xs text-slate-500 font-mono uppercase tracking-wider">
                  No Non-Striker selected.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bowler Box */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
          <div className="flex justify-between items-center border-b border-slate-800/80 pb-2">
            <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-500">BOWLING ATTACK</span>
            <span className="text-[9px] text-slate-500 font-mono uppercase tracking-widest font-bold">Live figures</span>
          </div>

          <div className={`p-4 rounded-xl border transition-all h-[122px] flex flex-col justify-center ${
            bowler ? 'bg-slate-950 border-slate-850' : 'bg-slate-900/10 border-dashed border-slate-850'
          }`}>
            {bowler ? (
              <div className="flex justify-between items-center">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5">
                    <Flame className="w-4 h-4 text-amber-500" />
                    <span className="font-bold text-sm text-white uppercase tracking-tight">{bowler.name}</span>
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono uppercase">
                    Economy: <span className="font-bold text-slate-400">{calculateEconomy(bowler.runs, bowler.ballsBowled).toFixed(2)}</span>
                  </div>
                </div>

                {/* Stats Columns */}
                <div className="flex gap-4 text-center font-mono text-sm">
                  <div className="w-10">
                    <span className="text-[9px] text-slate-500 font-sans font-bold block uppercase tracking-wider">Overs</span>
                    <span className="font-black text-slate-200 italic text-base">{getOversString(bowler.ballsBowled)}</span>
                  </div>
                  <div className="w-8">
                    <span className="text-[9px] text-slate-500 font-sans font-bold block uppercase tracking-wider">Maid</span>
                    <span className="text-slate-300 font-bold">{bowler.maidens}</span>
                  </div>
                  <div className="w-8">
                    <span className="text-[9px] text-slate-500 font-sans font-bold block uppercase tracking-wider">Runs</span>
                    <span className="text-red-400 font-bold">{bowler.runs}</span>
                  </div>
                  <div className="w-8">
                    <span className="text-[9px] text-slate-500 font-sans font-bold block uppercase tracking-wider">Wkts</span>
                    <span className="font-black text-emerald-400 italic text-base">{bowler.wickets}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center text-xs text-slate-500 py-3 font-mono uppercase tracking-wider">
                Awaiting bowler assignment.
              </div>
            )}
          </div>
        </div>

      </div>

      {/* CORE CONTROL CONSOLE: Scoring Buttons */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        
        {/* Wicket, Bowler or Innings completed blockers */}
        <AnimatePresence mode="wait">
          {/* 1st BLOCKER: Selection of Next Batsman */}
          {isAwaitingBatsman && currentInnings.wickets < 10 && currentInnings.ballsBowled < activeMatch.settings.overs * 6 && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="text-center py-6 space-y-4"
            >
              <div className="inline-flex p-3 bg-red-950/20 border border-red-900/30 rounded-xl text-red-400 gap-2 items-center text-xs font-bold uppercase tracking-wider mx-auto">
                <AlertTriangle className="w-4 h-4 shrink-0 text-red-500" />
                <span>WICKET FELL! Choose next incoming batsman:</span>
              </div>
              <div className="flex flex-wrap gap-2 justify-center max-w-2xl mx-auto">
                {remainingBatsmen.map((player) => (
                  <button
                    key={player.id}
                    id={`btn-select-batsman-${player.id}`}
                    onClick={() => selectNextBatsman(player.id)}
                    className="bg-slate-950 hover:bg-slate-900 border border-slate-850 text-slate-200 text-xs uppercase tracking-wider py-3 px-4 rounded-xl flex items-center gap-1.5 font-bold transition-all cursor-pointer shadow-sm"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-emerald-400" /> {player.name}
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {/* 2nd BLOCKER: Over Ended / Select New Bowler */}
          {!isAwaitingBatsman && isAwaitingBowler && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="text-center py-6 space-y-4"
            >
              <div className="inline-flex p-3 bg-amber-950/20 border border-amber-900/30 rounded-xl text-amber-400 gap-2 items-center text-xs font-bold uppercase tracking-wider mx-auto">
                <Flame className="w-4 h-4 shrink-0 text-amber-500 animate-pulse" />
                <span>OVER COMPLETED! Select next bowler:</span>
              </div>
              <div className="flex flex-wrap gap-2 justify-center max-w-2xl mx-auto">
                {eligibleBowlers.map((player) => (
                  <button
                    key={player.id}
                    id={`btn-select-bowler-${player.id}`}
                    onClick={() => selectNewBowler(player.id)}
                    className="bg-slate-950 hover:bg-slate-900 border border-slate-850 text-slate-200 text-xs uppercase tracking-wider py-3 px-4 rounded-xl flex items-center gap-1.5 font-bold transition-all cursor-pointer shadow-sm"
                  >
                    <Flame className="w-3.5 h-3.5 text-amber-400" /> {player.name}
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {/* 3rd BLOCKER: Innings transition (Innings 1 Ended) */}
          {activeMatch.currentInningsIndex === 1 && (currentInnings.wickets >= 10 || currentInnings.ballsBowled >= activeMatch.settings.overs * 6) && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-8 space-y-4 bg-slate-950 border border-slate-850 p-6 rounded-2xl shadow-xl"
            >
              <Trophy className="w-12 h-12 text-amber-500 mx-auto" />
              <div className="space-y-1">
                <h3 className="text-xl font-bold uppercase tracking-wide text-white">1st Innings Completed</h3>
                <p className="text-sm text-slate-400">
                  {currentInnings.battingTeam} finished at <span className="font-mono text-emerald-450 font-black text-base">{currentInnings.runs}/{currentInnings.wickets}</span> in {getOversString(currentInnings.ballsBowled)} overs.
                </p>
                <p className="text-xs uppercase font-bold tracking-widest text-slate-300">
                  Target for {currentInnings.bowlingTeam}: <span className="font-mono font-black text-emerald-450 text-sm">{currentInnings.runs + 1}</span> runs.
                </p>
              </div>
              <button
                id="btn-start-innings-2"
                onClick={completeInnings}
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px] uppercase tracking-widest py-3 px-6 rounded-xl inline-flex items-center gap-2 transition-all cursor-pointer shadow-lg shadow-emerald-950/40"
              >
                Start 2nd Innings Chase <ArrowRight className="w-4 h-4 text-emerald-200" />
              </button>
            </motion.div>
          )}

          {/* 4th BLOCKER: Match Finished (Innings 2 Chase Completed) */}
          {activeMatch.status === MatchStatus.COMPLETED && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-8 space-y-5 bg-slate-950 border border-slate-850 p-6 rounded-2xl shadow-xl"
            >
              <Award className="w-14 h-14 text-amber-500 mx-auto animate-pulse" />
              <div className="space-y-1">
                <h3 className="text-2xl font-black bg-gradient-to-r from-emerald-400 to-teal-300 bg-clip-text text-transparent italic uppercase tracking-wider">Match Completed</h3>
                <p className="text-lg font-bold text-slate-100">
                  {activeMatch.winner} &bull; <span className="text-emerald-400 font-mono">{activeMatch.marginOfVictory}</span>
                </p>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                  Finalize player-of-the-match accolades below to store the historic scorecard.
                </p>
              </div>

              <form onSubmit={handleCompleteMatchSubmit} className="max-w-md mx-auto space-y-4">
                <div className="space-y-1 text-left">
                  <label htmlFor="pom-select" className="text-[9px] text-slate-400 font-bold uppercase tracking-widest block">Choose Player of the Match</label>
                  <select
                    id="pom-select"
                    value={pomName}
                    onChange={(e) => setPomName(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3.5 text-slate-200 text-xs focus:outline-none focus:border-emerald-500 font-bold uppercase tracking-wide cursor-pointer"
                    required
                  >
                    <option value="">Select player...</option>
                    {allPlayersList.map((player) => (
                      <option key={player.id} value={player.name}>{player.name}</option>
                    ))}
                  </select>
                </div>
                <button
                  id="btn-finalize-and-summary"
                  type="submit"
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px] uppercase tracking-widest py-3.5 px-4 rounded-xl transition-all cursor-pointer shadow-lg shadow-emerald-950/20"
                >
                  Finalize & View Match Summary
                </button>
              </form>
            </motion.div>
          )}

          {/* THE MAIN SCORING INTERFACE (Visible only if scorers are present & match is active) */}
          {!isAwaitingBatsman && !isAwaitingBowler && activeMatch.status !== MatchStatus.COMPLETED && (
            <motion.div 
              key="scoring-buttons-pane"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-6"
            >
              {/* Extra scoring overlay select */}
              {extraMode !== 'none' ? (
                <div className="p-5 bg-slate-950 border border-slate-850 rounded-2xl space-y-4 text-center shadow-inner">
                  <div className="flex justify-between items-center border-b border-slate-900 pb-2">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
                      Scoring {extraMode.replace('_', ' ')} delivery
                    </span>
                    <button
                      id="btn-cancel-extra-mode"
                      onClick={() => setExtraMode('none')}
                      className="text-[9px] font-bold uppercase tracking-widest text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
                    >
                      Cancel Extra
                    </button>
                  </div>

                  <div className="space-y-3">
                    <span className="text-[10px] text-slate-400 block font-bold uppercase tracking-wider">Select runs scored on this delivery:</span>
                    
                    {extraMode === 'wide' && (
                      <div className="flex flex-wrap gap-2 justify-center">
                        {[1, 2, 3, 4, 5].map((runs) => (
                          <button
                            key={runs}
                            id={`btn-score-wide-${runs}`}
                            onClick={() => handleScoreExtra(runs)}
                            className="w-16 py-3 rounded-xl bg-slate-900 hover:bg-emerald-600 hover:text-white border border-slate-800 text-xs font-mono font-bold transition-all cursor-pointer"
                          >
                            {runs} Wd
                          </button>
                        ))}
                      </div>
                    )}

                    {extraMode === 'no_ball' && (
                      <div className="flex flex-wrap gap-2 justify-center">
                        {[0, 1, 2, 3, 4, 5, 6, 7].map((runs) => (
                          <button
                            key={runs}
                            id={`btn-score-nb-${runs}`}
                            onClick={() => handleScoreExtra(runs)}
                            className="w-16 py-3 rounded-xl bg-slate-900 hover:bg-emerald-600 hover:text-white border border-slate-800 text-xs font-mono font-bold transition-all cursor-pointer"
                          >
                            Nb+{runs}
                          </button>
                        ))}
                      </div>
                    )}

                    {(extraMode === 'bye' || extraMode === 'leg_bye') && (
                      <div className="flex flex-wrap gap-2 justify-center">
                        {[1, 2, 3, 4].map((runs) => (
                          <button
                            key={runs}
                            id={`btn-score-${extraMode}-${runs}`}
                            onClick={() => handleScoreExtra(runs)}
                            className="w-16 py-3 rounded-xl bg-slate-900 hover:bg-emerald-600 hover:text-white border border-slate-800 text-xs font-mono font-bold transition-all cursor-pointer"
                          >
                            {runs} {extraMode === 'bye' ? 'B' : 'Lb'}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Runs buttons */}
                  <div className="space-y-2">
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest block">Legal runs off bat</span>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      <button
                        id="btn-score-runs-0"
                        onClick={() => handleScoreRuns(0)}
                        className="py-4 rounded-xl bg-slate-950 hover:bg-slate-900 border border-slate-850 text-xs font-mono font-bold uppercase tracking-wider transition-colors cursor-pointer"
                      >
                        Dot Ball (0)
                      </button>
                      {[1, 2, 3, 4, 6].map((r) => (
                        <button
                          key={r}
                          id={`btn-score-runs-${r}`}
                          onClick={() => handleScoreRuns(r)}
                          className={`py-4 rounded-xl border font-mono font-extrabold text-sm transition-all cursor-pointer ${
                            r === 4 
                              ? 'bg-blue-950/40 hover:bg-blue-900 border-blue-900/60 text-blue-400' 
                              : r === 6 
                                ? 'bg-emerald-950/40 hover:bg-emerald-900 border-emerald-900/60 text-emerald-400' 
                                : 'bg-slate-950 hover:bg-slate-900 border-slate-850 text-slate-100'
                          }`}
                        >
                          {r} {r === 4 || r === 6 ? 'Runs' : 'Run'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Extras and Wicket Toggles */}
                  <div className="space-y-2 pt-2">
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest block">Extras and Wickets</span>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      <button
                        id="btn-trigger-wide"
                        onClick={() => setExtraMode('wide')}
                        className="py-3.5 rounded-xl bg-slate-950 hover:bg-slate-900 border border-slate-850 text-[10px] font-bold uppercase tracking-wider text-slate-300 cursor-pointer transition-colors"
                      >
                        Wide (Wd)
                      </button>
                      <button
                        id="btn-trigger-nb"
                        onClick={() => setExtraMode('no_ball')}
                        className="py-3.5 rounded-xl bg-slate-950 hover:bg-slate-900 border border-slate-850 text-[10px] font-bold uppercase tracking-wider text-slate-300 cursor-pointer transition-colors"
                      >
                        No Ball (Nb)
                      </button>
                      <button
                        id="btn-trigger-bye"
                        onClick={() => setExtraMode('bye')}
                        className="py-3.5 rounded-xl bg-slate-950 hover:bg-slate-900 border border-slate-850 text-[10px] font-bold uppercase tracking-wider text-slate-300 cursor-pointer transition-colors"
                      >
                        Bye (B)
                      </button>
                      <button
                        id="btn-trigger-legbye"
                        onClick={() => setExtraMode('leg_bye')}
                        className="py-3.5 rounded-xl bg-slate-950 hover:bg-slate-900 border border-slate-850 text-[10px] font-bold uppercase tracking-wider text-slate-300 cursor-pointer transition-colors"
                      >
                        Leg Bye (Lb)
                      </button>
                      <button
                        id="btn-trigger-wicket"
                        onClick={() => {
                          setShowWicketModal(true);
                          // Default run-out choice to striker
                          setRunOutPlayerId(currentInnings.currentBatsman1Id);
                        }}
                        className="py-3.5 rounded-xl bg-red-950/20 hover:bg-red-950/40 border border-red-900/40 text-[10px] font-bold uppercase tracking-widest text-red-400 col-span-2 sm:col-span-1 cursor-pointer transition-all"
                      >
                        Wicket FALL
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* COMMENTARY FEED */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-xl">
        <div className="flex justify-between items-center border-b border-slate-800/85 pb-2">
          <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-500 flex items-center gap-1.5">
            <MessageSquare className="w-4 h-4 text-emerald-500" /> Ball-by-ball Commentary
          </span>
          <span className="text-[10px] text-slate-500 font-mono">Recent first</span>
        </div>

        <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
          {currentInnings.commentaries.length === 0 ? (
            <p className="text-xs text-slate-500 italic text-center py-6 font-mono uppercase tracking-wider">No commentary recorded yet.</p>
          ) : (
            currentInnings.commentaries.map((comm) => {
              let tagColor = 'bg-slate-950 text-slate-400';
              if (comm.event === 'wicket') tagColor = 'bg-red-950/40 text-red-400 border border-red-900/40';
              else if (comm.event === 'boundary') tagColor = 'bg-emerald-950/40 text-emerald-400 border border-emerald-900/40';
              else if (comm.event === 'info') tagColor = 'bg-slate-950 text-emerald-400 border border-emerald-900/25';

              return (
                <div key={comm.id} className="p-3.5 rounded-xl bg-slate-950 border border-slate-850 flex items-start gap-3 shadow-sm">
                  <span className={`text-[9px] font-mono font-bold uppercase tracking-wider px-2 py-1 rounded shrink-0 ${tagColor}`}>
                    Over {comm.overNum}
                  </span>
                  <div className="space-y-1 flex-1">
                    <p className="text-xs text-slate-200 leading-relaxed font-medium">{comm.description}</p>
                    <span className="text-[9px] text-slate-550 block font-mono uppercase font-bold">{comm.timestamp}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* WICKET CONFIG MODAL POPUP */}
      {showWicketModal && (
        <div id="wicket-modal" className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div 
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-5"
          >
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <span className="text-xs font-black uppercase tracking-widest text-red-400">Record Wicket Dismissal</span>
              <button
                id="btn-close-wicket-modal"
                onClick={() => setShowWicketModal(false)}
                className="text-[10px] font-bold uppercase tracking-widest text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <form onSubmit={handleSubmitWicket} className="space-y-4">
              
              {/* Dismissal Type Selector */}
              <div className="space-y-1.5">
                <label htmlFor="wicket-type-select" className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Wicket Type</label>
                <select
                  id="wicket-type-select"
                  value={wicketType}
                  onChange={(e) => setWicketType(e.target.value as WicketType)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-3 text-slate-200 text-xs focus:outline-none focus:border-red-500 font-bold uppercase tracking-wide cursor-pointer"
                  required
                >
                  <option value={WicketType.BOWLED}>Bowled</option>
                  <option value={WicketType.CAUGHT}>Caught</option>
                  <option value={WicketType.LBW}>LBW</option>
                  <option value={WicketType.RUN_OUT}>Run Out</option>
                  <option value={WicketType.STUMPED}>Stumped</option>
                  <option value={WicketType.HIT_WICKET}>Hit Wicket</option>
                  <option value={WicketType.RETIRED_OUT}>Retired Out</option>
                  <option value={WicketType.TIMED_OUT}>Timed Out</option>
                </select>
              </div>

              {/* Special options depending on type */}
              {wicketType === WicketType.CAUGHT && (
                <div className="space-y-2.5 p-3.5 bg-slate-950 rounded-xl border border-slate-850">
                  <span className="text-[10px] text-emerald-400 uppercase tracking-widest font-black">Caught Information</span>
                  <div className="space-y-1">
                    <label htmlFor="caught-fielder-input" className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Caught by (Fielder Name)</label>
                    <input
                      id="caught-fielder-input"
                      type="text"
                      placeholder="e.g. Jadeja"
                      value={fielderName}
                      onChange={(e) => setFielderName(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2.5 text-slate-100 text-xs focus:outline-none focus:border-emerald-500 font-bold uppercase tracking-wider"
                      required
                    />
                  </div>
                </div>
              )}

              {wicketType === WicketType.RUN_OUT && (
                <div className="space-y-3.5 p-4 bg-slate-950 rounded-xl border border-slate-850">
                  <span className="text-[10px] text-emerald-400 uppercase tracking-widest font-black">Run Out Details</span>
                  
                  {/* Who is out */}
                  <div className="space-y-1.5">
                    <label className="text-[9px] text-slate-500 font-bold uppercase tracking-wider block">Which player is run out?</label>
                    <div className="flex gap-4 text-xs font-bold uppercase tracking-wider">
                      {striker && (
                        <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
                          <input
                            id="runout-player-striker"
                            type="radio"
                            name="runoutPlayer"
                            checked={runOutPlayerId === striker.playerId}
                            onChange={() => setRunOutPlayerId(striker.playerId)}
                            className="text-emerald-500 focus:ring-0"
                          />
                          <span>Striker ({striker.name})</span>
                        </label>
                      )}
                      {nonStriker && (
                        <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
                          <input
                            id="runout-player-nonstriker"
                            type="radio"
                            name="runoutPlayer"
                            checked={runOutPlayerId === nonStriker.playerId}
                            onChange={() => setRunOutPlayerId(nonStriker.playerId)}
                            className="text-emerald-500 focus:ring-0"
                          />
                          <span>Non-Striker ({nonStriker.name})</span>
                        </label>
                      )}
                    </div>
                  </div>

                  {/* Fielder */}
                  <div className="space-y-1">
                    <label htmlFor="runout-fielder-input" className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Fielding/Throwing Player name</label>
                    <input
                      id="runout-fielder-input"
                      type="text"
                      placeholder="e.g. Maxwell / Direct hit"
                      value={fielderName}
                      onChange={(e) => setFielderName(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2.5 text-slate-100 text-xs focus:outline-none focus:border-emerald-500 font-bold uppercase tracking-wider"
                    />
                  </div>

                  {/* Runs completed */}
                  <div className="space-y-1.5">
                    <label htmlFor="runout-runs-select" className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">Runs completed before run-out</label>
                    <select
                      id="runout-runs-select"
                      value={runOutRuns}
                      onChange={(e) => setRunOutRuns(parseInt(e.target.value) || 0)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2.5 text-slate-200 text-xs focus:outline-none font-bold uppercase tracking-wide cursor-pointer"
                    >
                      <option value={0}>0 Runs</option>
                      <option value={1}>1 Run</option>
                      <option value={2}>2 Runs</option>
                      <option value={3}>3 Runs</option>
                    </select>
                  </div>
                </div>
              )}

              <button
                id="btn-submit-wicket-confirm"
                type="submit"
                className="w-full bg-red-600 hover:bg-red-500 text-white font-bold text-[10px] uppercase tracking-widest py-3.5 px-4 rounded-xl transition-colors cursor-pointer shadow-lg shadow-red-950/20"
              >
                Confirm Wicket Fall
              </button>
            </form>
          </motion.div>
        </div>
      )}

    </div>
  );
}
