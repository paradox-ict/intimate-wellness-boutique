/**
 * Pakistan locations — every city and major town a customer might order
 * from, mapped to its province. The checkout city picker is built on
 * this list so a buyer taps their city instead of typing (and risking a
 * spelling the courier can't read), and the province fills itself in
 * from the city. Any place not listed is still orderable: the picker
 * has a "my city is not in the list" option that opens a free-text box.
 *
 * Province names must match the checkout province list exactly.
 */

export type ProvinceName =
  | 'Punjab'
  | 'Sindh'
  | 'Khyber Pakhtunkhwa'
  | 'Balochistan'
  | 'Islamabad Capital Territory'
  | 'Gilgit-Baltistan'
  | 'Azad Jammu & Kashmir';

export type PakistanCity = { city: string; province: ProvinceName };

// [city, province] pairs — kept compact; mapped to objects below.
const CITY_ROWS: Array<[string, ProvinceName]> = [
  // Punjab
  ['Lahore', 'Punjab'],
  ['Faisalabad', 'Punjab'],
  ['Rawalpindi', 'Punjab'],
  ['Gujranwala', 'Punjab'],
  ['Multan', 'Punjab'],
  ['Sialkot', 'Punjab'],
  ['Bahawalpur', 'Punjab'],
  ['Sargodha', 'Punjab'],
  ['Jhelum', 'Punjab'],
  ['Gujrat', 'Punjab'],
  ['Sahiwal', 'Punjab'],
  ['Sheikhupura', 'Punjab'],
  ['Kasur', 'Punjab'],
  ['Okara', 'Punjab'],
  ['Rahim Yar Khan', 'Punjab'],
  ['Dera Ghazi Khan', 'Punjab'],
  ['Chakwal', 'Punjab'],
  ['Attock', 'Punjab'],
  ['Taxila', 'Punjab'],
  ['Wah Cantt', 'Punjab'],
  ['Murree', 'Punjab'],
  ['Khanewal', 'Punjab'],
  ['Vehari', 'Punjab'],
  ['Lodhran', 'Punjab'],
  ['Muzaffargarh', 'Punjab'],
  ['Layyah', 'Punjab'],
  ['Bhakkar', 'Punjab'],
  ['Mianwali', 'Punjab'],
  ['Khushab', 'Punjab'],
  ['Jhang', 'Punjab'],
  ['Chiniot', 'Punjab'],
  ['Toba Tek Singh', 'Punjab'],
  ['Hafizabad', 'Punjab'],
  ['Mandi Bahauddin', 'Punjab'],
  ['Narowal', 'Punjab'],
  ['Pakpattan', 'Punjab'],
  ['Bahawalnagar', 'Punjab'],
  ['Chishtian', 'Punjab'],
  ['Arifwala', 'Punjab'],
  ['Burewala', 'Punjab'],
  ['Kamalia', 'Punjab'],
  ['Gojra', 'Punjab'],
  ['Daska', 'Punjab'],
  ['Wazirabad', 'Punjab'],
  ['Kamoke', 'Punjab'],
  ['Muridke', 'Punjab'],
  ['Pattoki', 'Punjab'],
  ['Chunian', 'Punjab'],
  ['Depalpur', 'Punjab'],
  ['Khanpur', 'Punjab'],
  ['Ahmedpur East', 'Punjab'],
  ['Sadiqabad', 'Punjab'],
  ['Liaquatpur', 'Punjab'],
  ['Kot Addu', 'Punjab'],
  ['Taunsa', 'Punjab'],
  ['Rajanpur', 'Punjab'],
  ['Jampur', 'Punjab'],
  ['Shorkot', 'Punjab'],
  ['Kabirwala', 'Punjab'],
  ['Mailsi', 'Punjab'],
  ['Hasilpur', 'Punjab'],
  ['Haroonabad', 'Punjab'],
  ['Fort Abbas', 'Punjab'],
  ['Renala Khurd', 'Punjab'],
  ['Talagang', 'Punjab'],
  ['Gujar Khan', 'Punjab'],
  ['Kahuta', 'Punjab'],
  ['Fateh Jang', 'Punjab'],
  ['Hazro', 'Punjab'],
  ['Hassan Abdal', 'Punjab'],
  ['Dina', 'Punjab'],
  ['Sohawa', 'Punjab'],
  ['Khewra', 'Punjab'],
  ['Pind Dadan Khan', 'Punjab'],
  // Sindh
  ['Karachi', 'Sindh'],
  ['Hyderabad', 'Sindh'],
  ['Sukkur', 'Sindh'],
  ['Larkana', 'Sindh'],
  ['Mirpur Khas', 'Sindh'],
  ['Nawabshah', 'Sindh'],
  ['Jacobabad', 'Sindh'],
  ['Shikarpur', 'Sindh'],
  ['Khairpur', 'Sindh'],
  ['Dadu', 'Sindh'],
  ['Thatta', 'Sindh'],
  ['Badin', 'Sindh'],
  ['Tando Allahyar', 'Sindh'],
  ['Tando Muhammad Khan', 'Sindh'],
  ['Umerkot', 'Sindh'],
  ['Mithi', 'Sindh'],
  ['Sanghar', 'Sindh'],
  ['Naushahro Feroze', 'Sindh'],
  ['Ghotki', 'Sindh'],
  ['Kandhkot', 'Sindh'],
  ['Kashmore', 'Sindh'],
  ['Matiari', 'Sindh'],
  ['Jamshoro', 'Sindh'],
  ['Kotri', 'Sindh'],
  ['Sehwan Sharif', 'Sindh'],
  ['Moro', 'Sindh'],
  ['Qasimabad', 'Sindh'],
  ['Hala', 'Sindh'],
  ['Tando Adam', 'Sindh'],
  ['Shahdadpur', 'Sindh'],
  ['Digri', 'Sindh'],
  ['Kunri', 'Sindh'],
  ['Matli', 'Sindh'],
  ['Pano Aqil', 'Sindh'],
  ['Rohri', 'Sindh'],
  ['Gambat', 'Sindh'],
  ['Ranipur', 'Sindh'],
  ['Mehrabpur', 'Sindh'],
  ['Dokri', 'Sindh'],
  ['Ratodero', 'Sindh'],
  ['Naudero', 'Sindh'],
  ['Thul', 'Sindh'],
  ['Daur', 'Sindh'],
  ['Sakrand', 'Sindh'],
  ['Khipro', 'Sindh'],
  // Khyber Pakhtunkhwa
  ['Peshawar', 'Khyber Pakhtunkhwa'],
  ['Mardan', 'Khyber Pakhtunkhwa'],
  ['Mingora', 'Khyber Pakhtunkhwa'],
  ['Abbottabad', 'Khyber Pakhtunkhwa'],
  ['Mansehra', 'Khyber Pakhtunkhwa'],
  ['Kohat', 'Khyber Pakhtunkhwa'],
  ['Bannu', 'Khyber Pakhtunkhwa'],
  ['Dera Ismail Khan', 'Khyber Pakhtunkhwa'],
  ['Swabi', 'Khyber Pakhtunkhwa'],
  ['Charsadda', 'Khyber Pakhtunkhwa'],
  ['Nowshera', 'Khyber Pakhtunkhwa'],
  ['Haripur', 'Khyber Pakhtunkhwa'],
  ['Hangu', 'Khyber Pakhtunkhwa'],
  ['Karak', 'Khyber Pakhtunkhwa'],
  ['Lakki Marwat', 'Khyber Pakhtunkhwa'],
  ['Tank', 'Khyber Pakhtunkhwa'],
  ['Chitral', 'Khyber Pakhtunkhwa'],
  ['Timergara', 'Khyber Pakhtunkhwa'],
  ['Daggar', 'Khyber Pakhtunkhwa'],
  ['Topi', 'Khyber Pakhtunkhwa'],
  ['Pabbi', 'Khyber Pakhtunkhwa'],
  ['Akora Khattak', 'Khyber Pakhtunkhwa'],
  ['Jehangira', 'Khyber Pakhtunkhwa'],
  ['Risalpur', 'Khyber Pakhtunkhwa'],
  ['Havelian', 'Khyber Pakhtunkhwa'],
  ['Balakot', 'Khyber Pakhtunkhwa'],
  ['Oghi', 'Khyber Pakhtunkhwa'],
  ['Baffa', 'Khyber Pakhtunkhwa'],
  ['Shinkiari', 'Khyber Pakhtunkhwa'],
  ['Ghazi', 'Khyber Pakhtunkhwa'],
  ['Battagram', 'Khyber Pakhtunkhwa'],
  ['Batkhela', 'Khyber Pakhtunkhwa'],
  ['Dargai', 'Khyber Pakhtunkhwa'],
  ['Chakdara', 'Khyber Pakhtunkhwa'],
  ['Landi Kotal', 'Khyber Pakhtunkhwa'],
  ['Jamrud', 'Khyber Pakhtunkhwa'],
  ['Parachinar', 'Khyber Pakhtunkhwa'],
  // Balochistan
  ['Quetta', 'Balochistan'],
  ['Gwadar', 'Balochistan'],
  ['Turbat', 'Balochistan'],
  ['Khuzdar', 'Balochistan'],
  ['Chaman', 'Balochistan'],
  ['Sibi', 'Balochistan'],
  ['Zhob', 'Balochistan'],
  ['Loralai', 'Balochistan'],
  ['Dera Murad Jamali', 'Balochistan'],
  ['Nasirabad', 'Balochistan'],
  ['Jaffarabad', 'Balochistan'],
  ['Kalat', 'Balochistan'],
  ['Mastung', 'Balochistan'],
  ['Pishin', 'Balochistan'],
  ['Killa Abdullah', 'Balochistan'],
  ['Killa Saifullah', 'Balochistan'],
  ['Harnai', 'Balochistan'],
  ['Ziarat', 'Balochistan'],
  ['Panjgur', 'Balochistan'],
  ['Kharan', 'Balochistan'],
  ['Washuk', 'Balochistan'],
  ['Awaran', 'Balochistan'],
  ['Uthal', 'Balochistan'],
  ['Hub', 'Balochistan'],
  ['Ormara', 'Balochistan'],
  ['Pasni', 'Balochistan'],
  ['Jiwani', 'Balochistan'],
  ['Dera Bugti', 'Balochistan'],
  ['Kohlu', 'Balochistan'],
  ['Barkhan', 'Balochistan'],
  ['Musakhel', 'Balochistan'],
  ['Duki', 'Balochistan'],
  // Islamabad
  ['Islamabad', 'Islamabad Capital Territory'],
  // Gilgit-Baltistan
  ['Gilgit', 'Gilgit-Baltistan'],
  ['Skardu', 'Gilgit-Baltistan'],
  ['Hunza', 'Gilgit-Baltistan'],
  ['Chilas', 'Gilgit-Baltistan'],
  ['Gahkuch', 'Gilgit-Baltistan'],
  ['Astore', 'Gilgit-Baltistan'],
  ['Khaplu', 'Gilgit-Baltistan'],
  ['Shigar', 'Gilgit-Baltistan'],
  ['Nagar', 'Gilgit-Baltistan'],
  // Azad Jammu & Kashmir
  ['Muzaffarabad', 'Azad Jammu & Kashmir'],
  ['Mirpur', 'Azad Jammu & Kashmir'],
  ['Kotli', 'Azad Jammu & Kashmir'],
  ['Rawalakot', 'Azad Jammu & Kashmir'],
  ['Bagh', 'Azad Jammu & Kashmir'],
  ['Bhimber', 'Azad Jammu & Kashmir'],
  ['Hattian Bala', 'Azad Jammu & Kashmir'],
  ['Pallandri', 'Azad Jammu & Kashmir'],
  ['Forward Kahuta', 'Azad Jammu & Kashmir'],
  ['Neelum', 'Azad Jammu & Kashmir'],
];

