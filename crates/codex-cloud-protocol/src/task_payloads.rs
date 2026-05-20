use crate::error::{ProtocolError, Result};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct CreateTaskRequest {
    pub raw: Value,
}

impl CreateTaskRequest {
    pub fn new(raw: Value) -> Result<Self> {
        if raw.is_object() {
            Ok(Self { raw })
        } else {
            Err(ProtocolError::UnsupportedShape)
        }
    }
}

pub fn wrap_create_task_request(raw_json: &str) -> Result<CreateTaskRequest> {
    let raw: Value = serde_json::from_str(raw_json).map_err(|_| ProtocolError::InvalidJson)?;
    CreateTaskRequest::new(raw)
}

pub fn build_minimal_create_task_request(
    environment_id: &str,
    prompt: &str,
    git_ref: &str,
    qa_mode: bool,
    best_of_n: usize,
) -> Result<CreateTaskRequest> {
    if environment_id.trim().is_empty() || prompt.is_empty() || git_ref.trim().is_empty() {
        return Err(ProtocolError::UnsupportedShape);
    }

    let mut raw = json!({
        "new_task": {
            "environment_id": environment_id,
            "branch": git_ref,
            "run_environment_in_qa_mode": qa_mode
        },
        "input_items": [{
            "type": "message",
            "role": "user",
            "content": [{ "content_type": "text", "text": prompt }]
        }]
    });

    if best_of_n > 1 {
        raw.as_object_mut()
            .expect("literal object")
            .insert("metadata".to_string(), json!({ "best_of_n": best_of_n }));
    }

    CreateTaskRequest::new(raw)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_minimal_create_task_request_shape() {
        let request =
            build_minimal_create_task_request("env_123", "Implement a small fix", "main", false, 3)
                .unwrap();
        assert_eq!(request.raw["new_task"]["environment_id"], "env_123");
        assert_eq!(request.raw["new_task"]["branch"], "main");
        assert_eq!(
            request.raw["input_items"][0]["content"][0]["text"],
            "Implement a small fix"
        );
        assert_eq!(request.raw["metadata"]["best_of_n"], 3);
    }

    #[test]
    fn wrapping_requires_json_object() {
        assert_eq!(
            wrap_create_task_request("[]").unwrap_err(),
            ProtocolError::UnsupportedShape
        );
        assert_eq!(
            wrap_create_task_request("{oops").unwrap_err(),
            ProtocolError::InvalidJson
        );
    }
}
