---
status: draft
project: ai-champion-hub
type: spec
---

# Spec: `ixs_incident_create` for the ServiceNow IXS connector

**For:** Albion Dani (ServiceNow platform)
**From:** Anson Washington
**Date:** 2026-10-07

## Note to Albion

Albion, the ServiceNow IXS connector can look up and update incidents, but it can't create one. The AI Champion Hub needs that. Every use case on the board should be able to open a Business Applications incident for the AI team in one click, as the person clicking.

Today we work around it two ways. The hub opens a prefilled `incident.do` form in a new tab, or files a General IT Help Request instead, which is the wrong record type. Below is a tool that matches the rest of the `ixs_*` set: preview first, then a confirmed create, running with the signed-in user's own permissions. Change anything that doesn't fit how you built the others.

## What it does

Creates ONE incident. It's the create side of `ixs_incident_update` and follows the same rules: preview first, show every field, then a confirmed create, running as the signed-in user.

## Input (`request_body`)

| Field | Required | Rules |
|---|---|---|
| `short_description` | Yes | Max 160 characters. |
| `description` | Yes | Max 4000 characters. Written once at create. The update tool can't change it later. |
| `caller` | No | Name or email. Defaults to the signed-in user. Must resolve to exactly one active `sys_user`. If none or more than one match, reject and list the matches. |
| `category` | Yes | Active incident category. A rejected value comes back with the valid list, same as the update tool. |
| `subcategory` | Yes when the category has active subcategories | Must be active for that category. A rejected value comes back with that category's valid list. |
| `impact` | No | 1 High, 2 Medium, 3 Low. Default 3. |
| `urgency` | No | 1 High, 2 Medium, 3 Low. Default 3. Priority follows from impact and urgency, same as the update tool. |
| `assignment_group` | No | Full name (`SNOW-ASG-AI_IT`) or team part (`AI IT`). Must be an active fulfiller group. Reject role-only groups (Admins, CAB, Finance, Problem roles). If omitted, use whatever assignment rules apply. |
| `assigned_to` | No | Name or email. Must be a member of `assignment_group`, same check as the update tool. |
| `contact_type` | No | Default `self-service`. |
| `work_notes` | No | Internal note added at create. Max 4000 characters. |
| `parent_incident` | No | INC number, for a duplicate of an open outage. |
| `preview` | Yes | `"true"` validates and returns the preview without writing. `"false"` creates. |
| `confirmation` | On create | The value the preview returned for these same fields. |

## Safety rules (same pattern as the other `ixs_*` tools)

1. **Preview always comes first.** A preview returns every resolved value: caller name and email, group, assignee, category, subcategory, and computed priority. It also returns any warnings and a `confirmation`.
2. **Create needs the confirmation.** A create with `preview=false` is rejected unless `confirmation` matches a preview of the same fields. Bind it to a hash of the fields and expire it after 10 minutes. Changing any field means previewing again.
3. **High priority needs an extra step.** If impact and urgency work out to P1 or P2, the preview should state it plainly, and the create still needs the confirmation. That matches the update tool's rule for raising priority.
4. **Possible duplicates are flagged.** The preview warns when the same caller has an open incident with a similar short description from the last 7 days, and lists the numbers. It warns only and doesn't block.
5. **Validation failures write nothing.** The error says which field failed and lists the valid values.
6. **It runs as the signed-in user.** It uses their own ServiceNow permissions, with no service account behind it.

## Response

Shape it like the other tools, under `result`:

```
{'result': {
  'preview': True | False,
  'number': 'INC00xxxxx',            # create only
  'sys_id': '...',                    # create only
  'link': 'https://ixsihllc.service-now.com/incident.do?sys_id=...',   # create only
  'fields': {'short_description', 'category', 'subcategory', 'impact', 'urgency', 'priority',
             'assignment_group', 'assigned_to', 'caller', 'caller_email', 'contact_type'},
  'warnings': [ ... ],
  'confirmation': '...'               # preview only
}}
```

The hub reads `number` and `confirmation` from this. Keep both names stable once it ships.

## Audit

- Add a work note on every create: `Created through the ServiceNow IXS connector by <signed-in user>`. If the client passes its own `work_notes`, put that text after the stamp.
- A source tag would let us report on hub-created tickets, either a `u_source` field or a fixed `contact_type`. Your call on which.

## Open questions for you

1. **Champion permissions.** Can self-service users (the champions) create an incident through the Table API, or only through the portal's Report an Issue form? If only through the form, should the tool create through that form instead, so the create runs under the same rules it does today?
2. **Assignment rules.** When the client passes `assignment_group`, does it override the instance's assignment rules, or should the rules win?
3. **Field names.** Is `caller` the right input name, or should it be `caller_id`, to match how you named the update tool's fields?
4. **Default group.** Should a missing `assignment_group` default to `SNOW-ASG-Service_Desk`, or follow the assignment rules?

## Tests

| Case | Expected |
|---|---|
| Preview with valid fields | All resolved values, priority, no warnings, a confirmation |
| Create with that confirmation | New INC with the same fields, a work note, and a link |
| Create with no confirmation | Rejected, nothing written |
| Create after changing any field | Rejected: confirmation mismatch |
| Create after 10 minutes | Rejected: confirmation expired |
| Subcategory not valid for the category | Rejected, with the valid list |
| Role-only group (`SNOW-ASG-CAB`) | Rejected |
| Assignee not in the group | Rejected, same message as the update tool |
| Caller matches two users | Rejected, with both listed |
| Impact 1 and urgency 1 | Preview says P1 and still needs the confirmation |
| Same caller and similar short description open in the last 7 days | Warning with the matching INC numbers; create still allowed |
| Signed-in user can't create incidents | The ACL error passes through; nothing written |

## How the hub will use it

From the use case dialog, it previews with:
- caller: the AI Champion named on the use case
- category `Business Applications`, subcategory `Integration / Interface` (both the default; the user can change the subcategory)
- the chosen group, default `SNOW-ASG-AI_IT`
- the use case details as the description

Setting the caller is the main reason this needs to be a create tool. The update tool can't change the caller, and a prefilled `incident.do` link can't set it either, because it needs the user's sys_id.

It shows the preview, creates on a second click, and links the INC to the use case. The page's connector permission then adds `ixs_incident_create` and drops the open-the-form-and-paste-the-number step.
