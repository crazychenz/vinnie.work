---
title: Subscription Optimization
slug: docs/KnowledgeQuery/subscription-optimization
sidebar:
  order: 5
---

## Observations

- Always have the LLM generate an implementation PLAN. Then have the LLM break up the plan into an epic and tasks to meet some given maximum model/effort. For example: "Create epic and tasks so that no tasks requires anything above Sonnet 5.5 Low.".

- Use a ticketing system, ideally one for agent use (i.e. simple API and authentication). I've used backlog and beads. They are both great, but beads has a bit more depth and has been matured via gastown, so its what I use now. I used backlog for a few smaller projects with success.
  - A large advantage of using tasks is it scopes work in case of interruption or redirection: usage limits, provider switching, model switching, and so forth.

- Frontier providers are prejudice against using coordinators and subagents with monthly subscriptions. Without a coordinator, I can accomplish what feels like 4 times the work with the same tokens.

## So Many Models, Which One?

I've been playing with subscriptions from ChatGPT, Claude, and Gemini over the holiday break. You read all the benchmarks and try to understand what each one provides, but I've come to learn as a budgeted subscription user, the benchmarks are largely useless. They generally focus on Max efforts and provide little to no help in actually decided when I can use what model/effort. There is also the whole thing where Opus 5/Sonnet 5 felt fine (great even) when they came out, but now that 5.6 is available I naturally feel like the original version 5 is forever insufficient. THIS IS NOT TRUE.

The key here is to understand how many retries it took a model to get something right within certain conditions. For example, if Sonnet 5 had to retry X% of the time to fix a bug that was within 10 lines of code, Sonnet 5.6 will likely take less time but at what cost? ... the calculus here gets to the point that its not worth my time to figure out. I just want a simple process to know when I can have the lazy junior engineer do a thing versus a mid-level versus a senior engineer. And only over time and observation will we know the failure rate of their attempts, allowing better investment decisions for future tasks. But I think the key here is to find the minimal capable and work your way up to minimize failure attempts but watch for the inflection of 0 failure attempts. (TODO: This paragraph is failing to make a clear point.)

## Rate A Task's Complexity

### Terminology

- **module** - unit of code with a required interface, its internals are private.
  - A project's boundaries: a package, library, crate, service or other declared component.
  - A folder with one responsibility and a recognizable entry point.
  - A single file that other code imports.
  - Note: A module counts as touched if a task changes its code, or must read its internals.

### What Is The Complexity?

The complexity decision ties to the tier level of the model you want to use. This often is a factor of number of parameters, layers, and the exact training data (or training data filter) that is applied to the model. These are all things we don't get to know as outsiders. All we get is a pithy name and some benchmarks or an Artificial Analysis Index.

Start from the top and stop at the first "yes".

- **High Complexity (C4)** is any of:
  - 6+ open decisions
  - an architectural decision
  - 4+ modules
  - 3+ new public interfaces
  - concurrency, data corruption or a faulty spec
  - Est File Touch: 10
  - Est Line Change: 500

- **Medium Complexity (C3)** is any of:
  - 3-5 open decisions
  - 2-3 modules
  - 1-2 new public interfaces
  - unknown cause of error
  - Est File Touch: 10
  - Est Line Change: 500

- **Low Complexity (C2)** is any of:
  - 1-2 local decisions
  - deriving tests from product
  - a spec
  - diagnosing a failure within one module
  - Est File Touch: 5
  - Est Line Change: 200

- **No Complexity (C1)** is all of:
  - No decisions
  - 1 module
  - Est File Touch: 2
  - Est Line Change: 50

**Note:** When undo it costly or decisions are subjective, bias upward.

### What Is The (Thinking) Effort?

Thinking or reasoning in LLM land is a boon for providers. Its a bucket tied to a model tier that gets filled up for each prompt whether you need the bucket full or not. Its a chance for a model to second guess everything its outputting from its weights. I've previously used a crystal analogy. You get the initial seed crystal from the initial prompt and then the LLM loops on its own output until the crystal reaches a certain size for the model to "feel" confident enough to respond with a summary of its indecisiveness.

Put plainly, LLMs take your prompt and continually chomp on it and its own output for some given token budget. When the token budget is reached, the _reasoning tokens_ are summarized into a decision or output for you (or your agent's) consumption.

Start from the top and stop at the first "yes". Measure independently from complexity.

- **High (R3)** thinking:
  - 5+ linked constraints
  - 8+ steps before a check,
  - bug location unknown or intermittent

- **Medium (R2)** thinking:
  - 3-4 constraints
  - 4-7 steps
  - bug somewhere in several files

- **Low (R1)** thinking:
  - 2 constraints
  - 2-3 steps
  - bug somewhere in one file

- **No thinking (R0)**

**Note:** The High/Medium/Low above are relative to their criterial and are not related to a provider's definition of effort in any way.

Thinking is kind of interesting if you consider that (without regard for input/output token costs) you can easily emulate reasoning in an agent client by having no thinking enabled and build your own reasoning locally before taking any persistent action. There is an argument that local thinking is better because it can use tool call input in its reasoning, whereas a remote provider embedded reasoning stage does everything based on knowledge and never followed empirical evidence (within the single reasoning stage).

### How To Lower Complexity and Thinking Required?

In short: Sweat equity. (Doing the work yourself!)

- What set the level?
  - Open decisions - declare decisions in the plan or tasks
  - New interfaces - define the interface or clear intentions in the plan
  - Several modules - split per module, fix the contracts between modules, add an integration task
  - Linked constraints
    - if separable - one task per constraint
    - if not separable - supply examples and pseudocode
  - Too many steps - add a sanity check in between a group of steps and split task at that point
  - Unknown bug location - define an approach to troubleshooting, narrow search area, reiterate
  - Risk bump
    - no verification method - write the acceptance test first
    - actions hard to undo - add a dry run, backup or feature flag

- Did the level drop?
  - No - keep the higher setting
  - Yes - level of effort worth the time cost (compared to token cost)
    - Yes - lower it
    - No - keep the higher setting

**Note:** Lowering a level usually moves the work rather than removing it.
