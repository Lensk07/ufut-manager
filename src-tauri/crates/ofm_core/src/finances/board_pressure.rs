//! How hard the board presses the user's manager about finances each week (#1523).
//!
//! The weekly penalty (2 at Warning, 4 at Critical) used to run with no end: a club that started
//! out of balance cost its manager 100-200 satisfaction a season, on a scale where 10 is the sack,
//! and a new manager paid for the wage bill he inherited. Two limits now apply: a grace for a
//! manager new to the club, and a ceiling on what finance can take in a season.

use chrono::NaiveDate;

use crate::game::Game;

/// A manager is not pressed about finances for this long after taking over a club.
const GRACE_WEEKS: i64 = 13;
/// The most satisfaction finance pressure can take over any 365 days. Results, not the ledger,
/// should decide whether a manager stays, so finance alone cannot empty the scale.
const SEASON_CAP: u32 = 15;
const WINDOW_DAYS: i64 = 365;

const LEDGER_PREFIX: &str = "finance_board_pressure_";
/// Pressure was written to the ledger as `finance_board_pressure_<date>` before the amount was
/// part of the id; a week of it cost the Warning penalty or more, and Warning is the safe count.
const LEGACY_WEEK_PENALTY: u32 = 2;

/// The id a week's pressure message goes into the ledger under. It carries the amount, because the
/// ledger is what the season's allowance is counted from; it begins with `finance_board_pressure_`
/// like the ids before it.
pub(super) fn ledger_id(penalty: u8, today: &str) -> String {
    format!("{LEDGER_PREFIX}p{penalty}_{today}")
}

/// How much of the `wanted` weekly penalty the board may apply now: nothing during the grace,
/// and never more than what is left of the season's allowance.
pub(super) fn allowed_penalty(game: &Game, wanted: u8) -> u8 {
    if wanted == 0 || in_grace(game) {
        return 0;
    }
    let left = SEASON_CAP.saturating_sub(applied_over_the_last_year(game));
    wanted.min(u8::try_from(left).unwrap_or(u8::MAX))
}

fn in_grace(game: &Game) -> bool {
    let Some(team_id) = game.manager.team_id.as_deref() else {
        return false;
    };
    // A save with no entry for the club cannot say when the manager arrived: no grace.
    let Some(started) = game
        .manager
        .career_history
        .iter()
        .rev()
        .find(|entry| entry.end_date.is_none() && entry.team_id == team_id)
        .and_then(|entry| parse_date(&entry.start_date))
    else {
        return false;
    };
    game.clock.current_date.date_naive() - started < chrono::Duration::weeks(GRACE_WEEKS)
}

fn applied_over_the_last_year(game: &Game) -> u32 {
    let today = game.clock.current_date.date_naive();
    game.emitted_events
        .iter()
        .filter_map(|id| id.strip_prefix(LEDGER_PREFIX))
        .filter_map(|rest| {
            let (amount, date) = match rest.strip_prefix('p').and_then(|r| r.split_once('_')) {
                Some((amount, date)) => (amount.parse().ok()?, date),
                None => (LEGACY_WEEK_PENALTY, rest),
            };
            let age = (today - parse_date(date)?).num_days();
            (0..WINDOW_DAYS).contains(&age).then_some(amount)
        })
        .sum()
}

fn parse_date(text: &str) -> Option<NaiveDate> {
    NaiveDate::parse_from_str(text.get(..10)?, "%Y-%m-%d").ok()
}
