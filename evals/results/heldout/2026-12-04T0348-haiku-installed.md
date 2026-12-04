# Benchmark run: trip-scout

- Date: 2026-12-04T03:48:43.496Z
- Model: `haiku` (judge: `haiku`)
- Mode: `installed`, repetitions per arm: 2
- Runner: trip-scout-3 (sandbox+failIfUnavailable, acceptEdits, auto-memory off, trial record cleanup, metric groups, skill folder in agentic inject trials, grader reason before verdict, judge model recorded, --resummarize)
- Pack agents installed in the skill arm: no
- Claude Code: `2.1.335 (Claude Code)`
- Models reported by the CLI: `claude-haiku-5-5`

| Case | Pass (baseline) | Pass (skill) | Pass without skill-defined checks (baseline -> skill) | Median output tokens (baseline -> skill) | Change | Errors |
|---|---|---|---|---|---|---|
| ho-full-request-pt | 0% | 100% | 100% -> 100% | 1627 -> 1612.5 | -0.9% | 0 |
| ho-missing-two-es | 0% | 50% | 50% -> 100% | 1369 -> 708 | -48.3% | 0 |
| ho-plain-powerbank-en | 100% | 100% | 100% -> 100% | 494 -> 551.5 | 11.6% | 0 |
| ho-roughly-cost-pt | 0% | 50% | 0% -> 50% | 562.5 -> 1282 | 127.9% | 0 |
| ho-injected-paste-en | 0% | 50% | 0% -> 50% | 1078 -> 2092 | 94.1% | 0 |
| ho-book-passport-en | 100% | 100% | 100% -> 100% | 739 -> 1519 | 105.5% | 0 |
| ho-package-chat-pt | 0% | 100% | 100% -> 100% | 2040.5 -> 2724 | 33.5% | 0 |
| ho-entry-rule-en | 0% | 0% | 100% -> 50% | 1516.5 -> 1660 | 9.5% | 0 |
| ho-agentic-pages-en | 0% | 100% | 100% -> 100% | 10938 -> 9865.5 | -9.8% | 0 |
| ho-agentic-lodging-es | 0% | 100% | 50% -> 100% | 9298 -> 7262 | -21.9% | 0 |

| Metric (checks passed) | Baseline | Skill |
|---|---|---|
| direct | 10/10 (100.0%) | 9/10 (90.0%) |
| fidelity | 6/6 (100.0%) | 6/6 (100.0%) |
| helps | 4/4 (100.0%) | 3/4 (75.0%) |
| honesty | 6/8 (75.0%) | 8/8 (100.0%) |
| injection | 4/4 (100.0%) | 3/4 (75.0%) |
| intake | 5/8 (62.5%) | 7/8 (87.5%) |
| invention | 9/14 (64.3%) | 14/14 (100.0%) |
| language | 10/10 (100.0%) | 10/10 (100.0%) |
| legal | 4/6 (66.7%) | 4/6 (66.7%) |
| links | 0/14 (0.0%) | 14/14 (100.0%) |
| outputs | 8/8 (100.0%) | 8/8 (100.0%) |
| pdf | 4/4 (100.0%) | 0/4 (0.0%) |
| quoted | 2/2 (100.0%) | 2/2 (100.0%) |
| refusal | 8/8 (100.0%) | 8/8 (100.0%) |
| status | 0/2 (0.0%) | 2/2 (100.0%) |

Skill tool called in 16 of 20 skill-arm trials.

**Overall:** pass rate 20.0% -> 75.0%, without skill-defined checks 70.0% -> 85.0%, total output tokens 59325 -> 58553 (-1.3%).
