---
name: implement
description: "Implement a piece of work based on a spec or set of tickets."
disable-model-invocation: true
---

Implement the work described by the user in the spec or tickets.

If the user passes a ticket reference, fetch it (and its spec, if any) from the issue tracker and state its title before starting. If the reference is ambiguous, ask.

Call the Skill tool with "tdd" where possible, at pre-agreed seams.

Run typechecking regularly, single test files regularly, and the full test suite once at the end.

Once done, commit your work to the current branch.

Then call the Skill tool with "code-review" to review all commits made in this session. Commit any fixes on top.

## Event-driven architecture

- No timeouts. No polling. Top-level requirement.
- Completion, cancellation, failure are typed events.
- FSM transitions carry every state change.
- Readiness comes from events and promises.
- Architecture test bans timeout APIs in source.

## Visual architecture

- HTML5 UP examples set the design standard.
- Clean responsive Hyperspace pattern required.
- Shell layout and interaction follow it.
- No bare placeholder shell passes review.
- Verify responsive behavior on dev server.
