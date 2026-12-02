# Change log: AUDIO-TRANSCRIPTION.md

History of [AUDIO-TRANSCRIPTION.md](../AUDIO-TRANSCRIPTION.md). Newest first. How entries are written: [README.md](README.md).

## Unreleased

### 2026-12-02 · (not yet committed) · The example seat holds crop yield

- **Type:** Risk mitigation
- **Change:** The example table of seats names the Kd layer *crop yield* instead of *trust*.
- **Reason:** The layer was renamed with the farm advisory's new power (game design step AR-48).

### 2026-12-02 · `d8724ef` · The HTML transcript's font named

- **Type:** Feature
- **Change:** The planned HTML transcript names its bundled font: Allo, the app's font.
- **Reason:** Every screen and printout is set in Allo; the transcript should be too.

### 2026-12-02 · `d8724ef` · Links to UI-RULES

- **Type:** Risk mitigation
- **Change:** The related documents, the marker legend of the mock-ups (§ 3.5 for the reserved meanings) and the mock-up section link UI-RULES.md instead of AESTHETIC-RULES.md.
- **Reason:** AESTHETIC-RULES.md was merged into UI-RULES.md and removed.

### 2026-11-29 · `9557147` · Docs for the water game: architecture, runbook, aesthetics, data, networking, transcription and README; change logs

- **Type:** Risk mitigation
- **Change:** Game terms follow the water game: cells such as `C3` on a 6 × 6 map instead of squares, locked-in uses instead of decisions, and the proposed column `square_id` renamed `cell_id`; the proposed `transcripts.csv` adds `stage` and `condition`. § 7's marker table and its mock-ups are rebuilt as water-game sessions, and open question 12 is marked settled.
- **Reason:** The transcription design links speech to moments in the game; with the old terms it would describe data the harness no longer produces.

### 2026-11-19 · `490686a` · Docs: headset gate engine, speech model, storage fixes

- **Type:** Risk mitigation
- **Change:** The table of what exists, the non-goals, requirement R11, the echo-matching and word-timing text and the pipeline diagram no longer mention lag refinement or loudness-only attribution; they describe one clock fit per track and speech detection plus a level gate.
- **Reason:** The engine this research builds on changed; the document must not rely on an alignment from the audio that the code no longer does (docs drifting from the code).

### 2026-11-19 · `2428109` · Docs: audio design document (AUDIO.md), docs sweep against the built behaviour and change logs (U14) (#14)

- **Type:** Risk mitigation
- **Change:** The title gets the change-log link and the related-documents line links to the new audio design document. No research content changed.
- **Reason:** The research builds on the recording and attribution that are now built, so readers should find their description from here.

### 2026-11-18 · `b47cfb5` · Docs: research on local transcription for the audio recordings (#4)

- **Type:** Feature
- **Change:** Document created. It compares local transcription engines (accuracy on accented speech, timestamps, speed, licence, Node integration), lists pitfalls, proposes a pipeline, a data model and mock-ups of one transcript per participant and a composite one, adds GDPR notes and an evaluation plan, and ends with a recommendation. Nothing in it is implemented.
- **Reason:** Automatic transcription was asked about but not yet to be built. The research gives a basis for the decision and keeps the choice local (no cloud), in line with the data protection design.
