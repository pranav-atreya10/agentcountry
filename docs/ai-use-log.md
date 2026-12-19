# AI use log

Kept for fair disclosure. Prompts are saved automatically in `.notes/prompts.md`. Remove personal details before sharing it.

| Date | Tool | What AI did | What the student did |
|---|---|---|---|
| 2026-12-12 | Claude (Opus 5.5) in Claude Code | Searched literature; read and summarized sources; checked data access; counted trade events; drafted `evidence-review.md` and `claims-check.md` | Provided the project brief and priorities (STUDENT TO FILL IN: did AI help write the brief?); rejected an early narrowing to one topic; asked for claims to be verified; chose to write all project code |
| 2026-12-12 (three-direction audit) | Claude (Opus 5.5) with four subagents | Comparing three directions: literature search, dataset access checks, throwaway counts of trade events and exposure scores (no importer losses calculated in event products); drafted `final-feasibility-audit.md` and `digital-incident-count.md`; recommended one direction | Set the three directions and the audit criteria; accessed the full OECD paper, searched it and reported what it does and does not cover |
| 2026-12-12 (Phase 1) | Claude (Opus 5.5) in Claude Code | **Wrote all Phase 1 code** (`src/`, `tests/`) and the generated report; chose the details of the confirmation rule (value, 50% coverage) before the sample was drawn; ran the 30-event check | Chose rival buyers provisionally; wrote the Phase 1 specification, the 30% test and the instruction to keep the STOP rule (STUDENT TO FILL IN: what you checked or changed yourself) |
| 2026-12-12 (Phase 1B, paused) | Claude (Opus 5.5) in Claude Code | Diagnosed the original 30 events; wrote event definition v2 and its code; started the data download. Stopped before any result | Set the steps, the STOP requirements and the rule that the original results stay unchanged |
| 2026-12-12 (simulator) | Claude (Opus 5.5) in Claude Code | **Wrote all simulator code, the synthetic network, the model rules, the starting settings, tests and README** | Chose the new direction; specified the cascade concept, the controls, the results panel and the integrity rules (STUDENT TO FILL IN: what you checked or changed yourself) |
| 2026-12-13 (simulator geography) | Claude (Opus 5.5) in Claude Code | **Wrote the country-to-node grouping, the world map, the rule for the synthetic trade, the details card, tests and README sections**; lowered default spare capacity from 15% to 5% | Set the 17 standalone countries, suggested the regional groups and set the geographic rules (STUDENT TO FILL IN: what you checked or changed yourself) |
| 2026-12-17 (crude-oil data, Phase 3 design) | GitHub Copilot | Wrote the BACI crude-oil scripts, tests, data files and plan, and the `PHASE3_*.md` documents (row added later by Claude from the files and Copilot's checkpoint) | (STUDENT TO FILL IN: what you asked for, checked or changed) |
| 2026-12-19 (audit) | Claude (Opus 5.5) in Claude Code | Audited the project, reran tests, rebuilt the panel, compared BACI with JODI, recommended a direction. Changed no code or data | Wrote the project handoff and audit instructions (STUDENT TO FILL IN: decisions made after it) |
| 2026-12-19 (version 3) | Claude (Opus 5.5) in Claude Code | **Wrote** the 40-node change, the physical oil network builder and its screening rule, the stock and `exportHit` rules, the outcome measures, the planner benchmark, the experiment runner, the validation harness, their tests and README files. Chose the starting settings and the grid in `experiments/main.json`. Proposed the question about switching. Did not run the main experiments or a validation event | Asked for the build and the GitHub upload (STUDENT TO FILL IN: what you checked, changed or decided) |

## Rules for this project
- The student writes the research question, research plan, abstract, paper, poster and citations.
- The student writes the project code unless they ask AI to. AI wrote Phase 1, Phase 1B and the simulator at the student's request, and this must be disclosed.
- AI ran throwaway count checks during the data audit. That code is not part of the project.
- Add a row after every session that affects the project.
