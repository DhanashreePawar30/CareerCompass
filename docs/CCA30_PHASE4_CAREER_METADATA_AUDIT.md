# CareerCompass – Phase 4A: Career Metadata Audit (`CCA30_V2`)

> **Audit Scope:** Read-only audit of `server/src/data/cca30/v2/careerMetadata.ts` (`cca30-careers-v2.0.0`) and `server/src/services/cca30/cca30RecommendationService.ts`. No source code or career records were modified.  
> **Overall Assessment:** **PASS WITH CONCERNS**

---

## 1. Current Catalogue Inventory (`14` Records)

| # | `careerId` | Career Title | Primary | Secondary | RIASEC | Reasoning | Work Setting | Work Values | Training Horizon | Mandatory Subjects |
|---:|---|---|---|---|---|---|---|---|---|---|
| 1 | `software-developer` | Software Developer | `TEC` | — | `I, C, R` | Numerical, Abstract/spatial | `DESK_BASED` | `LEARNING_CHALLENGE`, `CREATIVITY`, `EARNINGS` | `ABOUT_3_TO_4_YEARS` | None |
| 2 | `data-analyst` | Data Analyst | `TEC` | `BUS` | `I, C` | Numerical, Verbal | `DESK_BASED` | `LEARNING_CHALLENGE`, `SECURITY` | `ABOUT_3_TO_4_YEARS` | None |
| 3 | `mechanical-engineer` | Mechanical Engineer | `ENG` | — | `R, I` | Numerical, Abstract/spatial | `HANDS_ON_WORKPLACE` | `LEARNING_CHALLENGE`, `SECURITY` | `ABOUT_3_TO_4_YEARS` | Physics, Mathematics |
| 4 | `physician-doctor` | Medical Doctor / Physician | `HLT` | — | `I, S` | Verbal, Numerical | `PEOPLE_FACING_INDOORS` | `IMPACT`, `SECURITY`, `LEARNING_CHALLENGE` | `SEVEN_OR_MORE_YEARS` | Biology, Chemistry, Physics |
| 5 | `physiotherapist` | Physiotherapist | `HLT` | `HOS` | `S, I, R` | Verbal | `PEOPLE_FACING_INDOORS` | `IMPACT`, `WORK_LIFE_BALANCE` | `ABOUT_5_TO_6_YEARS` | Biology |
| 6 | `chartered-accountant-analyst` | Financial Analyst / Accountant | `BUS` | — | `C, E` | Numerical, Verbal | `DESK_BASED` | `SECURITY`, `EARNINGS` | `ABOUT_5_TO_6_YEARS` | None |
| 7 | `lawyer-policy-analyst` | Lawyer / Legal & Policy Analyst | `LAW` | — | `E, S, I` | Verbal, Abstract/spatial | `PEOPLE_FACING_INDOORS` | `IMPACT`, `STATUS_LEADERSHIP` | `ABOUT_5_TO_6_YEARS` | None |
| 8 | `educator-counsellor` | Teacher / School Counsellor | `EDU` | — | `S, A` | Verbal | `PEOPLE_FACING_INDOORS` | `IMPACT`, `WORK_LIFE_BALANCE` | `ABOUT_5_TO_6_YEARS` | None |
| 9 | `architect` | Architect | `CRE` | `ENG` | `A, R, I` | Abstract/spatial, Numerical | `HANDS_ON_WORKPLACE` | `CREATIVITY`, `IMPACT` | `ABOUT_5_TO_6_YEARS` | Mathematics |
| 10 | `ux-visual-designer` | UX / Visual Designer | `CRE` | `TEC` | `A, I, E` | Abstract/spatial, Verbal | `DESK_BASED` | `CREATIVITY`, `LEARNING_CHALLENGE` | `ABOUT_3_TO_4_YEARS` | None |
| 11 | `research-scientist` | Research Scientist (Physics / Chemistry / Maths) | `SCI` | — | `I` | Numerical, Abstract/spatial, Verbal | `DESK_BASED` | `LEARNING_CHALLENGE`, `IMPACT` | `SEVEN_OR_MORE_YEARS` | None |
| 12 | `veterinary-agricultural-scientist` | Agricultural / Veterinary Scientist | `AGR` | `HLT` | `R, I` | Numerical, Verbal | `OUTDOOR_OR_MOBILE` | `IMPACT`, `WORK_LIFE_BALANCE` | `ABOUT_3_TO_4_YEARS` | None |
| 13 | `hospitality-sports-manager` | Hospitality, Events & Sports Manager | `HOS` | `BUS` | `E, S` | Verbal | `PEOPLE_FACING_INDOORS` | **MISSING (`undefined`)** | `ABOUT_3_TO_4_YEARS` | None |
| 14 | `skilled-trades-aviation-tech` | Aviation / Electrical Technician & Trades Specialist | `TRD` | `ENG` | `R, C` | Abstract/spatial, Numerical | `HANDS_ON_WORKPLACE` | `SECURITY`, `WORK_LIFE_BALANCE` | `UP_TO_1_YEAR` | None |

