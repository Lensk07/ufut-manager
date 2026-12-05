//! What a player is worth on the transfer market (#1539).

use crate::game::Game;

/// The market value of a player of rating `ovr` and `age`: the rating squared, scaled by how many
/// years of value he has left. One formula for generation and for every later refresh, so a
/// player is priced the same way whenever he is looked at.
pub fn market_value_for(ovr: u32, age: i32) -> u64 {
    let age_factor = if age <= 23 {
        1.5
    } else if age <= 28 {
        1.2
    } else if age <= 32 {
        0.8
    } else {
        0.4
    };
    (f64::from(ovr).powi(2) * 500.0 * age_factor) as u64
}

/// Reprice every player from his rating and age today. Run weekly, after the week's training, so
/// a price moves with a player's development and with each birthday. The rating is read from his
/// attributes, the source of truth, rather than from the stored `ovr`, which is a derived copy.
pub fn refresh_market_values(game: &mut Game) {
    let today = game.clock.current_date.date_naive();
    for player in &mut game.players {
        let rating = crate::player_rating::natural_rating_from(player, &player.attributes);
        let age = domain::age::age_on_or_unknown(today, &player.date_of_birth);
        player.market_value = market_value_for(u32::from(rating), age);
    }
}
