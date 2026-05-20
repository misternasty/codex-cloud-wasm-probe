import createTaskRequest from "../../fixtures/create-task-request.sample.json?raw";
import createTaskResponse from "../../fixtures/create-task-response.sample.json?raw";
import listTasksResponse from "../../fixtures/list-tasks-response.sample.json?raw";
import taskDetailsResponse from "../../fixtures/task-details-response.sample.json?raw";
import rateLimitResponse from "../../fixtures/rate-limit-response.sample.json?raw";

export type FixtureKind = "create" | "list" | "details" | "rate";

export interface DemoFixture {
  id: string;
  label: string;
  kind: FixtureKind;
  json: string;
}

export const fixtures: DemoFixture[] = [
  {
    id: "create-request",
    label: "Create task request",
    kind: "create",
    json: createTaskRequest
  },
  {
    id: "create-response",
    label: "Create task response",
    kind: "create",
    json: createTaskResponse
  },
  {
    id: "list-response",
    label: "List tasks response",
    kind: "list",
    json: listTasksResponse
  },
  {
    id: "details-response",
    label: "Task details response",
    kind: "details",
    json: taskDetailsResponse
  },
  {
    id: "rate-limit-response",
    label: "Rate limit response",
    kind: "rate",
    json: rateLimitResponse
  }
];

