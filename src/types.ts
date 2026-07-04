/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export enum MatchStatus {
  SETUP = 'setup',
  LIVE = 'live',
  COMPLETED = 'completed'
}

export enum TossDecision {
  BAT = 'bat',
  BOWL = 'bowl'
}

export enum WicketType {
  BOWLED = 'bowled',
  CAUGHT = 'caught',
  LBW = 'lbw',
  RUN_OUT = 'run_out',
  STUMPED = 'stumped',
  HIT_WICKET = 'hit_wicket',
  RETIRED_OUT = 'retired_out',
  TIMED_OUT = 'timed_out'
}

export interface Player {
  id: string;
  name: string;
}

export interface MatchSettings {
  team1Name: string;
  team2Name: string;
  overs: number;
  tossWinner: 'team1' | 'team2';
  tossDecision: TossDecision;
  team1Players: Player[];
  team2Players: Player[];
  openingBatsman1Id: string; // Striker
  openingBatsman2Id: string; // Non-striker
  openingBowlerId: string;
}

export interface BatsmanStats {
  playerId: string;
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: boolean;
  howOut?: string; // e.g. "c Dhoni b Ashwin"
  dismissedBy?: string; // Bowler name
  fielderName?: string;
  wicketType?: WicketType;
}

export interface BowlerStats {
  playerId: string;
  name: string;
  ballsBowled: number; // to calculate overs easily
  maidens: number;
  runs: number;
  wickets: number;
  economy: number;
  currentOverRuns: number; // for maiden tracking
}

export interface Commentary {
  id: string;
  overNum: string; // e.g. "1.4"
  event: 'dot' | 'run' | 'boundary' | 'wicket' | 'extra' | 'info';
  description: string;
  timestamp: string;
}

export interface BallRecord {
  ballIndex: number; // absolute ball count in innings
  overNum: number; // 0-indexed over count
  ballNumInOver: number; // 1 to 6
  bowlerId: string;
  strikerId: string;
  nonStrikerId: string;
  runs: number; // runs off the bat
  extrasType?: 'wide' | 'no_ball' | 'bye' | 'leg_bye';
  extrasRuns: number;
  isWicket: boolean;
  wicketType?: WicketType;
  dismissedBatsmanId?: string;
  fielderName?: string;
  commentaryText: string;
}

export interface Extras {
  wide: number;
  noBall: number;
  bye: number;
  legBye: number;
  total: number;
}

export interface Innings {
  battingTeam: string;
  bowlingTeam: string;
  runs: number;
  wickets: number;
  ballsBowled: number; // legal deliveries bowled
  extras: Extras;
  batsmen: { [playerId: string]: BatsmanStats };
  bowlers: { [playerId: string]: BowlerStats };
  currentBatsman1Id: string; // Striker
  currentBatsman2Id: string; // Non-striker
  currentBowlerId: string;
  overHistory: string[]; // e.g. ["1", "4", "Wd", "W", "6"]
  balls: BallRecord[]; // all balls bowled in this innings for undoing
  commentaries: Commentary[];
  fallOfWickets: { wickets: number; runs: number; over: string; batsmanName: string }[];
}

export interface MatchState {
  id: string;
  settings: MatchSettings;
  status: MatchStatus;
  currentInningsIndex: 1 | 2;
  innings1: Innings;
  innings2?: Innings;
  winner?: string;
  marginOfVictory?: string;
  playerOfTheMatch?: string;
}
