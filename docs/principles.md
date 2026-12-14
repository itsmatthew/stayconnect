# Design principles: the psychology behind Now & Then

These are the research findings the app is built on, and the rules they give us. They're evergreen, like the specs: when a feature is designed or its words are written, check it against this page. When a rule here and a spec disagree, raise it; don't quietly pick one.

The goal is to understand people's relationships well enough to help them, and to show them what we learn. Everything we learn about someone is for them: it stays on their device unless they send it (`docs/adr/0001-privacy-and-storage-model.md`), and it is never used to make them feel guilty, compared or pushed.

## The findings

Confidence is how sure we are that the finding is real, then how sure we are that it carries over to this app.

| Finding | What it says | What it means for us | Confidence |
|---|---|---|---|
| **Outreach underestimation** (Liu, Rim, Min & Min, 2022, *JPSP*; Kumar & Epley, 2018; Boothby et al., 2018, the "liking gap") | People underestimate how much others appreciate being reached out to, more so the more surprising it is. Gratitude-letter writers underestimate how good the reader feels and overestimate how awkward it is. People underestimate how much new acquaintances like them. | Our core theory. A Daily 5 photo, a mailbox drop or a gift out of nowhere is exactly "surprising outreach". Encouraging words should correct the misjudgment directly ("People who get an old photo out of nowhere like it far more than senders expect"), and once we have our own numbers (below), show those instead. Evidence, not cheerleading. | Real and replicated; likely carries over. |
| **Nostalgia → connection and approach** (Sedikides & Wildschut; Abeyta et al., 2015) | Nostalgia raises feelings of connectedness and the wish to actually reconnect. | Prompts come *with a memory*, when the wish to reach out is highest, not on a timer. A photo you and Sam sent each other is the moment to suggest Sam; "you haven't talked to Sam in 3 weeks" at a random time is not. | Likely. Robust, but mostly one research group and lab-induced nostalgia. |
| **Self-determination and reactance** (Deci & Ryan; Brehm) | What people feel they chose sticks. What they feel pushed into (guilt, streaks, nagging) fades and can backfire. | Offer, never demand. Ignoring a prompt costs nothing and shows nothing. No streaks, quotas or "overdue" counts. Prompts are invitations ("Want to send this to Maya?"), not homework. | Theory certain; how it plays out in apps likely. |
| **Implementation intentions** (Gollwitzer & Sheeran, 2006 meta-analysis, medium-to-large effect) | "If X happens, I'll do Y" plans make people follow through far more often than good intentions alone. | The most evidence-backed way to help people better themselves: let them set "when I see a photo of Grandma, I'll call her", and the app becomes the X. | Certain. |
| **Bids for connection** (Gottman) | Newlywed couples still married six years later had turned toward each other's small bids about 86% of the time, against about 33% for those who divorced. | Relationships run on small, frequent responses. Replying must be as easy as sending: a one-tap reaction to a photo counts as turning toward. Sealed-until-reply protects the sender (MSG-4), so replying has to be effortless. | Likely. Famous numbers, small samples. |
| **Dunbar's layers** (5 / 15 / 50 / 150) | People's relationships fall into layers of roughly those cumulative sizes. | Nest, branches and bloom (5 / 12 / 38, so 5 / 17 / 55 cumulative) already match. Cite it. | The pattern is real; how exact it is for one person is a guess. |
| **Hours to friendship** (Hall, 2019) | About 50 hours together to become casual friends, 90 to become friends, 200+ to become close friends. | Usable for showing time *invested* in a friendship, never for ranking friends against each other. Snapchat's friend "solar system" shows how ranking goes wrong. | Likely. |
| **Functions of autobiographical memory** (Bluck): self, social, directive | People use memories to keep their identity, to bond, and to decide how to act now. | Frame features by function. Self: the Archive and Daily 5. Social: sending, gifts, the mailbox. Directive: memories that lead to a plan or a change ("we need to do this again", implementation intentions). | Likely. |

## The rules

1. **Feels random, isn't.** Prompts should feel like a surprise but come from a system: mostly chance, tipped a little by what we know (time since you last reached out). Reach-out nudges (`docs/specs/nudges.md`, NUDGE-8, NUDGE-9) work this way on purpose: every 10 to 15 days, three people, a rotating theme. Where a prompt can come with a memory of that person, it should, since that's when people most want to reach out. We only know a memory is "of" someone because you two sent it to each other: the app never looks at who is in a photo.
2. **Free to ignore.** Dismissing anything costs nothing: no streak, no count, no "you missed", no guilt line. Nothing tells another person you didn't act.
3. **Invite, don't nag.** Write prompts as offers about the person and the memory, not as time owed ("Want to send this to Maya?", not "You haven't talked in 6 weeks").
4. **Correct the misjudgment.** When encouraging someone to reach out, tell them what's true: the other person will like it more than they expect. Use our own numbers once we have them.
5. **Replying is one tap.** Every way to send has an equally easy way to respond.
6. **Help people plan.** Let people set their own "when X, I'll Y" and let the app be the X.
7. **Measure time invested, never rank.** Nothing compares friends to each other or people to each other.
8. **What we learn is theirs.** Insights are shown to the person they're about, stay on their device unless they send something, and mood answers never leave it.

## What we'll measure

To turn borrowed theory into our own evidence (for the portfolio and the UF presentation): before a send, optionally ask the sender "How do you think they'll feel?" (a 1–5 face), and ask the recipient after they open it. The gap between the two, and reply rates, are the numbers to show users (rule 4). This needs the server and the recipient's consent, and both answers must be optional and never shown to the other person (TODO(server)).
