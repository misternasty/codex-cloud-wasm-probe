use codex_cloud_protocol::{
    build_minimal_create_task_request, create_task_path,
    extract_created_task_id as protocol_extract_created_task_id, list_tasks_path,
    normalize_list_tasks_response as protocol_normalize_list_tasks_response,
    normalize_rate_limit_response as protocol_normalize_rate_limit_response,
    parse_task_details_summary as protocol_parse_task_details_summary, requirements_path,
    task_details_path, PathStyle, ProtocolError,
};
use std::str::FromStr;
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn build_create_task_path(path_style: &str) -> Result<String, JsValue> {
    let style = parse_style(path_style)?;
    Ok(create_task_path(style).to_string())
}

#[wasm_bindgen]
pub fn build_list_tasks_path(path_style: &str) -> Result<String, JsValue> {
    let style = parse_style(path_style)?;
    Ok(list_tasks_path(style).to_string())
}

#[wasm_bindgen]
pub fn build_task_details_path(path_style: &str, task_id: &str) -> Result<String, JsValue> {
    let style = parse_style(path_style)?;
    task_details_path(style, task_id).map_err(protocol_error_to_js)
}

#[wasm_bindgen]
pub fn build_requirements_path(path_style: &str) -> Result<String, JsValue> {
    let style = parse_style(path_style)?;
    Ok(requirements_path(style).to_string())
}

#[wasm_bindgen]
pub fn extract_created_task_id(response_json: &str) -> Result<String, JsValue> {
    protocol_extract_created_task_id(response_json).map_err(protocol_error_to_js)
}

#[wasm_bindgen]
pub fn build_minimal_create_task_request_json(
    environment_id: &str,
    prompt: &str,
    git_ref: &str,
    qa_mode: bool,
    best_of_n: usize,
) -> Result<String, JsValue> {
    let request =
        build_minimal_create_task_request(environment_id, prompt, git_ref, qa_mode, best_of_n)
            .map_err(protocol_error_to_js)?;
    serde_json::to_string_pretty(&request.raw)
        .map_err(|_| JsValue::from_str("failed to serialize request JSON"))
}

#[wasm_bindgen]
pub fn parse_task_details_summary(response_json: &str) -> Result<JsValue, JsValue> {
    let summary =
        protocol_parse_task_details_summary(response_json).map_err(protocol_error_to_js)?;
    serde_wasm_bindgen::to_value(&summary)
        .map_err(|_| JsValue::from_str("failed to convert task details summary"))
}

#[wasm_bindgen]
pub fn normalize_list_tasks_response(response_json: &str) -> Result<JsValue, JsValue> {
    let summary =
        protocol_normalize_list_tasks_response(response_json).map_err(protocol_error_to_js)?;
    serde_wasm_bindgen::to_value(&summary)
        .map_err(|_| JsValue::from_str("failed to convert list tasks summary"))
}

#[wasm_bindgen]
pub fn normalize_rate_limit_response(response_json: &str) -> Result<JsValue, JsValue> {
    let summary =
        protocol_normalize_rate_limit_response(response_json).map_err(protocol_error_to_js)?;
    serde_wasm_bindgen::to_value(&summary)
        .map_err(|_| JsValue::from_str("failed to convert rate limit summary"))
}

fn parse_style(path_style: &str) -> Result<PathStyle, JsValue> {
    PathStyle::from_str(path_style).map_err(protocol_error_to_js)
}

fn protocol_error_to_js(error: ProtocolError) -> JsValue {
    JsValue::from_str(&error.to_string())
}
