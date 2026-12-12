import type { Specialty } from "../types";
import type { BiomarkerDef } from "./biomarkers";

/**
 * More common blood and urine tests, so the built-in reader recognises the lines found on everyday lab reports.
 * Like the core list, no reference ranges are stored here: a result is only ever compared with the range the lab printed on the report.
 * Wording is deliberately general: what the test measures, why it is sometimes low or high, and what to ask a doctor.
 */
const LIMITS = [
  "Laboratories use different methods, units and reference ranges, so values from different labs are not always directly comparable.",
  "A single result is a snapshot; clinicians interpret it alongside symptoms, history and repeat tests.",
];
const GENERAL_LOW = "Many different causes are possible, and some low results are harmless. Which one applies depends on your history and other results.";
const GENERAL_HIGH = "Many different causes are possible, and some high results are harmless or temporary. Which one applies depends on your history and other results.";

interface Spec {
  key: string;
  name: string;
  aliases: string[];
  specialty: Specialty;
  what: string;
  low?: string;
  high?: string;
  note?: string;
  missing?: string[];
  questions?: string[];
  sources?: string[];
}

function mk(s: Spec): BiomarkerDef {
  return {
    key: s.key,
    name: s.name,
    aliases: s.aliases,
    specialty: s.specialty,
    panel: false,
    what: s.what,
    reasonsLow: [s.low ?? GENERAL_LOW],
    reasonsHigh: [s.high ?? GENERAL_HIGH],
    limitations: s.note ? [...LIMITS, s.note] : LIMITS,
    missing: s.missing ?? ["Other results from the same report", "A repeat of this test, if your doctor thinks it is useful", "Symptoms and medicines that could affect it"],
    questions: s.questions ?? [`Does my ${s.name} result need a repeat test or any follow-up?`],
    sourceIds: s.sources ?? ["medlineplus-labtests"],
  };
}

