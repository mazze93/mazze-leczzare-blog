---
title: "The Environment Started Thinking"
subtitle: "Stigmergy, escaped skulls, and why intentional fragility beats robustness"
description: "Stigmergy, escaped skulls, and why intentional fragility beats robustness. Cognitive architecture for AI-augmented engineering teams."
pubDate: 2026-12-16
author: "Mazze LeCzzare"
category: "Essay"
tags: ["stigmergy", "distributed cognition", "ai teams", "intentional fragility"]
readingTime: "~4 min"
heroImageOG: "/images/blog/environment-started-thinking/cognitive-architecture.jpeg"
contentType: "dispatch"
project: "intentional-fragility"
draft: false
slug: "environment-started-thinking"
---

<!-- Source: https://intentionalfragility.substack.com/p/the-environment-started-thinking, published 2026-12-16T08:38:32Z, text taken from Substack's post API on 2026-12-17. Hero image: the post's cover image, bytes unchanged, sha256 1984f26ef6ff24b98550814486a50e2a391b4b43c3b4fab08fee65ac3c32a67a. Proofreading and formatting changes are listed at the bottom of the post with the original lines quoted. -->

You sit down and the thinking is already in progress.

Not in your head.

In the git history from three weeks ago.

In the Linear ticket three people and two agents have touched.

In last night’s Claude thread the next person will open.

In the ADR written at 2 a.m. because someone knew future-them would need the trace.

This is not metaphor. Thought left the skull. It coordinates through the environment. The mechanism has a name:

stigmergy.

## Biology already solved the coordination paradox

Grassé (1959) watched termites. No central plan. No constant chatter. One insect drops mud. That deposit changes the probability the next insect acts in a related way.

Structure becomes the coordinator.

Ants: pheromone trails.

Slime molds: chemical gradients and tubes that strengthen or decay with use.

Immune system: distributed detection plus regulatory overrides that can dampen a response before it kills the host.

No skull holding the whole model. Local actions leave traces. Traces shape future actions. The system does work no single part could plan.

These systems are not “robust” the way engineers usually mean it. Individuals die. Tubes get pruned. Responses overshoot. What they have is bounded becoming—local fragility held inside slower bounds that persist. The break is the record.

## Software has been stigmergic for decades

We just rarely name it.

- Git is pure stigmergy. Every commit is a trace. A good commit message is high-quality pheromone. A vague one is noise that misleads later humans and agents.
- Issue trackers change the probability someone (or something) picks up related work. Clear tickets coordinate without meetings. Bad ones generate Slack as expensive compensation.
- Code itself is the richest medium: structure, names, tests, TODOs, deprecated paths. Technical debt is often accumulated stigmergic noise.
- ADRs, specs, shared memory stores are deliberate attempts to raise trace quality. They work when they lower future coordination cost. They fail when they become graveyards.
- CI, alerts, observability turn behavior into environmental signals. Good alerts raise the chance of timely correction. Noisy ones train everyone to ignore the medium.

When an agent edits code, updates a ticket, or writes to a vector store, it is doing stigmergy. The next session—human or model—will be shaped by those traces. Good substrate compounds. Bad substrate produces silent drift and collective hallucination that looks coherent locally.

## The Escaped Thought Framework

Five modes (not waterfall stages):

`intent → PLAN → EXECUTE → VERIFY → explain`

Running on a shared cognitive substrate (persistent artifacts + dynamic memory + tools + norms).

Anchored by human judgment & authority that:

- owns intent
- sets bounds
- decides trust / override / stop
- carries values, domain knowledge, accountability

It operates with partial visibility. It is fallible. It remains essential. The loops exist to feed it better signals, not to replace it.

Feedback loops are the coherence mechanism. Quality and speed of those loops determine whether the distributed system gets smarter or dumber.

<figure>
  <img src="/images/blog/environment-started-thinking/cognitive-architecture.jpeg" width="1168" height="784" loading="lazy" alt="A sketch on worn paper titled Cognitive Architecture for AI-Augmented Engineering Teams, subtitled 'or: how thought escaped the skull and moved into the workflow'. Five modes, Intend, Plan, Execute, Verify and Explain, sit under a dashed line marked Shared Memory / Artifacts / Tools / Context, joined by looping arrows. Below them, a bar labelled Human Judgment & Authority lists: owns intent, sets bounds, decides when to trust/override/stop, domain knowledge, empathy, accountability, partial visibility, fallible, essential."/>
  <figcaption>Cognitive Architecture for AI-Augmented Engineering Teams.</figcaption>
