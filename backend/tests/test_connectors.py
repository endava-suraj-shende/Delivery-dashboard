"""Connector layer: normalised work items -> Jira-shaped issues, file import mapping, native field mapping."""
from __future__ import annotations

from datetime import date, datetime

import pytest

from app.core.exceptions import ValidationFailedError
from app.services.connectors import CATALOG, ConnectorConfig, WorkItem, to_issue
from app.services.connectors.azure_devops import AzureDevOpsConnector
from app.services.connectors.generic_import import infer_mapping, parse_history, read_rows, to_work_items
from app.services.connectors.github_issues import GitHubIssuesConnector


def test_to_issue_renders_jira_shape_with_changelog():
    w = WorkItem(key="ADO-7", title="Checkout", status="Done", assignee="Ana", item_type="User Story",
                 created=datetime(2026, 1, 1, 9), updated=datetime(2026, 1, 9), resolved=datetime(2026, 1, 9), due=date(2026, 1, 15),
                 url="https://dev.azure.com/o/p/_workitems/edit/7", project="Phoenix", sprint="Sprint 12", sprint_end=date(2026, 1, 14),
                 parent_key="ADO-1", parent_title="Payments epic", labels=["backend"], story_points=5,
                 history=[(datetime(2026, 1, 1, 9), "New"), (datetime(2026, 1, 3), "Active"), (datetime(2026, 1, 3), "Active"), (datetime(2026, 1, 9), "Done")])
    issue = to_issue(w)
    f = issue["fields"]
    assert issue["key"] == "ADO-7" and issue["_url"].endswith("/7")
    assert f["status"]["name"] == "Done" and f["assignee"]["displayName"] == "Ana" and f["issuetype"]["name"] == "User Story"
    assert f["duedate"] == "2026-01-15" and f["parent"]["fields"]["summary"] == "Payments epic" and f["parent"]["fields"]["issuetype"]["name"] == "Epic"
    assert f["connector_sprint"][0]["name"] == "Sprint 12" and f["connector_points"] == 5
    tos = [h["items"][0]["toString"] for h in issue["changelog"]["histories"]]
    assert tos == ["New", "Active", "Done"]  # duplicate consecutive status collapsed


def test_import_infers_columns_from_common_export_headers():
    m = infer_mapping(["Issue ID", "Title", "State", "Assignee", "Created At", "Closed At", "Due Date", "Milestone", "Labels", "Web URL", "Weight"])
    assert m["key"] == "Issue ID" and m["title"] == "Title" and m["status"] == "State" and m["assignee"] == "Assignee"
    assert m["created"] == "Created At" and m["resolved"] == "Closed At" and m["due"] == "Due Date"
    assert m["sprint"] == "Milestone" and m["labels"] == "Labels" and m["url"] == "Web URL"


def test_import_csv_rows_become_work_items_with_synthetic_history():
    csv = ("Issue ID,Title,State,Assignee,Created At,Closed At,Due Date,Labels\n"
           "101,Fix login,Closed,Ana Silva,2026-02-01,2026-02-05,2026-02-10,\"bug, auth\"\n"
           "102,New report,Open,,2026-02-03,,,\n").encode()
    rows = read_rows(csv, "gitlab.csv")
    items, mapping, warnings = to_work_items(rows, "Client X")
    assert len(items) == 2 and mapping["key"] == "Issue ID"
    first = items[0]
    assert first.key == "CLIENT-101" and first.assignee == "Ana Silva" and first.labels == ["bug", "auth"] and first.due == date(2026, 2, 10)
    assert [s for _, s in first.history] == ["Open", "Closed"]
    assert items[1].status == "Open" and items[1].history[0][1] == "Open"
    issue = to_issue(first)
    assert issue["fields"]["resolutiondate"].startswith("2026-02-05")


def test_import_json_with_items_wrapper_and_explicit_mapping():
    payload = b'{"items": [{"ref": "LIN-9", "name": "Design", "stage": "In Progress", "owner": {"name": "Raj"}, "opened": "2026-03-01T10:00:00Z"}]}'
    rows = read_rows(payload, "linear.json")
    items, mapping, _ = to_work_items(rows, "Linear", {"key": "ref"})
    assert items[0].key == "LIN-9" and items[0].title == "Design" and items[0].status == "In Progress" and items[0].assignee == "Raj"
    assert mapping["key"] == "ref" and mapping["status"] == "stage"


