# Untrusted Input Review — illustrative findings report

This is a fictional example of the deliverable format. No customer service was reviewed and no customer result is claimed. Every figure below is invented to show the shape of the record. It does not certify a service or establish that an application is secure.

## Engagement

Example service: `example-team/ingest-api` (fictional). Scope: one service and three entry points that accept data from outside the team: a YAML configuration upload, a JSON webhook body and a Markdown comment field. Tests run against a local build at a recorded commit. Production, load testing and the wider application are outside this example.

## Entry-point map

| ID | Entry point | Parser and version | Limits found | Status in this sample |
|---|---|---|---|---|
| E01 | Configuration upload | YAML parser, pinned two minor versions behind | Request size capped; no alias, merge-key or depth limit set | Illustrative; not executed |
| E02 | Webhook body | Standard-library JSON parser | Request size capped; nesting depth unbounded | Illustrative; not executed |
| E03 | Comment field | Markdown renderer with an HTML sanitizer | Length capped; renderer timeout absent | Illustrative; not executed |

## Findings and evidence format

| ID | Observed behavior | Proposed change | Acceptance evidence | Status in this sample |
|---|---|---|---|---|
| F01 | Parse time grows roughly with the square of input size for chained merge keys in E01 | Upgrade to the release that bounds merge keys and set the limit explicitly in code | Timing table at several input sizes before and after; regression test that fails on the old version | Illustrative; not executed |
| F02 | Deeply nested arrays in E02 raise a recursion error that is caught and retried | Reject bodies past an agreed depth before parsing; remove the retry | Test input at the boundary and one past it; observed status codes | Illustrative; not executed |
| F03 | Suspected slow path in E03 | None proposed | Did not reproduce at any tested size; recorded as not reproduced | Illustrative; not executed |

## Measurement record

Each real test records the input generator, the input sizes, the commit, the machine, the measured time and peak memory per size, and the number of runs. A single slow run is not a finding. Growth is described from the recorded table, never from one point.

## Upstream reporting

When a finding sits in a third-party library, the real report names the project's disclosure policy, the date it was filed privately, what was shared and the agreed timeline with the client. The client's code, name and data stay out of the upstream report unless the client agrees otherwise. Credit and fix decisions belong to the maintainer.

## Handoff

A real engagement includes the entry-point map, the measurement record, the reviewed fixes with their regression tests, any upstream report status, a list of what was not tested and a 45-minute walkthrough. Follow-up covers defects in the agreed changes for seven calendar days. Additional entry points, new requirements and unrelated failures receive their own scope.
