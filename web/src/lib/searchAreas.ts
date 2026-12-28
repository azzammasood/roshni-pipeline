// Karachi neighbourhoods that no listed feeder is named after -> the K-Electric area (IBC) or grid
// of the same town (DECISIONS.md 2026-12-28; union councils per town from Wikipedia's "List of
// Union Councils of Karachi"). K-Electric publishes no area boundaries, so this is a hint: the
// finder uses it only when nothing carries the name, and says that it is showing the wider area.
import { searchText } from "./search";

type Area = { label: string; term: string; places: string };

const AREAS: Area[] = [
  { label: "Lyari", term: "ibc lyari", places: "agra taj, agra taj colony, daryaabad, khadda memon society, khada market, khadda market, shah baig line, singo line, ragiwara, kalakot" },
  { label: "Malir", term: "ibc malir", places: "model colony, jafar e tayyar, jaffar e tayyar, gharibabad, khokhrapar, khokrapar" },
  { label: "Landhi", term: "ibc landhi", places: "dawood chowrangi, moinabad, sharafi goth, bhutto nagar, awami colony, sherabad" },
  { label: "Korangi", term: "ibc korangi", places: "bilal colony, zaman town, hasrat mohani colony, bhatti colony, hundred quarters" },
  { label: "Liaquatabad", term: "ibc liaqatabad", places: "qasimabad, bandhani colony, lalukhet" },
  { label: "North Nazimabad", term: "ibc north nazimabad", places: "paposh, paposh nagar, hyderi, hyderi market, sakhi hassan, nusrat bhutto colony" },
  { label: "New Karachi", term: "ibc new karachi", places: "sir syed colony, fatima jinnah colony, hakim ahsan, khamiso goth, mustafa colony, shah nawaz bhutto colony" },
  { label: "Orangi", term: "ibc orangi", places: "hanifabad, mohammad nagar, muhammad nagar, chishti nagar, chisti nagar, gabol colony, data nagar, mujahidabad, baloch goth, islam chowk" },
  { label: "Shah Faisal", term: "ibc shah faisal", places: "drigh colony, drigh road, moria khan goth, rafa e aam society, rafah e aam society" },
  { label: "Baldia", term: "ibc baldia", places: "ittehad town, islam nagar, nai abadi, muhajir camp, rasheedabad, gulshan e ghazi, muslim mujahid colony" },
  { label: "Bin Qasim", term: "ibc bin qasim", places: "rehri, rehri goth, gulshan e hadeed, gulshan e hadid, gaghar, gaghar phatak" },
  { label: "Gadap", term: "ibc gadap", places: "darsano chana, murad memon goth, gujro, songal" },
  { label: "Gulshan", term: "ibc gulshan", places: "essa nagri, dalmia, jamali colony" },
  { label: "Gulistan-e-Johar", term: "ibc johar", places: "safoora, safoora goth, safooran goth, safoora chowrangi" },
  { label: "Clifton", term: "ibc clifton", places: "kehkashan" },
  { label: "Mehmoodabad", term: "mehmoodabad", places: "akhtar colony, manzoor colony, chanesar goth" },
  { label: "Jacob Lines", term: "jacobline", places: "lines area, jut line, jutt line" },
]; // prettier-ignore

const BY_PLACE = new Map(
  AREAS.flatMap((a) => a.places.split(",").map((p) => [searchText(p), a] as const)),
);

/** The wider area to show for a neighbourhood no feeder is named after, or null. */
export function nearArea(query: string): { label: string; term: string } | null {
  const place = searchText(query).replace(/ karachi$/, "");
  const a = BY_PLACE.get(place);
  return a ? { label: a.label, term: a.term } : null;
}
