/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCricket } from '../CricketContext';
import { TossDecision, Player, MatchSettings } from '../types';
import { ArrowLeft, ArrowRight, UserCheck, ShieldAlert, Check } from 'lucide-react';
import { motion } from 'motion/react';

export default function CreateMatch() {
  const { startNewMatch } = useCricket();
  const navigate = useNavigate();

  // Step state
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1 states
  const [team1Name, setTeam1Name] = useState('India');
  const [team2Name, setTeam2Name] = useState('Australia');
  const [overs, setOvers] = useState(5); // default 5 overs
  const [tossWinner, setTossWinner] = useState<'team1' | 'team2'>('team1');
  const [tossDecision, setTossDecision] = useState<TossDecision>(TossDecision.BAT);

  // Step 2 states: 11 players for each team
  // Prefill default rosters for quick testing
  const [team1Roster, setTeam1Roster] = useState<string[]>([
    'Rohit Sharma', 'Yashasvi Jaiswal', 'Virat Kohli', 'Suryakumar Yadav', 
    'Rishabh Pant', 'Hardik Pandya', 'Ravindra Jadeja', 'Axar Patel', 
    'Kuldeep Yadav', 'Jasprit Bumrah', 'Mohammed Siraj'
  ]);
  const [team2Roster, setTeam2Roster] = useState<string[]>([
    'Travis Head', 'David Warner', 'Mitchell Marsh', 'Glenn Maxwell', 
    'Marcus Stoinis', 'Tim David', 'Matthew Wade', 'Pat Cummins', 
    'Mitchell Starc', 'Adam Zampa', 'Josh Hazlewood'
  ]);

  // Step 3 states: Openers
  const [strikerId, setStrikerId] = useState('');
  const [nonStrikerId, setNonStrikerId] = useState('');
  const [bowlerId, setBowlerId] = useState('');

  // Derived properties
  const battingTeamName = tossDecision === TossDecision.BAT 
    ? (tossWinner === 'team1' ? team1Name : team2Name)
    : (tossWinner === 'team1' ? team2Name : team1Name);

  const bowlingTeamName = battingTeamName === team1Name ? team2Name : team1Name;

  const battingRoster = battingTeamName === team1Name ? team1Roster : team2Roster;
  const bowlingRoster = bowlingTeamName === team1Name ? team1Roster : team2Roster;

  const handleTeam1PlayerChange = (index: number, val: string) => {
    const updated = [...team1Roster];
    updated[index] = val;
    setTeam1Roster(updated);
  };

  const handleTeam2PlayerChange = (index: number, val: string) => {
    const updated = [...team2Roster];
    updated[index] = val;
    setTeam2Roster(updated);
  };

  const handleNextToRoster = () => {
    if (!team1Name.trim() || !team2Name.trim()) {
      alert('Please fill out both team names.');
      return;
    }
    if (team1Name === team2Name) {
      alert('Team names must be different.');
      return;
    }
    if (overs < 1 || overs > 20) {
      alert('Please configure match overs between 1 and 20.');
      return;
    }
    setStep(2);
  };

  const handleNextToOpeners = () => {
    // Validate that all player names are filled in
    if (team1Roster.some(p => !p.trim()) || team2Roster.some(p => !p.trim())) {
      alert('Please fill out all 11 player names for both teams.');
      return;
    }
    setStep(3);

    // Auto select first 2 players as opening bats, and first player as bowler as suggestions
    setStrikerId('bat_0');
    setNonStrikerId('bat_1');
    setBowlerId('bowl_0');
  };

  const handleStartMatchSubmit = () => {
    if (strikerId === nonStrikerId) {
      alert('Opening Batsmen must be two different players.');
      return;
    }
    if (!strikerId || !nonStrikerId || !bowlerId) {
      alert('Please select both opening batsmen and the opening bowler.');
      return;
    }

    // Map rosters to player objects with custom IDs
    const team1PlayersMapped: Player[] = team1Roster.map((name, idx) => ({
      id: `team1_${idx}`,
      name: name.trim()
    }));

    const team2PlayersMapped: Player[] = team2Roster.map((name, idx) => ({
      id: `team2_${idx}`,
      name: name.trim()
    }));

    // Resolve structural indices
    const batPlayersMapped = battingTeamName === team1Name ? team1PlayersMapped : team2PlayersMapped;
    const bowlPlayersMapped = bowlingTeamName === team1Name ? team1PlayersMapped : team2PlayersMapped;

    // Retrieve active batsman/bowler IDs
    const batIdx1 = parseInt(strikerId.split('_')[1]);
    const batIdx2 = parseInt(nonStrikerId.split('_')[1]);
    const bowlIdx = parseInt(bowlerId.split('_')[1]);

    const mappedStrikerId = batPlayersMapped[batIdx1].id;
    const mappedNonStrikerId = batPlayersMapped[batIdx2].id;
    const mappedBowlerId = bowlPlayersMapped[bowlIdx].id;

    const settings: MatchSettings = {
      team1Name,
      team2Name,
      overs,
      tossWinner,
      tossDecision,
      team1Players: team1PlayersMapped,
      team2Players: team2PlayersMapped,
      openingBatsman1Id: mappedStrikerId,
      openingBatsman2Id: mappedNonStrikerId,
      openingBowlerId: mappedBowlerId
    };

    const newMatch = startNewMatch(settings);
    navigate(`/live/${newMatch.id}`);
  };

  return (
    <div id="create-match-page" className="min-h-screen bg-slate-950 text-slate-100 font-sans p-4 md:p-8">
      
      {/* Header Bar */}
      <div className="max-w-4xl mx-auto flex items-center gap-4 mb-8">
        <button
          id="btn-back-to-home"
          onClick={() => navigate('/')}
          className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <span className="text-[10px] uppercase tracking-widest text-emerald-500 font-bold">WIZARD MODE</span>
          <h1 className="text-2xl font-black italic tracking-tighter text-white uppercase">Configure New Match</h1>
          <p className="text-slate-400 text-xs mt-0.5">Define playing XI rosters, overs parameters, and opening batsman/bowler line-ups.</p>
        </div>
      </div>

      {/* Progress Indicators */}
      <div className="max-w-4xl mx-auto mb-8">
        <div className="flex items-center justify-between relative">
          <div className="absolute left-0 right-0 top-1/2 h-px bg-slate-850 -z-10"></div>
          
          <button
            id="step-indicator-1"
            onClick={() => setStep(1)}
            className={`px-4 py-2.5 rounded-xl flex items-center gap-2 border font-bold text-[10px] uppercase tracking-widest transition-all cursor-pointer ${
              step === 1 
                ? 'bg-slate-900 border-slate-700 text-emerald-400' 
                : 'bg-slate-950 border-slate-900 text-slate-500'
            }`}
          >
            <span className="w-4 h-4 bg-slate-950 border border-slate-800 rounded-full flex items-center justify-center text-[9px] font-mono font-bold">1</span>
            Parameters
          </button>
          
          <button
            id="step-indicator-2"
            disabled={step < 2}
            onClick={() => setStep(2)}
            className={`px-4 py-2.5 rounded-xl flex items-center gap-2 border font-bold text-[10px] uppercase tracking-widest transition-all cursor-pointer disabled:cursor-not-allowed ${
              step === 2 
                ? 'bg-slate-900 border-slate-700 text-emerald-400' 
                : 'bg-slate-950 border-slate-900 text-slate-500'
            }`}
          >
            <span className="w-4 h-4 bg-slate-950 border border-slate-800 rounded-full flex items-center justify-center text-[9px] font-mono font-bold">2</span>
            Squads
          </button>
          
          <button
            id="step-indicator-3"
            disabled={step < 3}
            onClick={() => setStep(3)}
            className={`px-4 py-2.5 rounded-xl flex items-center gap-2 border font-bold text-[10px] uppercase tracking-widest transition-all cursor-pointer disabled:cursor-not-allowed ${
              step === 3 
                ? 'bg-slate-900 border-slate-700 text-emerald-400' 
                : 'bg-slate-950 border-slate-900 text-slate-500'
            }`}
          >
            <span className="w-4 h-4 bg-slate-950 border border-slate-800 rounded-full flex items-center justify-center text-[9px] font-mono font-bold">3</span>
            Opening Setups
          </button>
        </div>
      </div>

      {/* Steps Content container */}
      <div className="max-w-4xl mx-auto bg-slate-900 border border-slate-800 rounded-2xl p-6 md:p-8 shadow-2xl">
        
        {/* STEP 1: CONFIG */}
        {step === 1 && (
          <div className="space-y-6">
            <h2 className="text-lg font-semibold border-b border-slate-900 pb-2">Match Parameters</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Team Names */}
              <div className="space-y-2">
                <label htmlFor="team1-name" className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Team 1 (Home)</label>
                <input
                  id="team1-name"
                  type="text"
                  value={team1Name}
                  onChange={(e) => setTeam1Name(e.target.value)}
                  className="w-full bg-slate-950/60 border border-slate-850 rounded-xl px-4 py-3 text-slate-100 placeholder-slate-700 text-sm focus:outline-none focus:border-emerald-500 transition-all"
                  placeholder="e.g. India"
                  required
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="team2-name" className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Team 2 (Away)</label>
                <input
                  id="team2-name"
                  type="text"
                  value={team2Name}
                  onChange={(e) => setTeam2Name(e.target.value)}
                  className="w-full bg-slate-950/60 border border-slate-850 rounded-xl px-4 py-3 text-slate-100 placeholder-slate-700 text-sm focus:outline-none focus:border-emerald-500 transition-all"
                  placeholder="e.g. Australia"
                  required
                />
              </div>

              {/* Match Overs */}
              <div className="space-y-2">
                <label htmlFor="match-overs" className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Overs (1 - 20)</label>
                <input
                  id="match-overs"
                  type="number"
                  min={1}
                  max={20}
                  value={overs}
                  onChange={(e) => setOvers(parseInt(e.target.value) || 0)}
                  className="w-full bg-slate-950/60 border border-slate-850 rounded-xl px-4 py-3 text-slate-100 text-sm focus:outline-none focus:border-emerald-500 transition-all font-mono"
                  required
                />
                <span className="text-[10px] text-slate-500">Specify maximum overs of the game (e.g. 20, 10, 5)</span>
              </div>

              {/* Toss Config */}
              <div className="space-y-4 bg-slate-950/30 p-4 border border-slate-900 rounded-xl">
                <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider block">Toss Ceremony</span>
                
                <div className="space-y-2">
                  <label className="text-xs text-slate-400 block font-medium">Who won the toss?</label>
                  <div className="flex gap-2">
                    <button
                      id="btn-toss-winner-1"
                      type="button"
                      onClick={() => setTossWinner('team1')}
                      className={`flex-1 py-2 px-3 text-xs rounded-lg font-medium border transition-colors cursor-pointer ${
                        tossWinner === 'team1'
                          ? 'bg-emerald-600/10 border-emerald-500 text-emerald-400'
                          : 'bg-slate-900 border-slate-850 text-slate-400'
                      }`}
                    >
                      {team1Name || 'Team 1'}
                    </button>
                    <button
                      id="btn-toss-winner-2"
                      type="button"
                      onClick={() => setTossWinner('team2')}
                      className={`flex-1 py-2 px-3 text-xs rounded-lg font-medium border transition-colors cursor-pointer ${
                        tossWinner === 'team2'
                          ? 'bg-emerald-600/10 border-emerald-500 text-emerald-400'
                          : 'bg-slate-900 border-slate-850 text-slate-400'
                      }`}
                    >
                      {team2Name || 'Team 2'}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs text-slate-400 block font-medium">Toss Decision</label>
                  <div className="flex gap-2">
                    <button
                      id="btn-toss-decision-bat"
                      type="button"
                      onClick={() => setTossDecision(TossDecision.BAT)}
                      className={`flex-1 py-2 px-3 text-xs rounded-lg font-medium border transition-colors cursor-pointer ${
                        tossDecision === TossDecision.BAT
                          ? 'bg-emerald-600/10 border-emerald-500 text-emerald-400'
                          : 'bg-slate-900 border-slate-850 text-slate-400'
                      }`}
                    >
                      Elected to Bat
                    </button>
                    <button
                      id="btn-toss-decision-bowl"
                      type="button"
                      onClick={() => setTossDecision(TossDecision.BOWL)}
                      className={`flex-1 py-2 px-3 text-xs rounded-lg font-medium border transition-colors cursor-pointer ${
                        tossDecision === TossDecision.BOWL
                          ? 'bg-emerald-600/10 border-emerald-500 text-emerald-400'
                          : 'bg-slate-900 border-slate-850 text-slate-400'
                      }`}
                    >
                      Elected to Bowl
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-slate-900">
              <button
                id="btn-step-1-next"
                onClick={handleNextToRoster}
                className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm py-3 px-6 rounded-xl transition-all cursor-pointer shadow-lg shadow-emerald-950/20"
              >
                Assemble Playing XIs <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: ROSTERS */}
        {step === 2 && (
          <div className="space-y-6">
            <div className="flex justify-between items-center border-b border-slate-900 pb-2">
              <h2 className="text-lg font-semibold">Enter Playing XIs (11 Players per Team)</h2>
              <span className="text-xs text-slate-500">Custom names can be entered freely</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Team 1 Playing XI */}
              <div className="space-y-3 bg-slate-950/20 p-4 border border-slate-900 rounded-xl">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">{team1Name} Squad</span>
                  <span className="text-[10px] font-mono text-slate-500">11 Registered</span>
                </div>
                <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                  {team1Roster.map((player, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="w-6 text-xs text-slate-500 font-mono text-right">{idx+1}.</span>
                      <input
                        id={`team1-player-${idx}`}
                        type="text"
                        value={player}
                        onChange={(e) => handleTeam1PlayerChange(idx, e.target.value)}
                        className="flex-1 bg-slate-950/60 border border-slate-850 rounded-lg px-3 py-1.5 text-slate-200 text-xs focus:outline-none focus:border-emerald-500 transition-all"
                        placeholder="Player Name"
                        required
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Team 2 Playing XI */}
              <div className="space-y-3 bg-slate-950/20 p-4 border border-slate-900 rounded-xl">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">{team2Name} Squad</span>
                  <span className="text-[10px] font-mono text-slate-500">11 Registered</span>
                </div>
                <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                  {team2Roster.map((player, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="w-6 text-xs text-slate-500 font-mono text-right">{idx+1}.</span>
                      <input
                        id={`team2-player-${idx}`}
                        type="text"
                        value={player}
                        onChange={(e) => handleTeam2PlayerChange(idx, e.target.value)}
                        className="flex-1 bg-slate-950/60 border border-slate-850 rounded-lg px-3 py-1.5 text-slate-200 text-xs focus:outline-none focus:border-emerald-500 transition-all"
                        placeholder="Player Name"
                        required
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex justify-between pt-4 border-t border-slate-900">
              <button
                id="btn-step-2-back"
                onClick={() => setStep(1)}
                className="flex items-center gap-2 text-slate-400 hover:text-slate-100 font-medium text-sm py-3 px-4 rounded-xl transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> Back to Parameters
              </button>
              <button
                id="btn-step-2-next"
                onClick={handleNextToOpeners}
                className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm py-3 px-6 rounded-xl transition-all cursor-pointer shadow-lg shadow-emerald-950/20"
              >
                Select Opening Line-up <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: OPENERS */}
        {step === 3 && (
          <div className="space-y-6">
            <div className="border-b border-slate-900 pb-2">
              <h2 className="text-lg font-semibold">Select Opening Match Setup</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                The toss winner elected to <span className="text-emerald-400 font-semibold">{tossDecision}</span> first.
                Therefore, <span className="text-emerald-400 font-semibold">{battingTeamName}</span> will BAT first and <span className="text-emerald-400 font-semibold">{bowlingTeamName}</span> will BOWL.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-950/10 border border-slate-900 p-6 rounded-xl">
              {/* Batsmen selectors */}
              <div className="space-y-4">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-400 block border-b border-slate-900 pb-1.5">Opening Batsmen ({battingTeamName})</span>
                
                <div className="space-y-2">
                  <label htmlFor="striker-select" className="text-xs text-slate-400 font-medium block">Opening Batsman 1 (Striker)</label>
                  <select
                    id="striker-select"
                    value={strikerId}
                    onChange={(e) => setStrikerId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-3 text-slate-200 text-sm focus:outline-none focus:border-emerald-500"
                    required
                  >
                    <option value="">Select Striker...</option>
                    {battingRoster.map((player, idx) => (
                      <option key={idx} value={`bat_${idx}`}>{player}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  <label htmlFor="non-striker-select" className="text-xs text-slate-400 font-medium block">Opening Batsman 2 (Non-Striker)</label>
                  <select
                    id="non-striker-select"
                    value={nonStrikerId}
                    onChange={(e) => setNonStrikerId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-3 text-slate-200 text-sm focus:outline-none focus:border-emerald-500"
                    required
                  >
                    <option value="">Select Non-Striker...</option>
                    {battingRoster.map((player, idx) => (
                      <option key={idx} value={`bat_${idx}`}>{player}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Bowler selector */}
              <div className="space-y-4">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-400 block border-b border-slate-900 pb-1.5">Opening Bowler ({bowlingTeamName})</span>

                <div className="space-y-2">
                  <label htmlFor="bowler-select" className="text-xs text-slate-400 font-medium block">Select Opening Bowler</label>
                  <select
                    id="bowler-select"
                    value={bowlerId}
                    onChange={(e) => setBowlerId(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-3 text-slate-200 text-sm focus:outline-none focus:border-emerald-500"
                    required
                  >
                    <option value="">Select Bowler...</option>
                    {bowlingRoster.map((player, idx) => (
                      <option key={idx} value={`bowl_${idx}`}>{player}</option>
                    ))}
                  </select>
                </div>

                <div className="p-4 bg-slate-950/50 border border-slate-900 rounded-xl text-xs text-slate-400 space-y-1">
                  <span className="text-[11px] font-bold text-slate-300 flex items-center gap-1">
                    <UserCheck className="w-3.5 h-3.5 text-emerald-500" /> Scoring Guide
                  </span>
                  <p>Opening setups will be loaded in the scoring console immediately. You can swap batsmen strike and select different bowlers during subsequent overs.</p>
                </div>
              </div>
            </div>

            <div className="flex justify-between pt-4 border-t border-slate-900">
              <button
                id="btn-step-3-back"
                onClick={() => setStep(2)}
                className="flex items-center gap-2 text-slate-400 hover:text-slate-100 font-medium text-sm py-3 px-4 rounded-xl transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> Back to Squad Squads
              </button>
              <button
                id="btn-start-match-submit"
                onClick={handleStartMatchSubmit}
                className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm py-3.5 px-8 rounded-xl transition-all cursor-pointer shadow-xl shadow-emerald-950/40"
              >
                <Check className="w-4 h-4" /> Start Live Match Scoring
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