---

## 2. Cluster Coverage Table

| Cluster Code | Cluster Name | Primary Careers | Secondary Assignments | Coverage Status |
|---|---|---:|---:|---|
| `HLT` | Health and life sciences | 2 | 1 | Minimal (2 primary; needs allied health/nursing) |
| `TEC` | Technology and computing | 2 | 1 | Minimal (2 primary; needs cybersecurity/cloud) |
| `ENG` | Engineering and manufacturing | 1 | 2 | **Underrepresented (1 primary)** |
| `BUS` | Business, finance and management | 1 | 2 | **Underrepresented (1 primary)** |
| `LAW` | Law, government and defence | 1 | 0 | **Underrepresented (1 primary, 0 secondary)** |
| `EDU` | Education and human services | 1 | 0 | **Underrepresented (1 primary, 0 secondary)** |
| `CRE` | Creative, media and design | 2 | 0 | Minimal (2 primary; needs media/content) |
| `SCI` | Science, maths and research | 1 | 0 | **Underrepresented (1 primary, 0 secondary)** |
| `AGR` | Agriculture, environment and food | 1 | 0 | **Underrepresented (1 primary, 0 secondary)** |
| `HOS` | Hospitality, tourism, sports and events | 1 | 1 | **Underrepresented (1 primary)** |
| `TRD` | Construction, transport and skilled trades | 1 | 0 | **Underrepresented (1 primary, 0 secondary)** |

**Key Coverage Finding:** 8 of 11 clusters have only **1 primary career**, causing top-5 recommendation lists to repeat secondary-cluster careers across unrelated profiles.

---

## 3. Record-by-Record Metadata Audit

*Note: RIASEC profiles are provisional hypotheses, not scientifically validated occupational norms.*

1. **`software-developer` (`TEC`):** Plausible RIASEC (`I, C, R`), accurate `DESK_BASED` setting and 3–4 yr duration, good alternative pathways. *Concern:* `typicalStreams` could clarify MCA/B.Sc. routes.
2. **`data-analyst` (`TEC`/`BUS`):** Plausible RIASEC (`I, C`), accurate setting/values/prerequisites.
3. **`mechanical-engineer` (`ENG`):** Plausible RIASEC (`R, I`), accurate mandatory `Physics, Mathematics` note and polytechnic lateral-entry alternative.
4. **`physician-doctor` (`HLT`):** Plausible RIASEC (`I, S`), accurate `PCB` mandatory subjects and `SEVEN_OR_MORE_YEARS` horizon.
5. **`physiotherapist` (`HLT`/`HOS`):** Plausible RIASEC (`S, I, R`), accurate `Biology` prerequisite. *Concern:* Training duration (`4.5 yrs BPT`) fits `ABOUT_5_TO_6_YEARS`, though entry BPT alone is 4.5 yrs.
6. **`chartered-accountant-analyst` (`BUS`):** Combines Financial Analyst and Chartered Accountant (`5–6 yrs`); splitting CA vs. Corporate Financial Analyst would improve precision.
7. **`lawyer-policy-analyst` (`LAW`):** Plausible (`E, S, I`), accurate CLAT/LLB pathways. *Concern:* Combines Litigation/Corporate Law with Public Policy.
8. **`educator-counsellor` (`EDU`):** Plausible (`S, A`), *Concern:* Combines School Teacher (`B.Ed.`) and Counsellor (`M.A. Psychology`), which have distinct qualification paths.
9. **`architect` (`CRE`/`ENG`):** Plausible (`A, R, I`), accurate `Mathematics` + NATA/JEE Paper 2 note. *Concern:* `workSetting` is `HANDS_ON_WORKPLACE`, whereas architectural practice is split between `DESK_BASED` (CAD/design) and site visits.
10. **`ux-visual-designer` (`CRE`/`TEC`):** Plausible (`A, I, E`), accurate stream openness and portfolio pathways.
11. **`research-scientist` (`SCI`):** Plausible (`I`), accurate `SEVEN_OR_MORE_YEARS`. *Concern:* Missing `mandatorySubjects` / `PCM`/`PCB` prerequisite clarity for BS-MS/B.Sc. Science.
12. **`veterinary-agricultural-scientist` (`AGR`/`HLT`):** *Concern:* Combines `B.Sc. Agriculture` (4 yrs) and `B.V.Sc. & A.H.` (5.5 yrs + mandatory PCB/NEET in India); should be split into two records.
13. **`hospitality-sports-manager` (`HOS`/`BUS`):** *Missing Metadata:* `workValues` is `undefined` (correctly reported as `Unavailable`). Combines Hospitality Management, Event Planning, and Sports Management.
14. **`skilled-trades-aviation-tech` (`TRD`/`ENG`):** *Concern:* Combines 1-year ITI Electrical Trades with DGCA-regulated Aviation Maintenance Engineering (AME, 2–3 yrs + PCM requirement).

