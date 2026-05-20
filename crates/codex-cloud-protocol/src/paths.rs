use crate::error::{ProtocolError, Result};
use std::str::FromStr;

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum PathStyle {
    CodexApi,
    ChatGptApi,
}

impl FromStr for PathStyle {
    type Err = ProtocolError;

    fn from_str(raw: &str) -> Result<Self> {
        match raw.trim().to_ascii_lowercase().as_str() {
            "codexapi" | "codex-api" | "codex_api" | "api/codex" | "/api/codex" => {
                Ok(Self::CodexApi)
            }
            "chatgptapi" | "chatgpt-api" | "chatgpt_api" | "wham" | "/wham" => Ok(Self::ChatGptApi),
            _ => Err(ProtocolError::InvalidPathArgument),
        }
    }
}

pub fn create_task_path(style: PathStyle) -> &'static str {
    match style {
        PathStyle::CodexApi => "/api/codex/tasks",
        PathStyle::ChatGptApi => "/wham/tasks",
    }
}

pub fn list_tasks_path(style: PathStyle) -> &'static str {
    match style {
        PathStyle::CodexApi => "/api/codex/tasks/list",
        PathStyle::ChatGptApi => "/wham/tasks/list",
    }
}

pub fn task_details_path(style: PathStyle, task_id: &str) -> Result<String> {
    validate_path_segment(task_id)?;
    Ok(match style {
        PathStyle::CodexApi => format!("/api/codex/tasks/{task_id}"),
        PathStyle::ChatGptApi => format!("/wham/tasks/{task_id}"),
    })
}

pub fn requirements_path(style: PathStyle) -> &'static str {
    match style {
        PathStyle::CodexApi => "/api/codex/config/requirements",
        PathStyle::ChatGptApi => "/wham/config/requirements",
    }
}

fn validate_path_segment(value: &str) -> Result<()> {
    let trimmed = value.trim();
    if trimmed.is_empty()
        || trimmed != value
        || trimmed.contains('/')
        || trimmed.contains('?')
        || trimmed.contains('#')
    {
        return Err(ProtocolError::InvalidPathArgument);
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn task_paths_match_upstream_mappings() {
        assert_eq!(create_task_path(PathStyle::CodexApi), "/api/codex/tasks");
        assert_eq!(create_task_path(PathStyle::ChatGptApi), "/wham/tasks");
        assert_eq!(
            list_tasks_path(PathStyle::CodexApi),
            "/api/codex/tasks/list"
        );
        assert_eq!(list_tasks_path(PathStyle::ChatGptApi), "/wham/tasks/list");
        assert_eq!(
            task_details_path(PathStyle::CodexApi, "task_123").unwrap(),
            "/api/codex/tasks/task_123"
        );
        assert_eq!(
            task_details_path(PathStyle::ChatGptApi, "task_123").unwrap(),
            "/wham/tasks/task_123"
        );
        assert_eq!(
            requirements_path(PathStyle::CodexApi),
            "/api/codex/config/requirements"
        );
        assert_eq!(
            requirements_path(PathStyle::ChatGptApi),
            "/wham/config/requirements"
        );
    }

    #[test]
    fn rejects_unsafe_task_id_path_segments() {
        assert_eq!(
            task_details_path(PathStyle::CodexApi, "../x"),
            Err(ProtocolError::InvalidPathArgument)
        );
        assert_eq!(
            task_details_path(PathStyle::CodexApi, " task_123"),
            Err(ProtocolError::InvalidPathArgument)
        );
        assert_eq!(
            task_details_path(PathStyle::CodexApi, "task_123?x=1"),
            Err(ProtocolError::InvalidPathArgument)
        );
    }
}
