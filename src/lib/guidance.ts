// Rule-based, general educational content. Not personalized, not medical advice.
export type GuidanceTopic = {
  key: string;
  name: string;
  match: RegExp; // matched against documented condition names
  intro: string;
  sections: { title: string; points: string[] }[];
};

export const GUIDANCE: GuidanceTopic[] = [
  {
    key: "diabetes",
    name: "Diabetes",
    match: /diabet|sugar|hba1c/i,
    intro: "Diabetes affects how the body uses blood sugar (glucose). Day-to-day habits and regular check-ups are commonly discussed parts of living with it.",
    sections: [
      { title: "Food & nutrition", points: ["Many people find regular meal times helpful.", "Whole grains, vegetables, pulses and lean proteins are commonly recommended in general healthy-eating guidance.", "Sugary drinks and highly refined foods are often discussed as things to limit — ask your doctor or a dietitian what suits you."] },
      { title: "Physical activity", points: ["General guidelines suggest regular moderate activity, such as brisk walking, for most adults.", "Check with your doctor before starting a new exercise routine."] },
      { title: "Routine monitoring", points: ["Doctors commonly order tests such as HbA1c and fasting glucose periodically.", "Regular eye, foot and kidney check-ups are often part of routine care.", "Keep a record of readings to share at appointments."] },
      { title: "General awareness", points: ["Learn the symptoms your doctor has asked you to watch for.", "Keep your medication list and reports organized for each visit."] },
    ],
  },
  {
    key: "hypertension",
    name: "Hypertension",
    match: /hypertens|blood pressure|\bbp\b/i,
    intro: "Hypertension means blood pressure that stays higher than recommended over time. It often has no symptoms, which is why regular measurement matters.",
    sections: [
      { title: "Food & nutrition", points: ["General guidance often mentions limiting added salt and processed foods.", "Fruits, vegetables and whole grains are part of most heart-healthy eating patterns.", "Ask your doctor about any specific dietary advice for you."] },
      { title: "Physical activity", points: ["Regular moderate activity is part of general heart-health guidance.", "Discuss suitable activity levels with your doctor."] },
      { title: "Routine monitoring", points: ["Home BP readings, if your doctor recommends them, are useful to bring to visits.", "Measure at similar times of day and note the readings."] },
      { title: "General awareness", points: ["Stress, sleep and tobacco use are commonly discussed with doctors.", "Never stop or change medication without speaking to your doctor."] },
    ],
  },
  {
    key: "thyroid",
    name: "Thyroid conditions",
    match: /thyroid|hypothyroid|hyperthyroid|tsh/i,
    intro: "The thyroid gland produces hormones that help regulate metabolism. Thyroid conditions are usually followed with periodic blood tests.",
    sections: [
      { title: "Food & nutrition", points: ["A balanced diet is part of general health guidance.", "Some foods and supplements can interact with thyroid medicines — ask your doctor or pharmacist about timing."] },
      { title: "Physical activity", points: ["Regular activity supports general wellbeing; discuss what's suitable for you."] },
      { title: "Routine monitoring", points: ["Doctors commonly monitor TSH and related hormone levels periodically.", "Keep your test reports together so trends can be reviewed by your doctor."] },
      { title: "General awareness", points: ["Note any changes in energy, weight or mood to discuss at appointments.", "Take medicines only as prescribed."] },
    ],
  },
];