export const PAKISTAN_CITIES: PakistanCity[] = CITY_ROWS.map(([city, province]) => ({ city, province }));

const CITY_MAP = new Map(PAKISTAN_CITIES.map((c) => [c.city.toLowerCase(), c]));

/** Find a city in the list (case-insensitive), or undefined when it isn't listed. */
export function findPakistanCity(name: string): PakistanCity | undefined {
  return CITY_MAP.get(name.trim().toLowerCase());
}

/** True when the city is one of the predefined ones. */
export function isKnownPakistanCity(name: string): boolean {
  return !!findPakistanCity(name);
}

/** The 7 provinces/territories, in picker order. */
export const PROVINCES: ProvinceName[] = [
  'Punjab',
  'Sindh',
  'Khyber Pakhtunkhwa',
  'Balochistan',
  'Islamabad Capital Territory',
  'Gilgit-Baltistan',
  'Azad Jammu & Kashmir',
];

/**
 * Search cities for the checkout picker. Starts-with matches come first
 * (what the customer most likely means), then contains matches; both keep
 * the list's own order (big cities first). Empty query returns the whole
 * list so the picker opens with suggestions already visible.
 */
export function searchPakistanCities(query: string, limit = 60): PakistanCity[] {
  const q = query.trim().toLowerCase();
  if (!q) return PAKISTAN_CITIES.slice(0, limit);
  const starts: PakistanCity[] = [];
  const contains: PakistanCity[] = [];
  for (const c of PAKISTAN_CITIES) {
    const name = c.city.toLowerCase();
    if (name.startsWith(q)) starts.push(c);
    else if (name.includes(q)) contains.push(c);
  }
  return [...starts, ...contains].slice(0, limit);
}
