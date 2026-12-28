// Extra search words for feeders (DECISIONS.md 2026-12-20, 2026-12-28). They only help people
// find a feeder: they are never shown as the feeder's name or as its area. Each is a published
// name for the place (sources in DECISIONS.md) or the full name behind an organisation's initials;
// initials nobody could confirm are left out. Never a consumer's details.
type Row = [circle: string, codes: string, words: string[]];

const IESCO: Row[] = [
  // Feeder name and sub-division as IESCO prints them on bills (the feeder list says "SECHS"),
  // and the neighbourhood of that society's office.
  ["rawalpindi", "090001", ["F.E.C.H.S", "FECHS", "FECS", "Korang Town", "Korang", "Federal Employees Cooperative Housing Society"]],
  // Markets and the sector centres they are known as.
  ["islamabad", "086411", ["F-7 Markaz", "Jinnah Super Market"]],
  ["islamabad", "022306", ["Jinnah Super Market"]],
  ["islamabad", "086419", ["F-6 Markaz", "Supermarket"]],
  ["islamabad", "022318", ["F-8 Markaz", "Ayyub Market"]],
  ["islamabad", "122316", ["Ayub Market"]],
  ["islamabad", "122311", ["G-9 Markaz"]],
  ["islamabad", "122313 022332", ["Karachi Company"]],
  ["islamabad", "017401", ["F-6"]],
  ["islamabad", "022303", ["G-6", "Abpara Market"]],
  // Housing societies.
  ["rawalpindi", "090003 090004", ["National Police Foundation", "Police Foundation"]],
  ["islamabad", "104009 069230", ["National Police Foundation", "Police Foundation"]],
  ["rawalpindi", "090012 090013", ["CBR Town", "Central Board of Revenue"]],
  ["rawalpindi", "090014 090015", ["PWD Housing Society", "Pakistan PWD", "Public Works Department"]],
  ["rawalpindi", "090005 090006", ["Media Town"]],
  ["attock", "081012", ["Multi Gardens", "Multi Professional Cooperative Housing Society"]],
  ["islamabad", "104008", ["Multi Professional Cooperative Housing Society"]],
  ["rawalpindi", "061131", ["Falcon Complex", "Air Force Officers Housing Scheme"]],
  ["islamabad", "069225 072713 072726 086408 105519", ["Pakistan Housing Authority"]],
  ["rawalpindi", "104617 104618", ["Pakistan Housing Authority"]],
  ["islamabad", "116601 116602 116603 116604", ["Gulberg Greens"]],
  ["islamabad", "116607", ["Overseas Pakistanis Foundation"]],
  ["rawalpindi", "107603", ["Army Welfare Trust"]],
  ["rawalpindi", "099701 099702 099703 099704 099705 099707 099708 099709 099710", ["Defence Housing Authority"]],
  ["rawalpindi", "126001 126002 126003 126011", ["Defence Housing Authority"]],
  // Localities the union council lists under the feeder's own place name (Wikipedia, "Islamabad
  // Capital Territory"), and other everyday names for it.
  ["islamabad", "089212", ["Noorpur Shahan", "Nurpur Shahan"]],
  ["islamabad", "122510", ["Saidpur Village", "Gokina", "Talhar"]],
  ["islamabad", "089201 089219", ["Kot Hathial", "Nainsukh"]],
  ["islamabad", "089217", ["Atthal", "Pind Begwal", "Simli"]],
  ["islamabad", "014715", ["Tumair", "Pihont"]],
  ["islamabad", "014719", ["Pind Malikan"]],
  ["islamabad", "014717", ["Farash Town"]],
  ["islamabad", "105523", ["Khadrapar"]],
  ["islamabad", "090002", ["Loi Bher", "Lohi Bher", "Bagh-e-Sawan"]],
  ["islamabad", "110905", ["Tarlai Khurd", "Shareefabad", "Gohra Sardar"]],
  ["islamabad", "105501 105510", ["Khanna Dak", "Khanna Pul"]],
  ["islamabad", "061134", ["Sohan Dehati"]],
  ["islamabad", "105503", ["Taramri Chowk", "Tarlai", "Tarlai Kalan"]],
  ["islamabad", "105502", ["Burma Town"]],
  ["islamabad", "105513", ["Ghauri Town", "Ghouri Town"]],
  ["islamabad", "105507", ["Chatta Bakhtawar", "Chattha Bakhtawar"]],
  ["islamabad", "105511", ["Rihara", "Kuri"]],
  ["islamabad", "104011", ["Shah Allah Ditta"]],
  ["rawalpindi", "104603", ["Badhana Kalan", "Noon Village"]],
  ["islamabad", "017413", ["G-6 Markaz", "Civic Center", "Melody Market"]],
  // Institutions.
  ["islamabad", "022335", ["Allama Iqbal Open University"]],
  ["islamabad", "122502", ["QAU", "Quaid-i-Azam University"]],
  ["islamabad", "072710", ["IIUI", "International Islamic University"]],
  ["islamabad", "075015 105508", ["COMSATS University"]],
  ["islamabad", "116606", ["Riphah International University"]],
  ["islamabad", "089210", ["National Institute of Health"]],
  ["islamabad", "075011", ["Oil and Gas Development Company", "OGDCL"]],
  ["islamabad", "072729", ["Employees Old-Age Benefits Institution"]],
  ["islamabad", "022302 017432", ["Capital Development Authority"]],
  ["islamabad", "022305", ["Agricultural Development Bank"]],
  ["islamabad", "022319 089204", ["Telephone and Telegraph"]],
  ["islamabad", "022331", ["Pakistan Telecommunication"]],
  ["islamabad", "075514 075516", ["Centaurus Mall"]],
  ["islamabad", "122504", ["Abdul Qadeer Khan", "Bani Gala"]],
  ["islamabad", "122507", ["Bani Gala"]],
  ["islamabad", "013708", ["Pearl Continental Hotel"]],
  ["rawalpindi", "002506", ["Military Engineer Services"]],
  ["rawalpindi", "002509 002541", ["Pakistan Air Force"]],
  ["rawalpindi", "107618", ["National Logistics"]],
  ["rawalpindi", "008622", ["NRC"]],
  ["rawalpindi", "106708", ["National University of Sciences and Technology"]],
]; // prettier-ignore

export const SEARCH_ALIASES: Readonly<Record<string, readonly string[]>> = Object.fromEntries(
  IESCO.flatMap(([circle, codes, words]) => codes.split(" ").map((c) => [`iesco:${circle}:${c}`, words])),
);

/** Search words for one feeder: the list above plus the words visitors sent that the daily
 *  publish kept (export 1.16.0 `Feeder.search_aliases`, DECISIONS.md 2026-12-21). Search only. */
export const searchAliases = (feederId: string, sent: readonly string[] = []): string =>
  [...(SEARCH_ALIASES[feederId] ?? []), ...(feederId.startsWith("ke:") ? ["Karachi"] : []), ...sent].join(" ");
