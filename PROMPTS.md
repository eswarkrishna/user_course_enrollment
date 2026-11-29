# Prompt Log

This file records every prompt the user has given for this project, verbatim, in order, with a timestamp (UTC) and a short note on what was done in response. It exists so the implementation can be traced back to the instructions that drove it.

**Convention (append-only):** add new entries at the bottom with the next number. Never edit or delete earlier prompts; if a prior note needs correcting, add a clarification in a new entry's note.

---

## 1. 2026-11-29 17:06 UTC (project topic)

> create a working project on the problem description thats going to be provided. All the required inputs will be given. Everything will be provided including boundary for the implementation

**Done:** Project set up; waiting for the problem description and implementation boundaries.

## 2. 2026-11-29 17:08 UTC

> Record all prompts and maintain record for the same for the implementation of the project in an md file

**Done:** Created this `PROMPTS.md`; future prompts will be appended here as implementation proceeds.

## 3. 2026-11-29 17:10 UTC

> I provided access to repo

**Done:** Retried after GitHub write access was granted; created the working branch and pushed this file.

## 4. 2026-11-29 17:12 UTC

> Ask me questions for the below problem description "Implement enrollment, dropping, and FIFO waitlist promotion for one course offering in the provided starter
> project. A learner may enroll only once. When the course is full, eligible learners join the waitlist. If a seat
> opens, promote the earliest eligible learner. Use the starter's data model; if none is provided, a small service or
> command-line prototype with an in-memory store is sufficient.
> State the prerequisite and waitlist assumptions. In particular, define whether an ineligible learner is skipped or
> remains waiting, and apply that policy consistently." Dont implement anything yet. Lets see how much is understood about the problem

**Done:** Recorded the problem description. No implementation started; clarifying questions sent to the user.

## 5. 2026-11-29 17:23 UTC

> Here are the answers " 1. ineligible learner needs to be removed and keep position 2. We might come back on this question 3. yes correct. 4. Invalid requests and duplicate drops return clear results without corrupting enrollment, capacity, or waitlist
> state. 5.Yes, but only for enrolled learners, and a waitlisted learner can't be "dropped". Dropping an enrolled learner frees their seat and promotes the earliest eligible waitlisted learner, all in one locked step. Anyone not enrolled, whether never enrolled or already dropped, gets NOT_ENROLLED and nothing changes. 6. there is no starter project. Build a small in memory command line service. But make sure you persist it in local file system for time being. Language is - NodeJs 7. Yes tests are needed I will share acceptance criteria 8. Seat opening shouldnt trigger promotion as of now." Let me know for further questions.

**Done:** Recorded the answers to the clarifying questions. Still no implementation; follow-up questions pending.

## 6. 2026-11-29 17:27 UTC

> Answer 1 :- a 2 :- OK as a Placeholder 3:- yes 4. you can use default config and completed courses for time being as synthetic data 5. sure. Hope this answers your question

**Done:** Recorded the answers to the follow-up questions. Still no implementation; waiting for the acceptance criteria.
