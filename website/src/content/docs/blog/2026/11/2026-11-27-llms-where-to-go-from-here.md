---
title: LLMs, Where To Go From Here?
slug: blog/2026-11-27-llms-where-to-go-from-here
date: 2026-11-27
---
## Users and Machines

In software engineering there are usually two things we're designing for: users and machines. A website landing page or dashboard is typically something for a user. A RESTful endpoint or backend process is for a machine. There is also a sort of middle ground where we develop things for developers. The binary libraries themselves are usually for machines via compilers, linkers, and loaders. The library API (e.g. the headers and interfaces) are for the developers. With LLMs able to understand those developer APIs, its interesting to consider if there is value in writing a human usable API going forward or do I simply slop together an LLM generated API because there is little harm to humans in doing so. After all, I don't unit test the compiler, linker, or assembler. (To a much lesser extent) compilers look like slop to me when I read the disassembly. I would never have organized the assembly that way!

<!-- excerpt -->

In the following, I'm simply unloading some thoughts on use of "Large Language Models" (LLMs) or what the unintiated or lazy refer to as "Artificial Intelligence" (AI):

- Its not intelligence, its knowledge.
- Should code be optimized for humans or context windows?
- Resistors and Alarmist
- A Matter Of Taste
- Glorified Gambling?
- When using an LLM is wrong.

## Its Not Intelligence, Its Knowledge!

Man yells at cloud: "Its just next token prediction!". Yes, but its based on *awesome knowledge compression.* LLM's have an ability to learn knowledge at a capacity and rate not fathomed before 2020. That knowledge is lossy and maybe feels imaginative at times, but what knowledge isn't? Our knowledge is based on experience and concepts associated with that vocabulary. If you train an LLM with our expression of those experiences and concepts (the writing and literature), it can mirror back similar vocabulary that we than map to our own experiences and concepts. The LLM has no experience or concepts other than the relationships between the use of the words.

Intelligence is learning from experience, not words. Learning from a book is gaining knowledge. Learning from solving a problem where there is no written solution or apparent answer is intelligence. LLMs feel like they solve problems, but they do not. They simple _know_ more than you because they've crunched and *remembered* significantly more than you ever could. Once an LLM hits something it has not read about, or has even read very little about, it chokes. LLM's knowledge and context windows for refining the search for the next best token is getting so vast that its nearly imperceivable for a human to tell that its not intelligence, its knowledge that an LLM has.

Recently, some folks have started to talk about models improving model weights, a sort of _self learning_. This is not a thing! The most knowledgeable model can impart more knowledge on a lesser model, but it can never be more knowledgeable than it is once training is complete or stopped. When models are trained, the linear algebra and some calculus is used to locate the sweet spot for a given parameter in the model. That sweet spot is not arbitrary, it's mathematically enforced. Its like knowing the valley between mountains is where the water is. You can maybe find a stream further up the mountain, but you know the river is in the valley and that is the sweet spot we're at when we're actually optimized.

## Should code be optimized for humans or context windows?

Assuming the LLM does not create security issues or hallucinate some stupid solution, where do I stand as a software engineer that always looks at the components from top to bottom in a way that is human consumable? Are we heading in a direction where all code is LLM developed and therefore shaped to fit only the context windows and not the human's cortex? Is source code even required? I'm told that some LLMs can write executable machine code directly now. After all, **source code exists to help humans express solutions** that become assembly code (based on some architecture/platform specific instruction set) that is translated into bits and bytes the CPU and hardware understands.

When we classically write code, we typically know we're doing it _correctly_ through observation. Of course you can write things in a way that may be (logically) provable, but that kind of deliverable was incredibly small. Most developers design, write, build, observe, repeat. Some would design, write code, build code, unit/integrate/end-to-end test code, observe, repeat. The observations validated our assumptions and we iterated. With LLMs, we conceptualize, prompt, observe, repeat. The more deep we go into the concept -> design -> writing code -> and so forth, the more we may find ourselves wasting time "making it easy for the human" that will never go to a human because of LLMs.

In practice, I've always considered how to break things down into small parts that I can focus on. Even better when tasks can be delegated as a team or group. This breakdown already fits the LLM's context window idea. The trick is to never allow the LLM to design or plan something that is itself not broken down before implementation. LLM generated designs and plans should be broken down into human sized chunks to preserve the ability to conceptualize the solution. The advantage now is that each of the human chunks that took a sprint can now take 30 minutes or less. One shotting something larger than that human sized chunk is bad form and my definition of slop.

## Resistors and Alarmist

Of course there are purest or folks that don't see the need of LLMs that are resisting change and alarmist that are yelling about market debts and the environmental impact of data centers (which are all valid concerns!). But none of that will overcome the fact that I can download a powerful agentic-enabled model today and host it from my GTX 3060 in my desktop from 10 years ago. The purest will become niche, just like the folks you hear about that are using modern C++ to write NES games or someone who reverse engineered and wrote their own firmware for some Broadcom chip.

