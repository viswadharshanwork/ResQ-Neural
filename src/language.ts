const roman =
  /\b(pakkathula|rendu|peru|m[ou]onu|oru|naalu|aayiduchu|aachu|vipathu|vibathu|thee|vizhundh[a-z]*|irukku|venum|kaayam|kaayamaga|anga|thirutham)\b/i;
const script = /[\u0b80-\u0bff]/;
const english =
  /\b(accident|fire|fall|injured|medical|crash|collision|people|ambulance|near|affected|hurt|smoke|at|street|patients?|person|fell|help|sick|injury|junction|illness|two|one|three|correction)\b/i;
export function detect(text: string) {
  if (script.test(text))
    return english.test(text) ? "Mixed Tamil / English" : "Tamil";
  if (roman.test(text))
    return english.test(text) ? "Mixed Tamil / English" : "Romanized Tamil";
  return english.test(text) ? "English" : "Unknown";
}
const substitutions: [RegExp, string][] = [
  [/ஜோன்ஸ்|ஜோன்சு/g, "jones"],
  [/எல்லிஸ்|எலிஸ்/g, "ellis"],
  [/தெரு(?:வில்|வின்)?|ஸ்ட்ரீட்|வீதி/g, "street"],
  [/மற்றும்|சந்திப்பு|சந்திப்பில்/g, "and"],
  [
    /யூனியன்\s*ஸ்கொ?யர்|யூனியன்\s*ஸ்குவேர்|யூனியன் சதுக்க(?:ம்|த்தில்|த்தின்)/g,
    "union square",
  ],
  [/சிவிக் சென்டர்/g, "civic center"],
  [/மிஷன் பே/g, "mission bay"],
  [/சைனா டவுன்|சைனாடவுன்/g, "chinatown"],
  [/ஹேய்ஸ் வேலி/g, "hayes valley"],
  [
    /விபத்து|விபத்தில்|மோதல்|மோதியது|மோதின|மோதிய|\b(?:vipat+hu|vibat+hu|modhal)\b/g,
    "accident",
  ],
  [/தீப்பற்றி|தீப்பிடி|தீ விபத்து|தீ|புகை|\b(?:thee|neruppu|pugai)\b/g, "fire"],
  [/விழுந்த|விழு|விழுந்தார்|\bvizhun\w*/g, "fall"],
  [
    /காயம்|காயமடைந்த|மருத்துவ|மயக்கம்|மயங்கி|உடல்நிலை|\b(?:kaayam|kayam|mayakkam)\b/g,
    "injured",
  ],
  [/ஆம்புலன்ஸ்|அவசர ஊர்தி/g, "ambulance"],
  [/காவல்|போலீஸ்/g, "police"],
  [/ஒருவர்|ஒருவன்|ஒருத்தர்/g, "one person"],
  [/இருவர்/g, "two people"],
  [/மூவர்/g, "three people"],
  [/ஒரு|ஒன்று|\boru\b/g, "one"],
  [/இரண்டு|ரெண்டு|\b(?:rendu|irandu)\b/g, "two"],
  [/மூன்று|மூணு|\b(?:moonu|moondru|munu)\b/g, "three"],
  [/நான்கு|நாலு|\b(?:naalu|nangu)\b/g, "four"],
  [/ஐந்து|\b(?:anju|aindhu)\b/g, "five"],
  [/ஆறு/g, "six"],
  [/ஏழு/g, "seven"],
  [/எட்டு/g, "eight"],
  [/ஒன்பது/g, "nine"],
  [/பத்து/g, "ten"],
  [/பேருக்கு|பேரை|பேர்|நபர்கள்|நபர்|மக்கள்|\b(?:per|paer|peru|paeru)\b/g, "people"],
];
export function translate(raw: string) {
  let s = raw
    .replace(/தீ விபத்து/g, " fire ")
    .replace(/[௦-௯]/g, (d) => String(d.charCodeAt(0) - 0xbe6));
  for (const [pattern, value] of substitutions)
    s = s.replace(pattern, " " + value + " ");
  return s.trim();
}
export function clean(s: string) {
  return s
    .replace(/\bst\.?(?=\s|$)/g, "street")
    .replace(/\s+/g, " ")
    .replace(
      /\b(?:jones(?: street)?\s*(?:and|&|\/|at|,|-)?\s*ellis(?: street)?|ellis(?: street)?\s*(?:and|&|\/|at|,|-)\s*jones(?: street)?)\b/g,
      "jones street & ellis street",
    )
    .trim();
}
const prompts = {
  type: ["What happened?", "என்ன நடந்தது?"],
  location: [
    "Which listed place or intersection?",
    "எந்த இடம் அல்லது தெருச் சந்திப்பு?",
  ],
  people: [
    "How many people are affected? You can mark the count unknown.",
    "எத்தனை பேர் பாதிக்கப்பட்டுள்ளனர்? தெரியாவிட்டால் எண்ணிக்கை தெரியவில்லை எனக் குறிக்கலாம்.",
  ],
  service: [
    "Only ambulance response is simulated. Can you confirm that service?",
    "ஆம்புலன்ஸ் சேவை மட்டுமே இங்கு உருவகப்படுத்தப்படுகிறது. அதை உறுதிப்படுத்த முடியுமா?",
  ],
};
export function question(
  missing: (keyof typeof prompts)[],
  ta: boolean,
  conflict: boolean,
  city?: string,
) {
  if (!missing.length)
    return ta
      ? "அறிக்கை தயார். இடத்தையும் விவரங்களையும் சரிபார்த்து உறுதிப்படுத்தவும்."
      : "Ready for review. Confirm the location and details.";
  return [
    conflict ? (ta ? "தகவல்கள் முரண்படுகின்றன." : "Conflicting details.") : "",
    ...missing.map((k) =>
      k === "location" && city
        ? ta
          ? city + " நகரில் எந்த இடம் அல்லது தெருச் சந்திப்பு?"
          : "Which listed place or intersection in " + city + "?"
        : prompts[k][ta ? 1 : 0],
    ),
  ]
    .filter(Boolean)
    .join(" ");
}
export function summary(
  type: string,
  place: string,
  count: number | null,
  ta: boolean,
) {
  const labels: Record<string, string> = {
    "Traffic collision": "வாகன விபத்து",
    "Medical assistance": "மருத்துவ உதவி",
    Fire: "தீ விபத்து",
    Fall: "கீழே விழுதல்",
  };
  return ta
    ? [
        labels[type] || "சம்பவம் தெரியவில்லை",
        place || "இடம் தெரியவில்லை",
        count === null ? "எண்ணிக்கை தெரியவில்லை" : count + " பேர்",
      ].join(" · ")
    : [
        type || "Event unknown",
        place || "Place unknown",
        count === null ? "Count unknown" : count + " affected",
      ].join(" · ");
}