def test_import_requires_key_and_status_columns():
    with pytest.raises(ValidationFailedError):
        to_work_items([{"foo": 1, "bar": 2}], "X")


def test_parse_history_formats():
    hist = parse_history("2026-01-03 In Progress; 2026-01-10 10:30 Done")
    assert [(h[0].date().isoformat(), h[1]) for h in hist] == [("2026-01-03", "In Progress"), ("2026-01-10", "Done")]
    hist2 = parse_history([{"date": "2026-01-01", "status": "To Do"}, {"when": "2026-01-02", "to": "Done"}])
    assert [h[1] for h in hist2] == ["To Do", "Done"]


def test_azure_devops_mapping():
    cfg = ConnectorConfig(id="x", kind="azure_devops", label="ADO", base_url="https://dev.azure.com/org", project="Phoenix Mobile")
    item = {"id": 42, "fields": {"System.Title": "Build cart", "System.State": "Active", "System.AssignedTo": {"displayName": "Lee Wong"},
                                 "System.WorkItemType": "User Story", "System.CreatedDate": "2026-01-01T08:00:00Z", "System.ChangedDate": "2026-01-05T08:00:00Z",
                                 "Microsoft.VSTS.Scheduling.TargetDate": "2026-01-20T00:00:00Z", "System.IterationPath": "Phoenix Mobile\\Sprint 3",
                                 "System.AreaPath": "Phoenix Mobile\\Checkout", "System.Tags": "mobile; payments", "System.Parent": 7,
                                 "Microsoft.VSTS.Scheduling.StoryPoints": 3, "System.TeamProject": "Phoenix Mobile"}}
    w = AzureDevOpsConnector._to_item(cfg, item, {7: "Checkout epic"}, [(datetime(2026, 1, 1, 8), "New"), (datetime(2026, 1, 2), "Active")])
    assert w.key == "PHOENI-42" and w.sprint == "Sprint 3" and w.components == ["Checkout"] and w.labels == ["mobile", "payments"]
    assert w.parent_title == "Checkout epic" and w.due == date(2026, 1, 20) and w.story_points == 3 and w.assignee == "Lee Wong"
    assert w.url.endswith("/_workitems/edit/42") and [s for _, s in w.history] == ["New", "Active"]


def test_github_issue_mapping_status_from_labels_and_closed():
    cfg = ConnectorConfig(id="g", kind="github_issues", label="GH", project="acme/shop")
    open_issue = {"number": 5, "title": "Slow search", "labels": [{"name": "bug"}, {"name": "status: in review"}], "assignee": {"login": "ana"},
                  "created_at": "2026-02-01T00:00:00Z", "updated_at": "2026-02-03T00:00:00Z", "closed_at": None,
                  "milestone": {"title": "v2.1", "due_on": "2026-02-28T00:00:00Z"}, "html_url": "https://github.com/acme/shop/issues/5"}
    w = GitHubIssuesConnector._to_item(cfg, open_issue)
    assert w.key == "SHOP-5" and w.status == "In Review" and w.item_type == "Bug" and w.sprint == "v2.1" and w.due == date(2026, 2, 28)
    assert w.labels == ["bug"] and [s for _, s in w.history] == ["Open", "In Review"]
    closed = dict(open_issue, number=6, labels=[], closed_at="2026-02-04T00:00:00Z", assignee=None)
    w2 = GitHubIssuesConnector._to_item(cfg, closed)
    assert w2.status == "Done" and w2.resolved == datetime(2026, 2, 4) and [s for _, s in w2.history] == ["Open", "Done"]


def test_catalog_lists_native_and_import_kinds():
    kinds = {c["kind"]: c["mode"] for c in CATALOG}
    assert kinds == {"jira": "native", "azure_devops": "native", "github_issues": "native", "import": "import"}