</figure>

## Ontological hygiene (what it is / is not)

Is:

- `Explicit map of where cognition currently lives (which doc, which model, which head, which process)`
- `Substrate designed so the right signals reach judgment in time`
- `Lightweight, high-agency interfaces for intent refresh and override (no 47-tab tax)`
- `Acceptance that complete visibility is neither possible nor desirable; design trust + correction around that`

Is not:

- `More dashboards, more agents, more process theater`
- `Pretending the model “understands” intent the way a human does`
- `Eliminating the human layer via full autonomy or total legibility`
- `Optimizing phase velocity while the shared medium degrades`

> Hygiene is clarity about the actual distribution. Not the fantasy of total control.

## INTENTIONAL FRAGILITY BEATS ROBUSTNESS

Over-hardening removes the local fragility that enables adaptation. Static “robust” systems produce:

> value drift at scale
>
> collective hallucination no single person easily catches
>
> unlocatable accountability
>
> inability to respond to novelty outside the original model

Biology does not optimize for immortal organisms. It produces lineages that keep becoming. Fragility at one level buys adaptation at the next.

The framework bakes this in on purpose: interruptible loops, partial human visibility, real veto power. That is not a concession. It is the feature that keeps the system alive when the world does something the designers did not anticipate.

## What to build instead

Evaluate tools, practices, and agents on trace quality and loop health, not task speed alone.

- Treat commit messages, ticket hygiene, ADRs, and memory design as core engineering.
- Prefer agents that both read structure cleanly and leave signed, high-signal traces.
- Create regular, lightweight rituals for judgment to inspect and edit the substrate — not only at crisis.
- Measure time-to-signal, override rate, dead-trace prune frequency, provenance completeness.

Continuing to layer autonomy on a degraded substrate produces exactly the weirdness the sketch names: thought everywhere and nowhere, expensive coordination, accountability that cannot be found.

## The traces we choose

The original drawing moved from linear midnight flow to a looped, human-anchored version with “systems > silos.” That refinement was itself a stigmergic act and a trace that can now shape what others do.

The environment is already thinking with us. Design the traces, the loops, and the judgment layer deliberately—or keep pretending thought still lives mostly inside skulls and that robustness comes from removing human intervention.

> The teams that treat the shared environment as a first-class cognitive medium, and keep human judgment as the bounded, interruptible, accountable layer inside it, will be the ones that can keep becoming.

Everything else just leaves noisier traces.

---

*First published 16 December 2026 on [Intentional Fragility](https://intentionalfragility.substack.com/p/the-environment-started-thinking), my Substack.*

## Changes from the Substack version, 17 December 2026

The words are the same as the Substack post except for the five proofreading fixes below. Each line shows what Substack has, then what this page has.

1. A comma splice, made into two sentences.
   - Substack: “local fragility held inside slower bounds that persist, the break is the record.”
   - Here: “local fragility held inside slower bounds that persist. The break is the record.”
2. A missing article in the closing quote.
   - Substack: “treat the shared environment as first-class cognitive medium”
   - Here: “treat the shared environment as a first-class cognitive medium”
3. A missing article in the last section.
   - Substack: “moved from linear midnight flow to looped, human-anchored version”
   - Here: “moved from linear midnight flow to a looped, human-anchored version”
4. Uneven spacing around the arrows. The capitals stay as written.
   - Substack: `intent→ PLAN→ EXECUTE →  VERIFY→  explain`
   - Here: `intent → PLAN → EXECUTE → VERIFY → explain`
5. A quoted line set as a heading by mistake. In the list of what static “robust” systems produce, “unlocatable accountability” was a large heading inside the quote. It is now a plain line like the three around it.

Two formatting changes come from the move to this site, and no words changed with them. The opening lines and the closing quote were set as small headings on Substack, and they are ordinary paragraphs here so screen readers don’t announce them as section titles. The section titles are headings here, so the page has an outline. The Substack post also opens with a line of draft notes giving its slug and tags. That line is left out of the text here, and the slug and tags are this page’s own.

Later on 17 December, the diagram moved from the top of this page into the section it draws, The Escaped Thought Framework. Its pixels are the same as the Substack cover image.
