use crate::error::{ProtocolError, Result};
use crate::tasks::TaskStatus;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;

pub fn extract_created_task_id(json: &str) -> Result<String> {
    let value: Value = serde_json::from_str(json).map_err(|_| ProtocolError::InvalidJson)?;
    value
        .get("task")
        .and_then(|task| task.get("id"))
        .and_then(Value::as_str)
        .or_else(|| value.get("id").and_then(Value::as_str))
        .filter(|id| !id.is_empty())
        .map(str::to_string)
        .ok_or(ProtocolError::MissingTaskId)
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct ListTasksSummary {
    pub tasks: Vec<TaskListItemSummary>,
    pub cursor: Option<String>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct TaskListItemSummary {
    pub id: String,
    pub title: String,
    pub status: TaskStatus,
    pub updated_at: Option<f64>,
    pub created_at: Option<f64>,
    pub archived: bool,
    pub has_unread_turn: bool,
    pub environment_label: Option<String>,
    pub files_changed: Option<usize>,
    pub lines_added: Option<usize>,
    pub lines_removed: Option<usize>,
    pub is_review: bool,
    pub attempt_total: Option<usize>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct TaskDetailsSummary {
    pub task_id: Option<String>,
    pub title: Option<String>,
    pub user_prompt: Option<String>,
    pub assistant_messages: Vec<String>,
    pub unified_diff: Option<String>,
    pub assistant_error: Option<String>,
    pub current_assistant_turn_id: Option<String>,
    pub sibling_turn_ids: Vec<String>,
    pub attempt_placement: Option<i64>,
    pub turn_status: Option<String>,
}

#[derive(Debug, Deserialize)]
struct ListTasksWire {
    #[serde(default)]
    items: Vec<TaskListItemWire>,
    #[serde(default)]
    cursor: Option<String>,
}

#[derive(Debug, Deserialize)]
struct TaskListItemWire {
    id: String,
    title: String,
    #[serde(default)]
    updated_at: Option<f64>,
    #[serde(default)]
    created_at: Option<f64>,
    #[serde(default)]
    archived: bool,
    #[serde(default)]
    has_unread_turn: bool,
    #[serde(default)]
    task_status_display: Option<HashMap<String, Value>>,
    #[serde(default)]
    pull_requests: Option<Vec<Value>>,
    #[serde(default)]
    external_pull_requests: Option<Vec<Value>>,
}

#[derive(Debug, Deserialize)]
struct TaskDetailsWire {
    #[serde(default)]
    task: Option<TaskMetadataWire>,
    #[serde(default)]
    current_user_turn: Option<TurnWire>,
    #[serde(default)]
    current_assistant_turn: Option<TurnWire>,
    #[serde(default)]
    current_diff_task_turn: Option<TurnWire>,
}

#[derive(Debug, Deserialize)]
struct TaskMetadataWire {
    #[serde(default)]
    id: Option<String>,
    #[serde(default)]
    title: Option<String>,
}

#[derive(Clone, Debug, Default, Deserialize)]
struct TurnWire {
    #[serde(default)]
    id: Option<String>,
    #[serde(default)]
    attempt_placement: Option<i64>,
    #[serde(default, rename = "turn_status")]
    turn_status: Option<String>,
    #[serde(default)]
    sibling_turn_ids: Vec<String>,
    #[serde(default)]
    input_items: Vec<TurnItemWire>,
    #[serde(default)]
    output_items: Vec<TurnItemWire>,
    #[serde(default)]
    worklog: Option<WorklogWire>,
    #[serde(default)]
    error: Option<TurnErrorWire>,
}

#[derive(Clone, Debug, Default, Deserialize)]
struct TurnItemWire {
    #[serde(rename = "type", default)]
    kind: String,
    #[serde(default)]
    role: Option<String>,
    #[serde(default)]
    content: Vec<ContentFragmentWire>,
    #[serde(default)]
    diff: Option<String>,
    #[serde(default)]
    output_diff: Option<DiffPayloadWire>,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(untagged)]
enum ContentFragmentWire {
    Structured(StructuredContentWire),
    Text(String),
}

#[derive(Clone, Debug, Default, Deserialize)]
struct StructuredContentWire {
    #[serde(default)]
    content_type: Option<String>,
    #[serde(default)]
    text: Option<String>,
}

#[derive(Clone, Debug, Default, Deserialize)]
struct DiffPayloadWire {
    #[serde(default)]
    diff: Option<String>,
}

#[derive(Clone, Debug, Default, Deserialize)]
struct WorklogWire {
    #[serde(default)]
    messages: Vec<WorklogMessageWire>,
}

#[derive(Clone, Debug, Default, Deserialize)]
struct WorklogMessageWire {
    #[serde(default)]
    author: Option<AuthorWire>,
    #[serde(default)]
    content: Option<WorklogContentWire>,
}

#[derive(Clone, Debug, Default, Deserialize)]
struct AuthorWire {
    #[serde(default)]
    role: Option<String>,
}

#[derive(Clone, Debug, Default, Deserialize)]
struct WorklogContentWire {
    #[serde(default)]
    parts: Vec<ContentFragmentWire>,
}

#[derive(Clone, Debug, Default, Deserialize)]
struct TurnErrorWire {
    #[serde(default)]
    code: Option<String>,
    #[serde(default)]
    message: Option<String>,
}

pub fn normalize_list_tasks_response(json: &str) -> Result<ListTasksSummary> {
    let wire: ListTasksWire = serde_json::from_str(json).map_err(|_| ProtocolError::InvalidJson)?;
    let tasks = wire.items.into_iter().map(map_list_item).collect();
    Ok(ListTasksSummary {
        tasks,
        cursor: wire.cursor,
    })
}

pub fn parse_task_details_summary(json: &str) -> Result<TaskDetailsSummary> {
    let wire: TaskDetailsWire =
        serde_json::from_str(json).map_err(|_| ProtocolError::InvalidJson)?;
    let user_prompt = wire
        .current_user_turn
        .as_ref()
        .and_then(TurnWire::user_prompt);
    let mut assistant_messages = Vec::new();
    for turn in [
        wire.current_diff_task_turn.as_ref(),
        wire.current_assistant_turn.as_ref(),
    ]
    .into_iter()
    .flatten()
    {
        assistant_messages.extend(turn.message_texts());
    }

    let unified_diff = [
        wire.current_diff_task_turn.as_ref(),
        wire.current_assistant_turn.as_ref(),
    ]
    .into_iter()
    .flatten()
    .find_map(TurnWire::unified_diff);

    let assistant_turn = wire.current_assistant_turn.as_ref();
    Ok(TaskDetailsSummary {
        task_id: wire.task.as_ref().and_then(|task| task.id.clone()),
        title: wire.task.as_ref().and_then(|task| task.title.clone()),
        user_prompt,
        assistant_messages,
        unified_diff,
        assistant_error: assistant_turn.and_then(TurnWire::error_summary),
        current_assistant_turn_id: assistant_turn.and_then(|turn| turn.id.clone()),
        sibling_turn_ids: assistant_turn
            .map(|turn| turn.sibling_turn_ids.clone())
            .unwrap_or_default(),
        attempt_placement: assistant_turn.and_then(|turn| turn.attempt_placement),
        turn_status: assistant_turn.and_then(|turn| turn.turn_status.clone()),
    })
}

fn map_list_item(src: TaskListItemWire) -> TaskListItemSummary {
    let status_display = src.task_status_display.as_ref();
    let diff = diff_summary_from_status_display(status_display);
    TaskListItemSummary {
        id: src.id,
        title: src.title,
        status: map_status(status_display),
        updated_at: src.updated_at,
        created_at: src.created_at,
        archived: src.archived,
        has_unread_turn: src.has_unread_turn,
        environment_label: env_label_from_status_display(status_display),
        files_changed: diff.map(|summary| summary.files_changed),
        lines_added: diff.map(|summary| summary.lines_added),
        lines_removed: diff.map(|summary| summary.lines_removed),
        is_review: src
            .pull_requests
            .as_ref()
            .or(src.external_pull_requests.as_ref())
            .is_some_and(|prs| !prs.is_empty()),
        attempt_total: attempt_total_from_status_display(status_display),
    }
}

#[derive(Clone, Copy)]
struct DiffSummary {
    files_changed: usize,
    lines_added: usize,
    lines_removed: usize,
}

fn map_status(v: Option<&HashMap<String, Value>>) -> TaskStatus {
    let Some(map) = v else {
        return TaskStatus::Pending;
    };

    if let Some(turn) = map
        .get("latest_turn_status_display")
        .and_then(Value::as_object)
        .and_then(|turn| turn.get("turn_status"))
        .and_then(Value::as_str)
    {
        return match turn {
            "failed" | "cancelled" => TaskStatus::Error,
            "completed" => TaskStatus::Ready,
            "in_progress" | "pending" => TaskStatus::Pending,
            _ => TaskStatus::Pending,
        };
    }

    match map.get("state").and_then(Value::as_str) {
        Some("pending") => TaskStatus::Pending,
        Some("ready") => TaskStatus::Ready,
        Some("applied") => TaskStatus::Applied,
        Some("error") => TaskStatus::Error,
        _ => TaskStatus::Pending,
    }
}

fn env_label_from_status_display(v: Option<&HashMap<String, Value>>) -> Option<String> {
    v?.get("environment_label")
        .and_then(Value::as_str)
        .map(str::to_string)
}

fn diff_summary_from_status_display(v: Option<&HashMap<String, Value>>) -> Option<DiffSummary> {
    let latest = v?
        .get("latest_turn_status_display")
        .and_then(Value::as_object)?;
    let stats = latest.get("diff_stats").and_then(Value::as_object)?;
    Some(DiffSummary {
        files_changed: stats
            .get("files_modified")
            .and_then(Value::as_i64)
            .unwrap_or_default()
            .max(0) as usize,
        lines_added: stats
            .get("lines_added")
            .and_then(Value::as_i64)
            .unwrap_or_default()
            .max(0) as usize,
        lines_removed: stats
            .get("lines_removed")
            .and_then(Value::as_i64)
            .unwrap_or_default()
            .max(0) as usize,
    })
}

fn attempt_total_from_status_display(v: Option<&HashMap<String, Value>>) -> Option<usize> {
    let latest = v?
        .get("latest_turn_status_display")
        .and_then(Value::as_object)?;
    latest
        .get("sibling_turn_ids")
        .and_then(Value::as_array)
        .map(|siblings| siblings.len().saturating_add(1))
}

impl ContentFragmentWire {
    fn text(&self) -> Option<&str> {
        match self {
            Self::Structured(inner) => {
                if inner
                    .content_type
                    .as_deref()
                    .map(|kind| kind.eq_ignore_ascii_case("text"))
                    .unwrap_or(false)
                {
                    inner.text.as_deref().filter(|text| !text.is_empty())
                } else {
                    None
                }
            }
            Self::Text(raw) => {
                if raw.trim().is_empty() {
                    None
                } else {
                    Some(raw)
                }
            }
        }
    }
}

impl TurnItemWire {
    fn text_values(&self) -> impl Iterator<Item = String> + '_ {
        self.content
            .iter()
            .filter_map(|fragment| fragment.text().map(str::to_string))
    }

    fn diff_text(&self) -> Option<String> {
        if self.kind == "output_diff" {
            self.diff.as_ref().filter(|diff| !diff.is_empty()).cloned()
        } else if self.kind == "pr" {
            self.output_diff
                .as_ref()
                .and_then(|payload| payload.diff.as_ref())
                .filter(|diff| !diff.is_empty())
                .cloned()
        } else {
            None
        }
    }
}

impl TurnWire {
    fn unified_diff(&self) -> Option<String> {
        self.output_items.iter().find_map(TurnItemWire::diff_text)
    }

    fn message_texts(&self) -> Vec<String> {
        let mut out = self
            .output_items
            .iter()
            .filter(|item| item.kind == "message")
            .flat_map(TurnItemWire::text_values)
            .collect::<Vec<_>>();

        if let Some(worklog) = &self.worklog {
            for message in &worklog.messages {
                if message.is_assistant() {
                    out.extend(message.text_values());
                }
            }
        }

        out
    }

    fn user_prompt(&self) -> Option<String> {
        let parts = self
            .input_items
            .iter()
            .filter(|item| item.kind == "message")
            .filter(|item| {
                item.role
                    .as_deref()
                    .map(|role| role.eq_ignore_ascii_case("user"))
                    .unwrap_or(true)
            })
            .flat_map(TurnItemWire::text_values)
            .collect::<Vec<_>>();

        if parts.is_empty() {
            None
        } else {
            Some(parts.join("\n\n"))
        }
    }

    fn error_summary(&self) -> Option<String> {
        self.error.as_ref().and_then(TurnErrorWire::summary)
    }
}

impl WorklogMessageWire {
    fn is_assistant(&self) -> bool {
        self.author
            .as_ref()
            .and_then(|author| author.role.as_deref())
            .map(|role| role.eq_ignore_ascii_case("assistant"))
            .unwrap_or(false)
    }

    fn text_values(&self) -> Vec<String> {
        self.content
            .as_ref()
            .map(|content| {
                content
                    .parts
                    .iter()
                    .filter_map(|fragment| fragment.text().map(str::to_string))
                    .collect()
            })
            .unwrap_or_default()
    }
}

impl TurnErrorWire {
    fn summary(&self) -> Option<String> {
        let code = self.code.as_deref().unwrap_or("");
        let message = self.message.as_deref().unwrap_or("");
        match (code.is_empty(), message.is_empty()) {
            (true, true) => None,
            (false, true) => Some(code.to_string()),
            (true, false) => Some(message.to_string()),
            (false, false) => Some(format!("{code}: {message}")),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_created_task_id_like_upstream() {
        assert_eq!(
            extract_created_task_id(r#"{"task":{"id":"task_nested"},"id":"task_top"}"#).unwrap(),
            "task_nested"
        );
        assert_eq!(
            extract_created_task_id(r#"{"id":"task_top"}"#).unwrap(),
            "task_top"
        );
        assert_eq!(
            extract_created_task_id(r#"{"task":{}}"#).unwrap_err(),
            ProtocolError::MissingTaskId
        );
    }

    #[test]
    fn invalid_json_is_reported() {
        assert_eq!(
            extract_created_task_id("{oops").unwrap_err(),
            ProtocolError::InvalidJson
        );
        assert_eq!(
            normalize_list_tasks_response("{oops").unwrap_err(),
            ProtocolError::InvalidJson
        );
        assert_eq!(
            parse_task_details_summary("{oops").unwrap_err(),
            ProtocolError::InvalidJson
        );
    }

    #[test]
    fn parses_task_detail_fixture_summary() {
        let json = include_str!("../../../fixtures/task-details-response.sample.json");
        let summary = parse_task_details_summary(json).unwrap();
        assert_eq!(summary.task_id.as_deref(), Some("task_123"));
        assert_eq!(summary.title.as_deref(), Some("Refactor cloud task client"));
        assert_eq!(
            summary.user_prompt.as_deref(),
            Some("First line\n\nSecond line")
        );
        assert_eq!(summary.assistant_messages, vec!["Assistant response"]);
        assert!(summary.unified_diff.unwrap().contains("diff --git"));
    }

    #[test]
    fn normalizes_task_list_fixture() {
        let json = include_str!("../../../fixtures/list-tasks-response.sample.json");
        let summary = normalize_list_tasks_response(json).unwrap();
        assert_eq!(summary.tasks.len(), 2);
        assert_eq!(summary.cursor.as_deref(), Some("cursor_next"));
        assert_eq!(summary.tasks[0].status, TaskStatus::Ready);
        assert_eq!(
            summary.tasks[0].environment_label.as_deref(),
            Some("Demo env")
        );
        assert_eq!(summary.tasks[0].files_changed, Some(2));
    }
}
