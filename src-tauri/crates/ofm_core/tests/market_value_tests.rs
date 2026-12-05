//! A player's market value follows the player (#1539): it was set once, when he was generated,
//! and nothing moved it afterwards, so a teenager who became a star stayed cheap and a veteran in
//! decline kept his peak price.

use chrono::{TimeZone, Utc};
use domain::manager::Manager;
use ofm_core::clock::GameClock;
use ofm_core::game::Game;
use ofm_core::generator::{
    DefinitionSources, WorldGenConfig, generate_world_data_seeded_with,
    repair_opening_youth_academies,
};
use ofm_core::turn;
use ofm_core::valuation::{market_value_for, refresh_market_values};

/// A seeded compact world starting on a Monday, the day the weekly work runs.
fn monday_world() -> Game {
    let world = generate_world_data_seeded_with(
        7,
        &WorldGenConfig::compact(),
        &DefinitionSources::embedded_only(),
    );
    // 2026-07-06 is a Monday.
    let start = Utc.with_ymd_and_hms(2026, 7, 6, 0, 0, 0).unwrap();
    let mut manager = Manager::new(
        "value-mgr".to_string(),
        "Value".to_string(),
        "Manager".to_string(),
        "1980-01-01".to_string(),
        "England".to_string(),
    );
    manager.hire(world.teams[0].id.clone());
    let team_ids: Vec<String> = world.teams.iter().map(|team| team.id.clone()).collect();
    let mut game = Game::new(
        GameClock::new(start),
        manager,
        world.teams,
        world.players,
        world.staff,
        vec![],
    );
    game.seed = 7;
    game.available_staff_market_last_activity_date = Some(start.format("%Y-%m-%d").to_string());
    repair_opening_youth_academies(&mut game);
    game.league = Some(ofm_core::schedule::generate_league(
        "Value League",
        2026,
        &team_ids,
        start,
    ));
    ofm_core::season_context::refresh_game_context(&mut game);
    game
}

/// The player at `index` becomes a copy of the world's best-rated player in everything that sets
/// his rating, and keeps a price from the day he was generated.
fn made_a_star_with_a_stale_price(game: &mut Game, index: usize) -> u64 {
    let best = game
        .players
        .iter()
        .max_by_key(|player| player.ovr)
        .expect("a world has players")
        .clone();
    let player = &mut game.players[index];
    player.attributes = best.attributes.clone();
    player.position = best.position.clone();
    player.ovr = best.ovr;
    player.date_of_birth = "1999-01-01".to_string();
    player.market_value = 1_000;
    best.ovr.into()
}

/// Given a player whose rating grew since he was generated, so that his price is out of date,
/// When the values are refreshed,
/// Then his price is what a player of that rating and age is worth today.
#[test]
fn a_refresh_prices_a_player_by_his_rating_and_age_today() {
    let mut game = monday_world();
    let rating = made_a_star_with_a_stale_price(&mut game, 0);

    refresh_market_values(&mut game);

    // Born 1999-01-01, so 27 on 2026-07-06.
    assert_eq!(
        game.players[0].market_value,
        market_value_for(rating as u32, 27)
    );
}

/// Given a veteran still priced as he was at his peak,
/// When the values are refreshed,
/// Then he is priced as the thirty-six-year-old he is, far below his peak price.
#[test]
fn a_veteran_in_decline_is_no_longer_priced_at_his_peak() {
    let mut game = monday_world();
    made_a_star_with_a_stale_price(&mut game, 0);
    game.players[0].date_of_birth = "1990-01-01".to_string();
    let peak_price = market_value_for(u32::from(game.players[0].ovr), 24);
    game.players[0].market_value = peak_price;

    refresh_market_values(&mut game);

    // Born 1990-01-01, so 36 on 2026-07-06.
    assert_eq!(
        game.players[0].market_value,
        market_value_for(u32::from(game.players[0].ovr), 36)
    );
    assert!(game.players[0].market_value * 2 < peak_price);
}

/// Given a stale price and an ordinary Monday,
/// When the game plays the day,
/// Then the weekly work has repriced him.
#[test]
fn the_weekly_turn_refreshes_market_values() {
    let mut game = monday_world();
    made_a_star_with_a_stale_price(&mut game, 0);

    turn::process_day(&mut game);

    assert!(
        game.players[0].market_value > 1_000_000,
        "still {}",
        game.players[0].market_value
    );
}