---

## 4. Candidate Career Expansion (For Expert Review — Not Inserted)

### `ENG` – Engineering and manufacturing
1. **Civil / Structural Engineer** (`ENG`, sec: `TRD`) — Research: RIASEC (`R, I, C`), `HANDS_ON_WORKPLACE`/`OUTDOOR_OR_MOBILE`; Verify: PCM + B.E./B.Tech / Diploma lateral entry. Improves coverage of infrastructure/construction engineering.
2. **Electronics & Embedded Systems Engineer** (`ENG`, sec: `TEC`) — Research: RIASEC (`R, I`); Verify: PCM prerequisites. Bridges hardware and computing.
3. **Chemical / Process Engineer** (`ENG`, sec: `SCI`) — Research: RIASEC (`I, R`); Verify: PCM prerequisites. Covers manufacturing/materials/energy.

### `BUS` – Business, finance and management
1. **Marketing & Brand Strategist** (`BUS`, sec: `CRE`) — Research: RIASEC (`E, A, S`); Verify: BBA/B.Com/BA pathways. Adds Enterprising/creative business path.
2. **Human Resources & Talent Specialist** (`BUS`, sec: `EDU`) — Research: RIASEC (`S, E, C`); Verify: BBA/MBA HR pathways. Covers people-oriented business roles.
3. **Operations & Supply Chain Analyst** (`BUS`, sec: `TRD`) — Research: RIASEC (`C, E, R`); Verify: quantitative/commerce prerequisites. Covers logistics and operations.

### `LAW` – Law, government and defence
1. **Civil Services / Public Administration Officer** (`LAW`, sec: `EDU`) — Research: RIASEC (`E, S, C`); Verify: any bachelor's degree + UPSC/State PSC eligibility.
2. **Defence Officer (Armed Forces Technical / Non-Technical)** (`LAW`, sec: `TRD`) — Research: RIASEC (`R, E, S`); Verify: NDA (PCM for Air Force/Navy) / CDS eligibility, age & medical standards.
3. **Public Policy & Governance Researcher** (`LAW`, sec: `SCI`) — Research: RIASEC (`I, S, E`); Verify: Humanities/Economics/Law degree tracks.

### `EDU` – Education and human services
1. **Clinical / Counselling Psychologist** (`EDU`, sec: `HLT`) — Research: RIASEC (`S, I`); Verify: B.A./B.Sc. Psychology + M.A./M.Phil RCI licensing rules in India.
2. **Social Worker / Community Development Specialist** (`EDU`, sec: `LAW`) — Research: RIASEC (`S, E`); Verify: BSW/MSW eligibility.
3. **Corporate Trainer / Instructional Designer** (`EDU`, sec: `TEC`) — Research: RIASEC (`S, A, C`); Verify: degree + EdTech/L&D pathways.

