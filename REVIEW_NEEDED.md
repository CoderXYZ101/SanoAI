# Needs review by a clinician

**Nothing in this file, or in the app's knowledge base and safety rules, has been reviewed by a clinician.**
Do not mark an item as reviewed unless a named clinician has checked it.

## Warning rules added without a clinical source entry (`src/ai/safety.ts`)
These only raise more warnings. Please check the level (emergency or urgent) and the wording.

- [ ] Plain chest pain or breathing trouble happening now is **urgent** in English (it already was in the Indian-language lists).
- [ ] Pregnancy, **urgent**: bleeding, spotting, severe cramps or headache, blurred vision, baby moving less, waters breaking.
- [ ] Pregnancy with heavy bleeding is **emergency**.
- [ ] Babies and young children, **urgent**: fever or poor feeding in a child given as "N days/weeks/months old" (any number of months up to 99);
      very drowsy, not drinking, no wet nappies, stiff neck.
- [ ] Babies and young children, **emergency**: hard to wake, fits.
- [ ] Overdose and poisoning, **emergency**: a whole bottle or strip, 10 or more tablets swallowed at once, household chemicals,
      a child swallowing tablets, batteries or magnets.
- [ ] No pregnancy or child phrases were added for any Indian language.

## Health statements to check against their sources
- [ ] **Test notes in `moreBiomarkers.ts`.** Most cite only `medlineplus-labtests`, a general page on reading lab results.
      It does not support the test-specific "can be associated with" statements. Each needs its own source or removal.
- [ ] **Medicine notes in `drugs.ts`** have no source entry per note. Check them, and the prescription-only flags against Indian rules.
- [ ] `kb.ts`, fever: the statement about testing for dengue, typhoid, malaria and TB **in India** cites only a general MedlinePlus fever page.
- [ ] `kb.ts`, tuberculosis: "free under India's national TB programme" cites the WHO fact sheet; add an Indian government source.
- [ ] `factors.ts`, tobacco: check that the cited WHO page covers gutka.
- [ ] `kb.ts`, dengue: paracetamol, ibuprofen and aspirin wording (matches the WHO page on 2026-12-12; confirm it suits this app).

## Statements removed because the cited page did not support them
- "Lower BMI thresholds are often used for people of South Asian origin": not on the WHO obesity page. If India-specific
  thresholds should be shown, add a source that states them.
- "Many recorded penicillin allergies turn out not to be true allergies": not on the MedlinePlus page.
- "About 5% of healthy people fall outside a 95% reference range": reworded to what the MedlinePlus page says.

## Source links
On 2026-12-12 two links were dead and were replaced (drug allergy, lab results). The five NIH ODS pages and the CDC sleep page
refused the automated check, so open them by hand. The other links loaded, but their content was **not** checked claim by claim.

## Known safety gaps (engineering, not yet fixed)
- [ ] "What's known and unknown" still calls the AI model when the question is an emergency (the warning is shown beside the answer).
- [ ] AI-read lab values and medicine doses are not checked against the document text; only the quoted line is.
- [ ] Bodo or Dogri typed in Devanagari with the language set to "auto" gets no translated second check.
- [ ] A denied symptom can still raise a warning (for example "I am not suicidal"). This errs on the side of caution.
