use crate::error::{ProtocolError, Result};
use serde::{Deserialize, Serialize};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct RateLimitSnapshot {
    pub limit_id: Option<String>,
    pub limit_name: Option<String>,
    pub primary: Option<RateLimitWindow>,
    pub secondary: Option<RateLimitWindow>,
    pub credits: Option<CreditsSnapshot>,
    pub plan_type: Option<String>,
    pub rate_limit_reached_type: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct RateLimitWindow {
    pub used_percent: f64,
    pub window_minutes: Option<i64>,
    pub resets_at: Option<i64>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct CreditsSnapshot {
    pub has_credits: bool,
    pub unlimited: bool,
    pub balance: Option<String>,
}

#[derive(Debug, Deserialize)]
struct RateLimitStatusPayloadWire {
    #[serde(default)]
    plan_type: Option<String>,
    #[serde(default)]
    rate_limit: Option<RateLimitStatusDetailsWire>,
    #[serde(default)]
    credits: Option<CreditStatusDetailsWire>,
    #[serde(default)]
    additional_rate_limits: Option<Vec<AdditionalRateLimitDetailsWire>>,
    #[serde(default)]
    rate_limit_reached_type: Option<RateLimitReachedTypeWire>,
}

#[derive(Debug, Deserialize)]
struct RateLimitStatusDetailsWire {
    #[serde(default)]
    primary_window: Option<RateLimitWindowSnapshotWire>,
    #[serde(default)]
    secondary_window: Option<RateLimitWindowSnapshotWire>,
}

#[derive(Debug, Deserialize)]
struct RateLimitWindowSnapshotWire {
    used_percent: i32,
    limit_window_seconds: i32,
    #[serde(default)]
    reset_at: Option<i32>,
}

#[derive(Debug, Deserialize)]
struct CreditStatusDetailsWire {
    #[serde(default)]
    has_credits: bool,
    #[serde(default)]
    unlimited: bool,
    #[serde(default)]
    balance: Option<String>,
}

#[derive(Debug, Deserialize)]
struct AdditionalRateLimitDetailsWire {
    limit_name: String,
    metered_feature: String,
    #[serde(default)]
    rate_limit: Option<RateLimitStatusDetailsWire>,
}

#[derive(Debug, Deserialize)]
struct RateLimitReachedTypeWire {
    #[serde(rename = "type")]
    kind: String,
}

pub fn normalize_rate_limit_response(json: &str) -> Result<Vec<RateLimitSnapshot>> {
    let payload: RateLimitStatusPayloadWire =
        serde_json::from_str(json).map_err(|_| ProtocolError::InvalidJson)?;
    let mut snapshots = vec![make_snapshot(
        Some("codex".to_string()),
        None,
        payload.rate_limit.as_ref(),
        payload.credits.as_ref(),
        payload.plan_type.clone(),
        payload
            .rate_limit_reached_type
            .as_ref()
            .map(|reached| reached.kind.clone()),
    )];

    if let Some(additional) = payload.additional_rate_limits.as_ref() {
        snapshots.extend(additional.iter().map(|details| {
            make_snapshot(
                Some(details.metered_feature.clone()),
                Some(details.limit_name.clone()),
                details.rate_limit.as_ref(),
                None,
                payload.plan_type.clone(),
                None,
            )
        }));
    }

    Ok(snapshots)
}

fn make_snapshot(
    limit_id: Option<String>,
    limit_name: Option<String>,
    rate_limit: Option<&RateLimitStatusDetailsWire>,
    credits: Option<&CreditStatusDetailsWire>,
    plan_type: Option<String>,
    rate_limit_reached_type: Option<String>,
) -> RateLimitSnapshot {
    RateLimitSnapshot {
        limit_id,
        limit_name,
        primary: rate_limit.and_then(|details| map_window(details.primary_window.as_ref())),
        secondary: rate_limit.and_then(|details| map_window(details.secondary_window.as_ref())),
        credits: credits.map(|details| CreditsSnapshot {
            has_credits: details.has_credits,
            unlimited: details.unlimited,
            balance: details.balance.clone(),
        }),
        plan_type,
        rate_limit_reached_type,
    }
}

fn map_window(window: Option<&RateLimitWindowSnapshotWire>) -> Option<RateLimitWindow> {
    let window = window?;
    Some(RateLimitWindow {
        used_percent: f64::from(window.used_percent),
        window_minutes: window_minutes_from_seconds(window.limit_window_seconds),
        resets_at: window.reset_at.map(i64::from),
    })
}

fn window_minutes_from_seconds(seconds: i32) -> Option<i64> {
    if seconds <= 0 {
        None
    } else {
        let seconds = i64::from(seconds);
        Some((seconds + 59) / 60)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalizes_rate_limit_fixture() {
        let json = include_str!("../../../fixtures/rate-limit-response.sample.json");
        let snapshots = normalize_rate_limit_response(json).unwrap();
        assert_eq!(snapshots.len(), 2);
        assert_eq!(snapshots[0].limit_id.as_deref(), Some("codex"));
        assert_eq!(
            snapshots[0].primary.as_ref().unwrap().window_minutes,
            Some(300)
        );
        assert_eq!(
            snapshots[0].rate_limit_reached_type.as_deref(),
            Some("rate_limit_reached")
        );
        assert_eq!(snapshots[1].limit_id.as_deref(), Some("codex_review"));
    }
}