### `SCI` – Science, maths and research
1. **Statistician / Quantitative Researcher** (`SCI`, sec: `TEC`) — Research: RIASEC (`I, C`); Verify: Mathematics/Statistics at Class 11–12.
2. **Biotechnologist / Life Sciences Researcher** (`SCI`, sec: `HLT`) — Research: RIASEC (`I, R`); Verify: PCB/PCM + B.Sc./B.Tech Biotech eligibility.
3. **Environmental / Climate Scientist** (`SCI`, sec: `AGR`) — Research: RIASEC (`I, R`); Verify: Science stream prerequisites.

### `AGR` – Agriculture, environment and food
1. **Veterinarian (B.V.Sc. & A.H.)** (`AGR`, sec: `HLT`) — Research: RIASEC (`R, I, S`); Verify: mandatory PCB + NEET/entrance, 5.5-year duration.
2. **Food Technologist / Quality & Safety Specialist** (`AGR`, sec: `SCI`) — Research: RIASEC (`I, C, R`); Verify: PCB/PCM + B.Tech/B.Sc. Food Tech.
3. **Forestry & Wildlife Conservation Officer** (`AGR`, sec: `LAW`) — Research: RIASEC (`R, I`); Verify: B.Sc. Forestry / IFS exam eligibility.

### `HOS` – Hospitality, tourism, sports and events
1. **Culinary Arts / Executive Chef** (`HOS`, sec: `CRE`) — Research: RIASEC (`R, A, E`); Verify: IHM/culinary diploma vs. BHM, `HANDS_ON_WORKPLACE`.
2. **Sports Coach / Exercise & Fitness Specialist** (`HOS`, sec: `EDU`) — Research: RIASEC (`S, R, E`); Verify: B.P.Ed. / SAI certification.
3. **Travel, Tourism & Aviation Hospitality Specialist** (`HOS`, sec: `BUS`) — Research: RIASEC (`E, S, C`); Verify: BTTM / hospitality diploma.

### `TRD` – Construction, transport and skilled trades
1. **Commercial Pilot** (`TRD`) — Research: RIASEC (`R, C, I`); Verify: mandatory Class 11–12 Physics & Mathematics + DGCA CPL medical/training cost & duration.
2. **Industrial Electrician / Mechatronics Technician** (`TRD`, sec: `ENG`) — Research: RIASEC (`R, C`); Verify: Class 10/12 + ITI/NCVT pathways.
3. **Construction & Logistics Operations Supervisor** (`TRD`, sec: `BUS`) — Research: RIASEC (`R, E, C`); Verify: Diploma in Civil/Logistics.

---

## 5. Missing Metadata & Structural Limitations in `careerMetadata.ts`
1. **Single `workSetting`:** `workSetting?: WorkSettingCode` only allows one setting, whereas careers like `architect` or `research-scientist` span multiple settings (`workSettings?: WorkSettingCode[]` would be more accurate).
2. **Single `secondaryCluster`:** `secondaryCluster?: ClusterCode` limits multi-disciplinary careers to 2 clusters.
3. **Missing `workValues` on `hospitality-sports-manager`:** Currently `undefined` (reported as `Unavailable`).
4. **Combined Career Titles:** 4 records (`chartered-accountant-analyst`, `educator-counsellor`, `veterinary-agricultural-scientist`, `skilled-trades-aviation-tech`) bundle distinct occupations with different prerequisites/durations.

---

## 6 & 7. Expert-Review Requirements & Recommended Next Actions
1. **Counselor & Subject-Expert Review:** Review all 14 existing RIASEC profiles, work values, and Indian/international academic prerequisites (`mandatorySubjects`), and split the 4 bundled career records.
2. **Add Reviewed Candidate Careers (Phase 4B):** Expand underrepresented clusters (`ENG, BUS, LAW, EDU, SCI, AGR, HOS, TRD`) to at least **3–4 primary careers per cluster** after expert sign-off.
3. **Optional Schema Enhancement:** Support `workSettings: WorkSettingCode[]` (array) in `CareerMetadataEntry` while maintaining backward compatibility.
