/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { WicketType } from '../types';

/**
 * Converts a total number of legal balls bowled into the cricket standard over notation (e.g., 17 balls -> "2.5")
 */
export function getOversString(balls: number): string {
  const overs = Math.floor(balls / 6);
  const remainingBalls = balls % 6;
  return `${overs}.${remainingBalls}`;
}

/**
 * Calculates Strike Rate: (Runs / Balls) * 100
 */
export function calculateStrikeRate(runs: number, balls: number): number {
  if (balls === 0) return 0;
  return Math.round((runs / balls) * 100 * 10) / 10;
}

/**
 * Calculates Economy: (Runs conceded / Overs bowled)
 * Note: overs bowled is represented by balls/6.
 */
export function calculateEconomy(runs: number, ballsBowled: number): number {
  if (ballsBowled === 0) return 0;
  const overs = ballsBowled / 6;
  return Math.round((runs / overs) * 100) / 100;
}

/**
 * Calculates Run Rate: (Runs / Overs bowled)
 */
export function calculateRunRate(runs: number, ballsBowled: number): number {
  if (ballsBowled === 0) return 0;
  const overs = ballsBowled / 6;
  return Math.round((runs / overs) * 100) / 100;
}

/**
 * Calculates Required Run Rate: (Target - Current Runs) / (Remaining Overs)
 */
export function calculateRequiredRunRate(
  target: number,
  currentRuns: number,
  ballsRemaining: number
): number {
  if (ballsRemaining <= 0) return currentRuns >= target ? 0 : 99.99;
  const runsNeeded = target - currentRuns;
  if (runsNeeded <= 0) return 0;
  const oversRemaining = ballsRemaining / 6;
  return Math.round((runsNeeded / oversRemaining) * 100) / 100;
}

/**
 * Generates automated descriptive text for the live commentary feed based on play action
 */
export function generateCommentaryText(
  bowlerName: string,
  batsmanName: string,
  runs: number,
  extrasType?: 'wide' | 'no_ball' | 'bye' | 'leg_bye',
  extrasRuns: number = 0,
  isWicket: boolean = false,
  wicketType?: WicketType,
  fielderName?: string
): string {
  const deliveryDesc = `${bowlerName} to ${batsmanName}, `;
  
  if (isWicket) {
    switch (wicketType) {
      case WicketType.BOWLED:
        return `${deliveryDesc}OUT! Clean bowled! The middle stump is knocked back. ${batsmanName} has to walk.`;
      case WicketType.CAUGHT:
        return `${deliveryDesc}OUT! Caught! Lifted high in the air, and ${fielderName || 'the fielder'} makes no mistake, taking a comfortable catch.`;
      case WicketType.LBW:
        return `${deliveryDesc}OUT! LBW! Plumb in front. The bowler appeals, and the umpire raises the finger!`;
      case WicketType.RUN_OUT:
        return `${deliveryDesc}OUT! Run out! A direct hit or quick throw, and ${batsmanName} is caught well short of the crease. Brilliant fielding!`;
      case WicketType.STUMPED:
        return `${deliveryDesc}OUT! Stumped! ${batsmanName} steps out, misses the delivery, and the wicketkeeper whips the bails off in a flash.`;
      case WicketType.HIT_WICKET:
        return `${deliveryDesc}OUT! Hit wicket! In trying to play the shot, the batsman has knocked his own stumps. Bizarre dismissal.`;
      case WicketType.RETIRED_OUT:
        return `${batsmanName} has retired out. Leaving the field of play.`;
      case WicketType.TIMED_OUT:
        return `${batsmanName} is timed out. Took too long to arrive at the crease.`;
      default:
        return `${deliveryDesc}OUT! Dismissed.`;
    }
  }

  if (extrasType) {
    const totalRuns = runs + extrasRuns;
    switch (extrasType) {
      case 'wide':
        return `${deliveryDesc}Wide! Sprayed way down the leg/off side. Concedes ${totalRuns} runs in total.`;
      case 'no_ball':
        const hitTxt = runs > 0 ? `Smacked for ${runs} runs!` : '';
        return `${deliveryDesc}No ball! Overstepped the line. ${hitTxt} Extras: ${totalRuns} run(s). Free hit next!`;
      case 'bye':
        return `${deliveryDesc}Bye! Missed by both batsman and wicketkeeper. Batter run through for ${extrasRuns} bye(s).`;
      case 'leg_bye':
        return `${deliveryDesc}Leg bye! Deflected off the pads. Batter sneak through for ${extrasRuns} leg bye(s).`;
    }
  }

  // Legal delivery runs off the bat
  switch (runs) {
    case 0:
      const dotPhrases = [
        "Defended solidly back to the bowler.",
        "Beaten! Beautiful delivery beating the outside edge.",
        "Pushed to mid-on, no run.",
        "Left alone as it sails through to the keeper.",
        "Slashed, but straight to the fielder."
      ];
      return `${deliveryDesc}no run. ${dotPhrases[Math.floor(Math.random() * dotPhrases.length)]}`;
    case 1:
      return `${deliveryDesc}1 run. Driven down to long-on for a single. Rotates the strike.`;
    case 2:
      return `${deliveryDesc}2 runs. Clipped into the gap on the leg side. Excellent running between the wickets.`;
    case 3:
      return `${deliveryDesc}3 runs. Cut hard through backward point. Fielder chases down and saves one run.`;
    case 4:
      return `${deliveryDesc}FOUR! Short and wide, slapped over point for a boundary! What a shot.`;
    case 6:
      return `${deliveryDesc}SIX! Up, up and away! Launched straight over the bowler's head into the crowd! Majestic!`;
    default:
      return `${deliveryDesc}${runs} runs scored. Well run by the batsmen.`;
  }
}
