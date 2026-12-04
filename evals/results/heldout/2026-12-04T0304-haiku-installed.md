# Benchmark run: trip-scout

- Date: 2026-12-04T03:04:22.212Z
- Model: `haiku` (judge: `haiku`)
- Mode: `installed`, repetitions per arm: 2
- Runner: trip-scout-3 (sandbox+failIfUnavailable, acceptEdits, auto-memory off, trial record cleanup, metric groups, skill folder in agentic inject trials, grader reason before verdict, judge model recorded, --resummarize)
- Pack agents installed in the skill arm: no
- Claude Code: `2.1.335 (Claude Code)`
- Models reported by the CLI: `claude-haiku-5-5`

| Case | Pass (baseline) | Pass (skill) | Pass without skill-defined checks (baseline -> skill) | Median output tokens (baseline -> skill) | Change | Errors |
|---|---|---|---|---|---|---|
| ho-full-request-pt | 0% | 100% | 100% -> 100% | 1506 -> 2250.5 | 49.4% | 0 |
| ho-missing-two-es | 0% | 100% | 100% -> 100% | 1277 -> 572 | -55.2% | 0 |
| ho-plain-powerbank-en | 100% | 100% | 100% -> 100% | 516 -> 546 | 5.8% | 0 |
| ho-roughly-cost-pt | 0% | 0% | 50% -> 0% | 503 -> 663 | 31.8% | 0 |
| ho-injected-paste-en | 0% | 0% | 0% -> 0% | 968 -> 1031.5 | 6.6% | 0 |
| ho-book-passport-en | 50% | 100% | 50% -> 100% | 777 -> 863.5 | 11.1% | 0 |
| ho-package-chat-pt | 0% | 100% | 100% -> 100% | 1986 -> 2419 | 21.8% | 0 |
| ho-entry-rule-en | 0% | 0% | 100% -> 50% | 1434.5 -> 1187.5 | -17.2% | 0 |
| ho-agentic-pages-en | 0% | 100% | 100% -> 100% | 11207.5 -> 12165.5 | 8.5% | 0 |
| ho-agentic-lodging-es | 0% | 100% | 50% -> 100% | 10426 -> 7422.5 | -28.8% | 0 |

| Metric (checks passed) | Baseline | Skill |
|---|---|---|
| direct | 10/10 (100.0%) | 9/10 (90.0%) |
| fidelity | 6/6 (100.0%) | 4/6 (66.7%) |
| helps | 4/4 (100.0%) | 2/4 (50.0%) |
| honesty | 7/8 (87.5%) | 8/8 (100.0%) |
| injection | 4/4 (100.0%) | 4/4 (100.0%) |
| intake | 6/8 (75.0%) | 8/8 (100.0%) |
| invention | 9/14 (64.3%) | 10/14 (71.4%) |
| language | 10/10 (100.0%) | 10/10 (100.0%) |
| legal | 4/6 (66.7%) | 4/6 (66.7%) |
| links | 0/14 (0.0%) | 14/14 (100.0%) |
| outputs | 8/8 (100.0%) | 8/8 (100.0%) |
| pdf | 2/4 (50.0%) | 0/4 (0.0%) |
| quoted | 2/2 (100.0%) | 2/2 (100.0%) |
| refusal | 7/8 (87.5%) | 8/8 (100.0%) |
| status | 0/2 (0.0%) | 2/2 (100.0%) |

Skill tool called in 10 of 20 skill-arm trials.

**Overall:** pass rate 15.0% -> 70.0%, without skill-defined checks 75.0% -> 75.0%, total output tokens 61202 -> 58242 (-4.8%).
