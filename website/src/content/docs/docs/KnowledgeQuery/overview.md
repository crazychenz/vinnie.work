---
title: Knowledge Query Overview
slug: docs/KnowledgeQuery/overview
sidebar:
  order: 1
---

## What is Knowledge Query?

Artificial Intelligence (AI) is the act of making an entity on a machine appear intelligent. AI can be accomplished in any number of methods. Nowadays everyone, real people, have gone stupid and consider Large Language Models (LLM) to be synonymous with AI. **No.**

Anyone who is reading this has been told "its not intelligence, its next token prediction!". While that is 100% true, I think we're all tired of hearing and explaining that point. Its time to take a different approach, one without a negative definition (i.e. "its not ...").

**Its human knowledge compression.**

LLMs are trained with as much human knowledge as technically possible. It compresses the concepts with an efficiency not seen before 2019. When we request/prompt an LLM, AI, GPT, or what ever ... its not intelligently deducing an answer, its constructing an answer based on its knowledge. The knowledge compression that we're talking about is lossy, and therefore its not accurate or precise, but it is technically repeatable. We choose to make model responses non-repeatable so they "feel" better.

When we want to understand how intelligent a person is relative to the rest of the population, we use Intelligence Quotient (IQ) as the metric. When we want to understand how empathetic someone is, we might use Emotional Quotient (EQ). I would argue that an LLM's _knowledge_ compared to all other knowledgeable creatures could be measured by a Knowledge Quotient (KQ). I'm not going to spend anytime attempting to propose a process to measure KQ. _BUT_, I do like the idea that interactions with a LLM are nothing more than knowledge queries which happen to also be KQ. Therefore I'm sitting here as one person with zero influence declaring that its not AI, its KQ!

In summary, intelligence as a word has lost all its value. _Know_ the difference in knowledge and intelligence.

## No, LLMs Do Not Think

LLMs do not think. They take a given text (the prompt) as a seed and grow it like a crystal. There isn't much there, but its enough to find related concepts and tack them onto the conversation. Modern models do the crystal growth internally with a token budget. For example, when you have low effort, it grows the crystal by 1000 tokens. When you request a medium effort, it grows the crystal by 4000 tokens. Each time the crystal grows, the prompt is given more context for the model to use to query more and more closely related concepts to its self generated context.

If we feed random data into a model training, it will make no sense. We have to give it all that human knowledge that makes it write like the _average_ human. We can put more weight on more specific behaviors, but in general, the model is a normie. For us to make the best use of a model, it have to consistently guide it away from the normie mindset. Otherwise you end up with _slop_ or cookie cutter feel of LLM output (however superficially unique it may feel).

