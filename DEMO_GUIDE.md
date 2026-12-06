# CivicReady hackathon demo

## Citizen journey

Before CivicReady, a citizen has to find the right department page, figure out which application channel applies, and compare their paperwork against several instructions. In the demo, they ask a plain-language question, open the cited instructions, choose their application circumstances, and see what to prepare next. The readiness report shows the evidence checked and any work still outstanding.

## Preparation

- Run `npm run dev` and open `http://127.0.0.1:3000` in a standalone browser tab. Confirm that `/api/health` shows Gemini and synthetic analysis enabled.
- Use **Settings → Reset Guest Session** before rehearsal. Prepare a fresh desktop or mobile tab for the live demo. A reload clears the current session and report.
- Use only the built-in fictional samples. Check the consent box in the upload panel before selecting a sample. Each selection generates a PDF and calls the actual analysis endpoint. To preserve quota, rehearse only the branch you plan to demonstrate.

| Set | How to select it | Expected outcome |
|---|---|---|
| Complete passport | Choose **Yes / No / No** for passport eligibility. Analyze the complete sample for K35A, birth certificate, NIC and photo acknowledgment. | 100% when the four samples pass. |
| Missing passport evidence | Analyze a single complete passport item, then assess. | 25% and three mandatory items missing. |
| Unreadable or inconsistent passport evidence | Choose **Analyze unreadable sample** on a mandatory row, or use the inconsistent birth certificate alongside the matching K35A and NIC. | A readability or consistency issue blocks the ready result. An inconsistent set may still show full document coverage. |
| Birth certificate copy | Choose the paper Form B 63 route and counter collection. Analyze the B 63 and payment receipt samples. | 100% when both pass. Switching to postal delivery adds the envelope. |
| First-time light-vehicle driving licence | Choose the computerized office and NIC route. Analyze the NIC, birth certificate and medical certificate samples. | Three applicable documents. A single passing medical certificate gives 33%. |

The reported classifications depend on the live model. An unreadable fixture contains only the synthetic watermark, so the analysis can classify it as unreadable, unidentified, or the wrong type. Every outcome blocks readiness for that item.

## Three-minute demonstration

| Time | Action and narration |
|---|---|
| 0:00–0:30 | Ask “I need to get a passport. How do I do that?” Explain that the registry selects one service and the assistant retrieves passages from that department. |
| 0:30–1:00 | Open a citation and then the passport checklist. Select the standard in-person adult case. Show how the checklist distinguishes mandatory and conditional evidence. |
| 1:00–1:55 | Choose one complete synthetic sample, confirm consent and analyze it. Open the findings to show field presence and readability. |
| 1:55–2:30 | Assess and print the report. Point to 25%, the three missing documents, and the next official step. |
| 2:30–3:00 | Open the certified birth certificate copy guide. Toggle postal delivery to show the additional envelope requirement and the linked source. |

## Five-minute technical demonstration

| Time | Action and narration |
|---|---|
| 0:00–1:00 | Ask the passport question and a short follow-up. Open the official citation. Ask for a lost NIC or passport renewal to demonstrate the scoped fallback. |
| 1:00–2:00 | Open the passport workflow. Show the K35A and birth rows, choose a fictional PDF and inspect the field-presence result. |
| 2:00–3:00 | Show how a missing or unreadable item affects the report. Replace it with a complete sample and show recalculation. Explain that the calculation measures checklist coverage and can separately flag inconsistency. |
| 3:00–4:15 | Switch to birth certificate copies. Load the B 63 and payment receipt samples. Compare counter and postal readiness using the same evidence. |
| 4:15–5:00 | Summarize the architecture and privacy boundary. Show the three official service guides and the distinction between a preparation report and a department decision. |

## Architecture and Google technologies

Vite and React call an Express API on the same origin. The registry supplies the allowed service, evidence passages, and extraction fields. Google Gemini SDK returns structured chat and multimodal results. The server validates the outputs, resolves IDs to official citations, checks document dates and limitations, and runs the deterministic readiness engine. Temporary in-memory evidence is isolated by session and service. The Dockerfile is prepared for a private Cloud Run demo with a Secret Manager key binding. No paid infrastructure is required for local development beyond whatever Gemini terms and quotas apply to the configured project.

## Language review

Ask the same questions in English, Sinhala and Tamil. Test both explicit language selection and automatic script detection. Examples include:

- Sinhala: “පළමු වරට රියදුරු බලපත්‍රයක් ලබා ගන්නේ කොහොමද?”
- Tamil: “என் பிறப்புச் சான்றிதழின் நகலை எப்படிப் பெறுவது?”
- Contextual follow-up: “என்ன ஆவணங்கள் தேவை?”

Ask each native reviewer to check the service and channel selected, correct rendering, plain wording, the spelling and meaning of official document names, equivalent mandatory/conditional rules, and that every factual claim is supported by the linked source. Check that an unsupported scenario is clearly declined, that source titles are preserved, and that the response is labeled as an AI translation. Record the locale, query, source IDs, observed issue and proposed wording. The product does not certify translation quality.

## Troubleshooting and limits

- **Quota or credentials** — Check the server’s Gemini settings and project limits. Use the service guide and existing official links during a provider interruption. The app does not substitute fabricated chat or analysis.
- **Blocked origin** — Open CivicReady directly from the local URL or authorized service proxy. Sandboxed iframe origins are rejected.
- **Evidence unavailable** — Remove the expired entry and upload the fictional sample again. Server restarts and evidence expiry can require a new session.
- **Extraction needs review** — Use the full, clean sample and select its corresponding requirement. The tool checks visible fields with AI and cannot establish authenticity, original possession, medical fitness or eligibility.
- **Unavailable workflows** — Passport renewal, NIC applications and police clearance are outside the three reviewed scopes. The paper birth workflow does not submit an online e-BMD request and the driving workflow does not book tests.