export const MORE_BIOMARKERS: BiomarkerDef[] = [
  // ── blood count ──
  mk({ key: "wbc", name: "White blood cells (WBC)", aliases: ["total leucocyte count", "total leukocyte count", "total wbc count", "white blood cell count", "white blood cells", "leucocytes", "leukocytes", "wbc count", "wbc", "tlc"], specialty: "Haematology",
    what: "White blood cells are part of the body's defence against infection. The count shows how many are in the blood.",
    low: "Some infections, some medicines, and conditions of the bone marrow or immune system can be associated with a lower count.",
    high: "Infection, inflammation, stress, smoking and some medicines can be associated with a higher count.",
    questions: ["Does my white cell count need a repeat, and is a differential count (the types of white cells) useful?"] }),
  mk({ key: "platelets", name: "Platelets", aliases: ["platelet count", "platelets", "plt count", "plt"], specialty: "Haematology",
    what: "Platelets are small blood cells that help the blood clot.",
    low: "Some infections (such as dengue), some medicines, and conditions of the bone marrow or immune system can be associated with a lower count.",
    high: "Iron deficiency, infection, inflammation and recovery after illness can be associated with a higher count.",
    note: "A very low or very high platelet count is usually repeated and looked at together with symptoms.",
    questions: ["Does my platelet count need to be repeated, and is it linked to anything else in my results?"] }),
  mk({ key: "hematocrit", name: "Haematocrit (PCV)", aliases: ["packed cell volume", "haematocrit", "hematocrit", "pcv", "hct"], specialty: "Haematology",
    what: "Haematocrit is the share of the blood that is made up of red blood cells.",
    low: "Anaemia, blood loss and some long-term conditions can be associated with a lower value.",
    high: "Dehydration, living at altitude, smoking and some lung or blood conditions can be associated with a higher value.",
    questions: ["Does my haematocrit fit with my haemoglobin and the rest of my blood count?"], sources: ["medlineplus-anemia", "medlineplus-labtests"] }),
  mk({ key: "rbc", name: "Red blood cell count (RBC)", aliases: ["total rbc count", "red blood cell count", "red blood cells", "red cell count", "rbc count", "erythrocytes", "rbc"], specialty: "Haematology",
    what: "The red blood cell count shows how many red cells, which carry oxygen, are in the blood.",
    low: "Anaemia, blood loss and some nutrient shortages can be associated with a lower count.",
    high: "Dehydration, living at altitude, smoking and some blood conditions can be associated with a higher count.",
    sources: ["medlineplus-anemia", "medlineplus-labtests"] }),
  mk({ key: "mch", name: "MCH", aliases: ["mean corpuscular haemoglobin", "mean corpuscular hemoglobin", "mean cell haemoglobin", "mch"], specialty: "Haematology",
    what: "MCH is the average amount of haemoglobin in each red blood cell.",
    low: "Iron deficiency and some inherited blood conditions can be associated with a lower value.",
    high: "A shortage of vitamin B12 or folate can be associated with a higher value.",
    sources: ["medlineplus-anemia", "medlineplus-labtests"] }),
  mk({ key: "mchc", name: "MCHC", aliases: ["mean corpuscular haemoglobin concentration", "mean corpuscular hemoglobin concentration", "mean cell haemoglobin concentration", "mchc"], specialty: "Haematology",
    what: "MCHC is the average concentration of haemoglobin inside red blood cells.",
    sources: ["medlineplus-anemia", "medlineplus-labtests"] }),
  mk({ key: "rdw", name: "RDW", aliases: ["red cell distribution width", "red blood cell distribution width", "rdw-cv", "rdw-sd", "rdw"], specialty: "Haematology",
    what: "RDW shows how much the size of the red blood cells varies.",
    high: "A mix of small and large red cells, for example in some nutrient shortages, can be associated with a higher value.",
    sources: ["medlineplus-anemia", "medlineplus-labtests"] }),
  mk({ key: "esr", name: "ESR", aliases: ["erythrocyte sedimentation rate", "sedimentation rate", "esr"], specialty: "General Medicine",
    what: "ESR is a general marker that can go up when there is inflammation somewhere in the body. It does not say where.",
    high: "Infection, inflammation, anaemia, pregnancy and older age can be associated with a higher value.",
    note: "ESR is not specific: a doctor uses it with symptoms and other tests.",
    questions: ["Is my ESR result related to anything else in my reports, and does it need to be repeated?"] }),
  mk({ key: "neutrophils", name: "Neutrophils", aliases: ["absolute neutrophil count", "neutrophils", "neutrophil"], specialty: "Haematology",
    what: "Neutrophils are the most common type of white blood cell and often rise in bacterial infection.",
    low: "Some infections, medicines and bone marrow conditions can be associated with a lower value.",
    high: "Bacterial infection, inflammation, stress and some medicines can be associated with a higher value." }),
  mk({ key: "lymphocytes", name: "Lymphocytes", aliases: ["absolute lymphocyte count", "lymphocytes", "lymphocyte"], specialty: "Haematology",
    what: "Lymphocytes are a type of white blood cell that plays a role in fighting viral infections and in the immune system.",
    low: "Some infections, medicines and immune conditions can be associated with a lower value.",
    high: "Viral infections and some other conditions can be associated with a higher value." }),

  // ── salts, kidney ──
  mk({ key: "sodium", name: "Sodium", aliases: ["serum sodium", "sodium"], specialty: "Nephrology",
    what: "Sodium is a salt in the blood that helps control the body's water balance.",
    low: "Too much water, some medicines (including some water tablets), heart, liver or kidney conditions, and illness with vomiting or diarrhoea can be associated with a low level.",
    high: "Not drinking enough fluid and some hormone or kidney conditions can be associated with a high level.",
    note: "A result far outside the printed range should be looked at promptly by a doctor.",
    missing: ["Potassium and other salts from the same report", "Kidney tests (creatinine, urea)", "Medicines such as water tablets", "Symptoms such as confusion, vomiting or extreme thirst"],
    questions: ["Is my sodium level something that needs a repeat test soon, and could a medicine be affecting it?"] }),
  mk({ key: "potassium", name: "Potassium", aliases: ["serum potassium", "potassium"], specialty: "Nephrology",
    what: "Potassium is a salt in the blood that matters for the heart rhythm and for muscles and nerves.",
    low: "Vomiting, diarrhoea, some water tablets and some other medicines can be associated with a low level.",
    high: "Reduced kidney function, some medicines and a sample that was handled badly can be associated with a high level.",
    note: "A result far outside the printed range should be looked at promptly by a doctor.",
    missing: ["Kidney tests (creatinine, urea, eGFR)", "Medicines such as water tablets or blood pressure medicines", "Whether the sample was haemolysed (damaged cells)", "Symptoms such as weakness or palpitations"],
    questions: ["Does my potassium level need a repeat test soon, and could a medicine or the sample have affected it?"] }),
  mk({ key: "chloride", name: "Chloride", aliases: ["serum chloride", "chloride"], specialty: "Nephrology",
    what: "Chloride is a salt in the blood that works together with sodium and helps keep body fluids balanced." }),
  mk({ key: "bicarbonate", name: "Bicarbonate", aliases: ["total co2", "bicarbonate", "hco3"], specialty: "Nephrology",
    what: "Bicarbonate helps keep the blood from becoming too acidic or too alkaline." }),
  mk({ key: "urea", name: "Urea / BUN", aliases: ["blood urea nitrogen", "urea nitrogen", "serum urea", "blood urea", "urea", "bun"], specialty: "Nephrology",
    what: "Urea is a waste product made when the body uses protein. The kidneys clear it from the blood.",
    low: "Low protein intake, some liver conditions and pregnancy can be associated with a low value.",
    high: "Dehydration, reduced kidney function, a high-protein diet and some medicines can be associated with a high value.",
    missing: ["Creatinine and eGFR from the same report", "Fluid intake and hydration", "Medicines that affect the kidneys"],
    questions: ["Do my urea and creatinine together suggest my kidneys need a closer look?"], sources: ["medlineplus-ckd", "medlineplus-labtests"] }),
  mk({ key: "uric_acid", name: "Uric acid", aliases: ["serum uric acid", "uric acid"], specialty: "General Medicine",
    what: "Uric acid is a waste product that can build up in the blood. High levels are linked to gout and kidney stones in some people.",
    high: "Diet, alcohol, being overweight, reduced kidney function and some medicines can be associated with a high level.",
    questions: ["Is my uric acid level related to any joint pain I have, and does it need follow-up?"] }),
  mk({ key: "magnesium", name: "Magnesium", aliases: ["serum magnesium", "magnesium"], specialty: "General Medicine",
    what: "Magnesium is a mineral needed by muscles, nerves and the heart.",
    low: "Poor intake, alcohol, long-term diarrhoea and some medicines can be associated with a low level." }),
  mk({ key: "phosphorus", name: "Phosphorus", aliases: ["inorganic phosphorus", "serum phosphorus", "phosphorus", "phosphate"], specialty: "Nephrology",
    what: "Phosphorus is a mineral needed for bones and energy. The kidneys help keep its level steady.",
    high: "Reduced kidney function and some hormone conditions can be associated with a high level.",
    sources: ["medlineplus-ckd", "medlineplus-labtests"] }),

  // ── liver ──
  mk({ key: "alt", name: "ALT (SGPT)", aliases: ["alanine aminotransferase", "alanine transaminase", "sgpt", "alt"], specialty: "Gastroenterology",
    what: "ALT is an enzyme found mainly in the liver. It can rise when liver cells are irritated or damaged.",
    high: "Fatty liver, alcohol, some medicines, viral hepatitis and other liver conditions can be associated with a high level.",
    note: "A raised value is a reason to ask questions, not a diagnosis.",
    missing: ["AST and the other liver tests from the same report", "Alcohol use and medicines, including over-the-counter ones", "Hepatitis tests, if your doctor thinks they are needed"],
    questions: ["Do my liver tests need a repeat, and could a medicine or alcohol be affecting them?"] }),
  mk({ key: "ast", name: "AST (SGOT)", aliases: ["aspartate aminotransferase", "aspartate transaminase", "sgot", "ast"], specialty: "Gastroenterology",
    what: "AST is an enzyme found in the liver and also in muscle and the heart.",
    high: "Liver conditions, alcohol, some medicines, and muscle injury or hard exercise can be associated with a high level.",
    questions: ["Do my AST and ALT results together need any follow-up?"] }),
  mk({ key: "alp", name: "Alkaline phosphatase (ALP)", aliases: ["alkaline phosphatase", "alk phos", "alp"], specialty: "Gastroenterology",
    what: "ALP is an enzyme found in the liver, bile ducts and bones.",
    high: "Liver or bile duct conditions, bone growth or bone conditions, and pregnancy can be associated with a high level." }),
  mk({ key: "ggt", name: "GGT", aliases: ["gamma glutamyl transferase", "gamma glutamyl transpeptidase", "gamma gt", "ggtp", "ggt"], specialty: "Gastroenterology",
    what: "GGT is a liver enzyme that is sensitive to bile duct problems, alcohol and some medicines.",
    high: "Alcohol, some medicines, fatty liver and bile duct conditions can be associated with a high level." }),
  mk({ key: "bilirubin_total", name: "Bilirubin (total)", aliases: ["total bilirubin", "bilirubin total", "bilirubin, total", "serum bilirubin", "bilirubin"], specialty: "Gastroenterology",
    what: "Bilirubin is a yellow substance made when old red blood cells break down. The liver clears it, and a high level can cause yellowing of the skin or eyes.",
    high: "Liver or bile duct conditions, rapid breakdown of red cells, and harmless inherited variations (such as Gilbert's) can be associated with a high level." }),
  mk({ key: "bilirubin_direct", name: "Bilirubin (direct)", aliases: ["direct bilirubin", "bilirubin direct", "bilirubin, direct", "conjugated bilirubin"], specialty: "Gastroenterology",
    what: "Direct bilirubin is the part of bilirubin that the liver has already processed." }),
  mk({ key: "albumin", name: "Albumin", aliases: ["serum albumin", "albumin"], specialty: "Gastroenterology",
    what: "Albumin is a protein made by the liver. It helps keep fluid in the blood vessels and carries substances around the body.",
    low: "Liver or kidney conditions, poor nutrition and long-term illness can be associated with a low level." }),
  mk({ key: "total_protein", name: "Total protein", aliases: ["serum total protein", "total protein", "protein total", "protein, total", "serum protein"], specialty: "Gastroenterology",
    what: "Total protein is the sum of albumin and the other proteins in the blood." }),

  // ── blood sugar ──
  mk({ key: "glucose", name: "Glucose", aliases: ["random blood glucose", "random blood sugar", "random glucose", "plasma glucose", "serum glucose", "blood glucose", "blood sugar", "glucose", "rbs"], specialty: "Endocrinology",
    what: "Glucose is the sugar in the blood. The meaning of a result depends on whether the sample was taken fasting, after a meal, or at a random time.",
    low: "Skipping meals, some diabetes medicines, and some other conditions can be associated with a low level.",
    high: "Eating shortly before the test, stress and illness, and diabetes or pre-diabetes can be associated with a high level.",
    note: "SanoAI cannot tell from the line alone whether the sample was fasting, so it only compares the value with the range printed on the report.",
    missing: ["Whether the sample was fasting, after a meal or random", "HbA1c", "Medicines such as diabetes treatment or steroids"],
    questions: ["Was this a fasting sample, and do I need an HbA1c or a repeat test?"], sources: ["medlineplus-diabetes", "who-diabetes"] }),
  mk({ key: "pp_glucose", name: "Glucose (after a meal)", aliases: ["post prandial blood sugar", "postprandial blood sugar", "post prandial glucose", "postprandial glucose", "glucose post prandial", "glucose (pp)", "pp glucose", "ppbs", "ppbg", "2 hour glucose"], specialty: "Endocrinology",
    what: "This glucose test is taken a set time (often two hours) after a meal, to see how the body handles sugar.",
    sources: ["medlineplus-diabetes", "who-diabetes"] }),

  // ── thyroid ──
  mk({ key: "free_t3", name: "Free T3", aliases: ["free triiodothyronine", "free t3", "ft3"], specialty: "Endocrinology",
    what: "Free T3 is the active thyroid hormone circulating in the blood.",
    sources: ["medlineplus-hypothyroid", "medlineplus-labtests"] }),
  mk({ key: "t3", name: "Total T3", aliases: ["total triiodothyronine", "triiodothyronine", "total t3", "t3"], specialty: "Endocrinology",
    what: "Total T3 measures thyroid hormone T3, both the part bound to proteins and the free part.",
    sources: ["medlineplus-hypothyroid", "medlineplus-labtests"] }),
  mk({ key: "t4", name: "Total T4", aliases: ["total thyroxine", "thyroxine", "total t4", "t4"], specialty: "Endocrinology",
    what: "Total T4 measures thyroid hormone T4, both the part bound to proteins and the free part.",
    sources: ["medlineplus-hypothyroid", "medlineplus-labtests"] }),

  // ── cholesterol, inflammation ──
  mk({ key: "vldl", name: "VLDL cholesterol", aliases: ["vldl cholesterol", "vldl-c", "vldl"], specialty: "Cardiology",
    what: "VLDL is a type of cholesterol particle that carries triglycerides in the blood.",
    sources: ["medlineplus-cholesterol", "medlineplus-labtests"] }),
  mk({ key: "crp", name: "C-reactive protein (CRP)", aliases: ["high sensitivity c-reactive protein", "high sensitivity crp", "c-reactive protein", "c reactive protein", "hs-crp", "hscrp", "crp"], specialty: "General Medicine",
    what: "CRP is a general marker that rises quickly when there is inflammation or infection somewhere in the body. It does not say where.",
    high: "Infection, inflammation, injury and some long-term conditions can be associated with a high level.",
    note: "CRP is not specific: a doctor reads it together with symptoms and other tests.",
    questions: ["What could be behind my CRP result, and does it need a repeat?"] }),
];