I'll admit that I've been a resistor to LLM coding, but I also am a technologist that doesn't like to fall behind. With past LLMs, I've always felt I was attempting to hold water in my hands, things would always leak through and the model would go off and do its own thing that I'd have to clean up. More and more I'm seeing that kind of thing going away, which honestly is both the model improving and my LLM development workflows. As mentioned above, always having the model develop plans with human sized chunks of tasks has vastly improved the output of the LLM for my coding projects. Note: This does take hours to discuss, not unlike the days some folks spend developing a one-shot plan for something larger.

Often I do find myself looking at the LLM's plan and thinking, "this thing is doing it the way joe shmo would have suggested doing it on stackoverflow.com in 2017 without understanding my context and use cases". I then have to explain to the LLM to stop being naive and do it another way or take another approach. So far, it works great, but only because I've told it to break it down and it only works because I have many years of experience working on embedded systems, firmware, kernels, networking, and application development. I _know_ the system inside and out and can call out a stupid "internet-y" approach to something. **I don't know how junior developers will achieve that kind of knowledge going forward**. Does it even matter?

## A Matter Of Taste

There is of course the matter of taste. Today, I often will come up with a concept for the LLM and the model really shows how stupid a thing it is. You have to give it some kind of direction or it'll come up with the _demo_ of what you asked for, but nothing close to a maintainable product. Sometimes I'll ask it to implement a feature and it'll go out and grab the crappiest library because the library claimed to do the thing and throws something together. I then have to go in an tell it "no, you need to consider these system traits, that portability constraint, maybe do it that uncommon way". But once we've agreed on a tasteful plan, its agentic iteration usually does a really good job of working through the request. There are always errors, but it quickyl corrects itself once you give it that required direction, acceptance criteria, and ideally a definition of done.

I've found that most folks really don't have a deep concept for how the models work. Once you understand how the back propagation works for training and the vector space for inferencing the next token and then scale that up in your mind, its not a far jump to really grok what is happening logically. Put simply, models behave in a manner that is most commonly observed in industry: Give it some niche context and it will behave in the most common way from industry within that niche context. When you do something truly unique or very rare from industry, the LLM struggles. That is really the only time I find myself having to write code (when I have tokens still available).

## Glorified Gambling?

I've seen folks refer to LLMs as tools. And perhaps they are, but its an un-deterministic tool by design. When I use a compiler to convert source code to something for the machine, different compilers will generate different machine code (not unlike an LLM), but the same compiler will always generate the same code with the same input (i.e. deterministic). With temperature greater than zero, LLMs will always generate different output with the same input. (That is so weird to me.) When I swing a sword in a RPG or video game, a dice roll or PRNG will determine how effective that sword swing was. LLMs are exactly the same thing as that imaginative game sword. So what? LLMs are big slot machines?

In reality, hiring a developer and trusting their output as deterministic is naive. If you asked me to solve the same Jira ticket 10 times in a row, I'd implement it 10 different ways. As a human, that'd be based on 10 different experience sets, but even if you erased my memory and I didn't learn anything from each iteration, I'd probably look at a different set of references in a different order and draw different conclusions or write the functions in a different order causing 10 different implementations without anything learned, as a human.

The real problem is one-shotting without doing a traditional breakdown, design/scrum session, etc. The LLM writes verbose design documents with all of its intents. I'd gamble that most don't read the plans word for word. Its the same laziness you saw from the LGTM crowd. "I'm doing my thing, you do your thing and we'll implicitly trust each other." In this case, we're pulling the slot machine lever and hoping we win. When it comes back with a done, it often has logic or design issues and instead of actually iterating on those specific issues in an isolated way, we pull the level again on a better written one-shot. **That one-shot hope is glorified gambling.**

## When Using An LLM is Wrong

Put simply, if you use an LLM to do something that a tool could have done, you are wasting resources. In most cases, we delegate the use of tools out to the LLM via agents, and finding an effective use of the LLM in that context is something I'm still exploring. For now though, I justify my development behaviors around the fact that I'm developing tools for humans and LLMs. I want to minimize token usage through tool development.

I'm currently writing a parsing framework for several larger use cases. Folks often question the value in doing that in the day and age of "LLMs can parse the file for me or write a parser on the spot for me to use". Yes, that is similar to writing code in a folder without any life cycle intent or revision control. Yes yes yes, everyone commits their code to a git forge somewhere, but if you don't understand, discuss, or maintain that code, you are not actually performing revision control, your only storing an LLM result in a forge.

My parsing framework was originally written 100% by hand until I had a solid idea for the architecture, core code, and a few diverse parser formats. That actually became a fantastic baseline for the LLM to know my intentions and determine the direction it will develop the parsing for me. Now when I want the LLM to parse something, if I don't already have a parser developed, I can have the LLM develop the parser and then use the parser instead of writing a parser from scratch without any guidelines or examples. If the model becomes unavailable or I want to do something by hand, I already have all the value add I need as an implemented tool.

I'll reiterate, **never use an LLM for something that it could write a tool for** if the effort of asking the LLM to write the tool is worth less than the use of that tool over time (which is almost always). To really solidify the tool use, have the LLM write a skill for it, write instructions for its use, and write an MCP service for it. All of these increase the availability of the tool for future use by the LLM. Documentation, a clear CLI, and a UI (TUI, GUI, or web) could be the human side of making that tool more accessible.

## Comments

<Comments />
