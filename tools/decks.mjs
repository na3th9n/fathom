// Deck definitions. An item is either
//   "Name"                      – label equals the Natural Earth name
//   ["Label", "Name1|Name2"]    – label shown to the player, one or more data names (all accepted)
//   ["Label", "Name", {near:[lon,lat]}] – pick the same-named water body nearest to this point
// tools/build-data.mjs resolves every item and fails on names it can't find.

export const GROUPS = [
  { id: "world", title: "The Wide World", blurb: "Whole-world voyages" },
  { id: "continents", title: "Continents", blurb: "Seas, lakes and rivers of each land" },
  { id: "countries", title: "Countries", blurb: "Know your home waters" },
  { id: "themed", title: "Special Charts", blurb: "Hand-picked adventures" },
];

const W = [-180, -58, 180, 78];

export const DECKS = [
  /* ───────── WORLD ───────── */
  {
    id: "five-oceans", group: "world", title: "The Five Oceans", blurb: "Pacific, Atlantic, Indian, Arctic and Southern.", bounds: W, icon: "anchor",
    items: ["Pacific Ocean", "Atlantic Ocean", "Indian Ocean", "Arctic Ocean", "Southern Ocean"],
  },
  {
    id: "world-seas", group: "world", title: "Seas of the World", blurb: "The great named seas, from the Sargasso to the Sulu.", bounds: W, icon: "wave",
    items: ["Mediterranean Sea", "Caribbean Sea", "South China Sea", "Arabian Sea", "Red Sea", "Black Sea", "Caspian Sea", "Baltic Sea", "North Sea", "Bering Sea", "Sea of Okhotsk", "Sea of Japan", "East China Sea", "Yellow Sea", "Philippine Sea", "Coral Sea", "Tasman Sea", "Timor Sea", "Arafura Sea", "Java Sea", "Andaman Sea", "Norwegian Sea", "Greenland Sea", "Barents Sea", "Beaufort Sea", "Labrador Sea", "Weddell Sea", "Ross Sea", "Sargasso Sea", "Celebes Sea", "Sulu Sea", "Banda Sea", "Kara Sea", "Laptev Sea", "Aegean Sea", "Adriatic Sea"],
  },
  {
    id: "world-gulfs", group: "world", title: "Gulfs & Bays", blurb: "Great indents in the world's coastlines.", bounds: W, icon: "bay",
    items: ["Gulf of Mexico", "Hudson Bay", "Persian Gulf", "Bay of Bengal", "Gulf of Guinea", "Bay of Biscay", "Gulf of Alaska", "Gulf of Aden", "Gulf of Oman", "Gulf of Thailand", "Great Australian Bight", "Gulf of Carpentaria", "Baffin Bay", "Gulf of Tonkin", "Gulf of Finland", "Gulf of Bothnia", "James Bay", "Bay of Fundy", "Río de la Plata", "Gulf of Saint Lawrence", ["Gulf of California", "Golfo de California"], "Gulf of Honduras", "Bight of Benin", "Bight of Biafra", "Gulf of Sidra", "Gulf of Suez", "Gulf of Aqaba", "Chesapeake Bay", "Gulf of Maine", "Bristol Bay"],
  },
  {
    id: "world-straits", group: "world", title: "Straits & Channels", blurb: "The world's pinch points. Zoom in and look sharp.", bounds: W, icon: "strait",
    items: ["Strait of Gibraltar", "Bosporus", "Dardanelles", "Strait of Malacca", "Bab el Mandeb", "English Channel", "Mozambique Channel", "Drake Passage", ["Strait of Magellan", "Estrecho de Magellanes"], "Bass Strait", "Torres Strait", "Taiwan Strait", "Korea Strait", "Luzon Strait", "Cook Strait", "Denmark Strait", "Davis Strait", "Hudson Strait", "Palk Strait", "Straits of Florida", "Yucatan Channel", "Skagerrak", "Kattegat", "Øresund", "Makassar Strait", "Strait of Singapore", "Tsugaru Strait", "Bristol Channel", "Bransfield Strait", "Hecate Strait"],
  },
  {
    id: "world-lakes", group: "world", title: "Great Lakes of the World", blurb: "The biggest and deepest inland waters.", bounds: W, icon: "lake",
    items: ["Lake Superior", "Lake Victoria", "Lake Huron", "Lake Michigan", "Lake Tanganyika", "Great Bear Lake", "Lake Baikal", "Lake Malawi", "Great Slave Lake", "Lake Erie", "Lake Winnipeg", "Lake Ontario", "Lake Ladoga", "Lake Balkhash", "Lake Onega", "Lake Titicaca".replace("Lake", "Lago"), "Lake Athabasca", "Lake Turkana", "Lake Chad", "Dead Sea", "Great Salt Lake", "Lake Albert", "Lake Tana", "Issyk-Kul", "Qinghai Hu", "Lake Nicaragua".replace("Lake ", "Lago de ")],
  },
  {
    id: "world-rivers", group: "world", title: "Great Rivers of the World", blurb: "From the Nile to the Mississippi.", bounds: W, icon: "river",
    items: ["Nile", ["Amazon", "Amazonas"], ["Yangtze", "Chang Jiang"], "Mississippi", "Yenisey", "Huang", "Ob", "Congo", "Amur", "Lena", "Mekong", "Mackenzie", "Niger", "Murray", "Volga", "Danube", "Zambezi", "Ganges", "Indus", "Orinoco", "Euphrates", "Missouri", "Yukon", "Brahmaputra", "St. Lawrence", "Rio Grande", "Colorado", "Columbia", "Orange", "Rhine"],
  },

  /* ───────── CONTINENTS ───────── */
  {
    id: "na-seas", group: "continents", sub: "North America", title: "North America · Seas & Straits", blurb: "Gulfs, bays and sounds from Alaska to the Caribbean.", bounds: [-170, 5, -50, 76], icon: "wave",
    items: ["Gulf of Mexico", "Caribbean Sea", "Hudson Bay", "James Bay", "Baffin Bay", "Labrador Sea", "Beaufort Sea", "Bering Sea", "Chukchi Sea", "Gulf of Alaska", ["Gulf of California", "Golfo de California"], "Gulf of Saint Lawrence", "Bay of Fundy", "Chesapeake Bay", "San Francisco Bay", "Gulf of Maine", "Gulf of Honduras", "Davis Strait", "Hudson Strait", "Straits of Florida", "Yucatan Channel", "Hecate Strait", "Strait of Belle Isle", "Sargasso Sea", "Salish Sea", "Foxe Basin", "Bristol Bay", "Cook Inlet"],
  },
  {
    id: "na-lakes", group: "continents", sub: "North America", title: "North America · Lakes", blurb: "Five Great Lakes and a whole lot more.", bounds: [-150, 14, -60, 72], icon: "lake",
    items: ["Lake Superior", "Lake Michigan", "Lake Huron", "Lake Erie", "Lake Ontario", "Great Bear Lake", "Great Slave Lake", "Lake Winnipeg", "Lake Athabasca", "Lake Manitoba", "Lake Winnipegosis", "Lake Nipigon", "Lake of the Woods", "Great Salt Lake", "Lake Tahoe", "Lake Champlain", "Lake Okeechobee", ["Lake Nicaragua", "Lago de Nicaragua"], ["Lake Chapala", "Lago de Chapala"], "Reindeer Lake", "Lake Mistassini", "Lake Saint Clair", "Wollaston Lake", "Iliamna Lake", "Salton Sea", "Flathead Lake", "Lake Pontchartrain"],
  },
  {
    id: "na-rivers", group: "continents", sub: "North America", title: "North America · Rivers", blurb: "The Mississippi, the Mackenzie, the Rio Grande and friends.", bounds: [-170, 14, -55, 72], icon: "river",
    items: ["Mississippi", "Missouri", "Ohio", ["Colorado", "Colorado", { near: [-112, 36] }], "Columbia", "Rio Grande", "Mackenzie", "Yukon", "St. Lawrence", "Hudson", "Arkansas", "Snake", "Nelson", "Fraser", "Saskatchewan", "Churchill", "Peace", "Athabasca", "Slave", "Sacramento", "Tennessee", "Potomac", "Brazos", "Ottawa", "Skeena", "Liard", "Stikine", "Susitna", "Kuskokwim", "Copper", "Savannah", "Willamette", "Klamath", "Gila", "Platte"],
  },
  {
    id: "sa-seas", group: "continents", sub: "South America", title: "South America · Seas & Straits", blurb: "Gulfs and channels from Panama to Cape Horn.", bounds: [-95, -58, -30, 16], icon: "wave",
    items: ["Caribbean Sea", "Río de la Plata", ["Strait of Magellan", "Estrecho de Magellanes"], "Drake Passage", "Golfo San Jorge", "Golfo San Matías", "Golfo de Guayaquil", "Golfo de Penas", "Golfo Corcovado", "Lago de Maracaibo", "Baía de Marajó", "Golfo de Urabá", "Bahía Blanca", "Pacific Ocean", "Atlantic Ocean"],
  },
  {
    id: "sa-lakes", group: "continents", sub: "South America", title: "South America · Lakes", blurb: "Titicaca and the Patagonian lakes.", bounds: [-80, -56, -35, 12], icon: "lake",
    items: [["Lake Titicaca", "Lago Titicaca"], "Lagoa Mirim", ["Lake Buenos Aires", "Lago Buenos Aires"], ["Lake Llanquihue", "Lago Llanquihue"], ["Lake Argentino", "Lago Argentino"], ["Lake Viedma", "Lago Viedma"], ["Lake Maracaibo", "Lago de Maracaibo"], ["Mar Chiquita", "Laguna Mar Chiquita"], "Lagoa dos Patos", ["Lake Ranco", "Lago Ranco"]],
  },
  {
    id: "sa-rivers", group: "continents", sub: "South America", title: "South America · Rivers", blurb: "The Amazon, the Orinoco and the mighty Paraná.", bounds: [-85, -56, -33, 14], icon: "river",
    items: [["Amazon", "Amazonas"], "Orinoco", "Paraná", "Uruguay", ["São Francisco", "São Francisco"], "Madeira", ["Negro", "Negro", { near: [-63, -2] }], "Magdalena", "Tocantins", "Xingu", "Tapajós", "Purús", "Araguaia", "Ucayali", "Marañón", "Japurá", "Caquetá", "Pilcomayo", "Madre de Dios", "Mamoré", "Guaporé", "Branco", "Meta", "Bío-Bío", "Chubut", "Neuquén", ["Colorado", "Colorado", { near: [-64, -38] }], "Paranaíba", "Juruena", "Jequitinhonha"],
  },
  {
    id: "eu-seas", group: "continents", sub: "Europe", title: "Europe · Seas & Straits", blurb: "From the Black Sea to the Norwegian Sea.", bounds: [-14, 30, 48, 74], icon: "wave",
    items: ["Mediterranean Sea", "Black Sea", "Baltic Sea", "North Sea", "Adriatic Sea", "Aegean Sea", "Ionian Sea", "Tyrrhenian Sea", "Ligurian Sea", "Balearic Sea", "Alboran Sea", "Norwegian Sea", "Barents Sea", "White Sea", "Irish Sea", "Bay of Biscay", "English Channel", "Skagerrak", "Kattegat", "Gulf of Bothnia", "Gulf of Finland", "Gulf of Riga", "Strait of Gibraltar", "Bosporus", "Dardanelles", "Sea of Marmara", "Sea of Azov", "Caspian Sea", "Bristol Channel", "Øresund", "Sea of Crete", ["Hebrides Sea", "Inner Seas"]],
  },
  {
    id: "eu-lakes", group: "continents", sub: "Europe", title: "Europe · Lakes", blurb: "Alpine jewels and Nordic thousands.", bounds: [-10, 44, 40, 70], icon: "lake",
    items: ["Lake Ladoga", "Lake Onega", "Vänern", "Vättern", "Lake Saimaa", "Lake Peipus", "Lake Geneva", "Bodensee", "Lake Balaton", "Mälaren", "Päijänne", "IJsselmeer", "Lough Neagh", "Lake Skadar", "Inarijärvi", "Oulujärvi"],
  },
  {
    id: "eu-rivers", group: "continents", sub: "Europe", title: "Europe · Rivers", blurb: "The Volga, the Danube and the Rhine.", bounds: [-12, 36, 60, 70], icon: "river",
    items: ["Volga", "Danube", "Rhine", "Elbe", "Oder", "Vistula", "Dnipro", "Don", "Dniester", "Seine", "Loire", "Rhône", "Garonne", "Ebro", "Tajo", "Duero", "Po", "Thames", "Neva", "Daugava", "Pechora", "Severnaya Dvina", "Kama", "Ural", "Glomma", "Dalälven", "Kemijoki", "Tisa", "Vuoksi"],
  },
  {
    id: "af-seas", group: "continents", sub: "Africa", title: "Africa · Seas & Straits", blurb: "Gulfs and channels around the continent.", bounds: [-25, -38, 62, 40], icon: "wave",
    items: ["Mediterranean Sea", "Red Sea", "Gulf of Guinea", "Mozambique Channel", "Gulf of Aden", "Bab el Mandeb", "Gulf of Suez", "Gulf of Sidra", "Gulf of Gabès", "Bight of Benin", "Bight of Biafra", "Strait of Gibraltar", "Indian Ocean", "Atlantic Ocean", "Atlantic Ocean", "Alboran Sea", "Suez Canal"],
  },
  {
    id: "af-lakes", group: "continents", sub: "Africa", title: "Africa · Lakes", blurb: "Rift Valley giants and desert basins.", bounds: [-18, -35, 52, 20], icon: "lake",
    items: ["Lake Victoria", "Lake Tanganyika", "Lake Malawi", "Lake Chad", "Lake Turkana", "Lake Albert", "Lake Edward", "Lake Kivu", "Lake Tana", "Lake Kariba", "Lake Volta", "Lake Nasser", "Lake Kyoga", ["Lake Mweru", "Lac Moeru"], "Lake Rukwa", "Lake Bangweulu", "Lac Tumba", "Lake Assal"],
  },
  {
    id: "af-rivers", group: "continents", sub: "Africa", title: "Africa · Rivers", blurb: "The Nile, the Congo and the Zambezi.", bounds: [-20, -36, 52, 34], icon: "river",
    items: ["Nile", "Congo", "Niger", "Zambezi", "Orange", "Limpopo", "Sénégal", "Okavango", ["Blue Nile", "El Bahr el Azraq|Abay"], ["White Nile", "El Bahr el Abyad"], "Atbara", "Benue", "Chari", "Kasai", "Ubangi", "Lualaba", "Vaal", "Victoria Nile", "Shire", "Kafue", "Jubba", "Omo", "Sanaga", "Kagera", "Uele", "Volta", "Sassandra", "Mangoky", "Ruvuma", "Cubango"],
  },
  {
    id: "as-seas", group: "continents", sub: "Asia", title: "Asia · Seas & Straits", blurb: "From the Persian Gulf to the Bering Sea.", bounds: [30, -12, 180, 78], icon: "wave",
    items: ["Persian Gulf", "Arabian Sea", "Bay of Bengal", "South China Sea", "East China Sea", "Yellow Sea", "Sea of Japan", "Sea of Okhotsk", "Andaman Sea", "Gulf of Thailand", "Java Sea", "Celebes Sea", "Sulu Sea", "Philippine Sea", "Caspian Sea", "Red Sea", "Laptev Sea", "Kara Sea", "East Siberian Sea", "Chukchi Sea", "Gulf of Oman", "Gulf of Aden", "Strait of Malacca", "Taiwan Strait", "Korea Strait", "Bo Hai", "Gulf of Tonkin", "Laccadive Sea", "Banda Sea", "Makassar Strait", "Gulf of Aqaba", "Black Sea"],
  },
  {
    id: "as-lakes", group: "continents", sub: "Asia", title: "Asia · Lakes", blurb: "Baikal, the Aral remnant and Tibetan highs.", bounds: [30, 0, 150, 66], icon: "lake",
    items: ["Lake Baikal", "Lake Balkhash", "Issyk-Kul", "Dead Sea", "South Aral Sea", "Lake Van", "Tonlé Sap", "Qinghai Hu", "Poyang Hu", "Hulun Nuur", "Lake Zaysan", "Khövsgöl Nuur", "Uvs Nuur", "Lake Khanka", "Lake Sevan", "Lake Urmia", "Danau Toba", "Biwa Ko", "Tai Hu", "Sea of Galilee", "Lake Taymyr"],
  },
  {
    id: "as-rivers", group: "continents", sub: "Asia", title: "Asia · Rivers", blurb: "Yangtze, Ganges, Lena and the great Siberian flows.", bounds: [30, -10, 150, 76], icon: "river",
    items: [["Yangtze", "Chang Jiang"], ["Yellow River", "Huang"], ["Mekong", "Lancang"], "Ganges", "Indus", "Brahmaputra", "Ob", "Yenisey", "Lena", "Amur", "Irtysh", "Euphrates", "Tigris", "Syr Darya", "Amu Darya", "Kolyma", "Salween", "Ayeyarwady", "Godävari", "Krishna", "Narmada", "Yamuna", ["Pearl River", "Xi"], "Songhua", "Tarim", "Angara", "Selenga", "Jordan", "Helmand", "Indigirka", "Amur", "Aldan", "Pechora"],
  },
  {
    id: "oc-seas", group: "continents", sub: "Oceania", title: "Oceania · Seas & Straits", blurb: "Coral, Tasman and the Great Barrier Reef.", bounds: [105, -50, 180, 5], icon: "wave",
    items: ["Tasman Sea", "Coral Sea", "Timor Sea", "Arafura Sea", "Great Australian Bight", "Gulf of Carpentaria", "Bass Strait", "Torres Strait", "Cook Strait", "Bismarck Sea", "Solomon Sea", "Banda Sea", "Gulf of Papua", "Great Barrier Reef", "Shark Bay", "Joseph Bonaparte Gulf", "Bay of Plenty", "Indian Ocean", "Pacific Ocean", "Gulf St. Vincent"],
  },
  {
    id: "oc-lakes", group: "continents", sub: "Oceania", title: "Oceania · Lakes", blurb: "Australian salt pans and Kiwi alpine lakes.", bounds: [110, -48, 180, -10], icon: "lake",
    items: ["Lake Eyre North", "Lake Torrens", "Lake Gairdner", "Lake Frome", "Lake Mackay", "Lake Disappointment", "Lake Argyle", "Lake Barlee", "Lake Taupo", "Lake Tekapo", "Lake Pukaki", "Lake Ohau"],
  },
  {
    id: "oc-rivers", group: "continents", sub: "Oceania", title: "Oceania · Rivers", blurb: "The Murray-Darling and beyond.", bounds: [110, -48, 180, 0], icon: "river",
    items: ["Murray", "Darling", "Fitzroy", "Ord", "Daly", "Katherine", "Mitchell", "Barwon", "Waikato", "Clutha", "Mataura", "Whanganui", "Mamberamo", "Purari", "Digul", "Taritatu"],
  },
  {
    id: "an-seas", group: "continents", sub: "Antarctica", title: "Antarctica · Seas", blurb: "The frozen south, sea by sea.", bounds: [-180, -82, 180, -52], icon: "wave",
    items: ["Southern Ocean", "Weddell Sea", "Ross Sea", "Amundsen Sea", "Bellingshausen Sea", "Davis Sea", "Scotia Sea", "Prydz Bay", "Bransfield Strait", "Drake Passage", "McMurdo Sound", "Marguerite Bay"],
  },

  /* ───────── COUNTRIES ───────── */
  {
    id: "ca-lakes", group: "countries", sub: "Canada", title: "Canada · Lakes", blurb: "A country with more lakes than the rest of the world combined.", bounds: [-140, 42, -52, 70], icon: "lake",
    items: ["Great Bear Lake", "Great Slave Lake", "Lake Winnipeg", "Lake Athabasca", "Lake Manitoba", "Lake Winnipegosis", "Lake Nipigon", "Lake of the Woods", "Reindeer Lake", "Wollaston Lake", "Lake Mistassini", "Lake Nipissing", "Lake Simcoe", "Dubawnt Lake", "Baker Lake", "Nettilling Lake", "Lesser Slave Lake", "Teslin Lake", "Kluane Lake", "Réservoir Manicouagan", "Georgian Bay", "Lake Saint Clair", "Rainy Lake", "Lac Saint-Jean", "Cedar Lake", "Lac la Ronge", "Cree Lake", "Lake Superior", "Lake Huron", "Lake Erie", "Lake Ontario"],
  },
  {
    id: "ca-rivers", group: "countries", sub: "Canada", title: "Canada · Rivers", blurb: "From the Mackenzie to the St. Lawrence.", bounds: [-140, 42, -52, 70], icon: "river",
    items: ["Mackenzie", "Yukon", "St. Lawrence", "Fraser", "Columbia", "Nelson", ["North Saskatchewan", "North Saskatchewan"], ["South Saskatchewan", "South Saskatchewan"], ["Churchill", "Churchill", { near: [-95, 58] }], "Peace", "Athabasca", "Slave", "Liard", "Ottawa", "Skeena", "Stikine", "Albany", "Rupert", "La Grande", "Thelon", "Coppermine", "Back", "Niagara", "Saint John", "Teslin", "Finlay"],
  },
  {
    id: "ca-seas", group: "countries", sub: "Canada", title: "Canada · Coasts & Straits", blurb: "Three oceans, countless bays.", bounds: [-145, 40, -50, 84], icon: "wave",
    items: ["Hudson Bay", "James Bay", "Baffin Bay", "Davis Strait", "Hudson Strait", "Beaufort Sea", "Labrador Sea", "Gulf of Saint Lawrence", "Bay of Fundy", "Foxe Basin", "Amundsen Gulf", "Hecate Strait", "Strait of Belle Isle", "Ungava Bay", "Gulf of Boothia", "Viscount Melville Sound", "M'Clure Strait", "Queen Charlotte Strait", "Salish Sea", "Arctic Ocean", "Atlantic Ocean", "Pacific Ocean", "Gulf of Alaska", "Lincoln Sea", "Prince of Wales Strait", "Foxe Basin"],
  },
  {
    id: "us-lakes", group: "countries", sub: "United States", title: "USA · Lakes", blurb: "Great Lakes, Great Salt Lake and Tahoe.", bounds: [-130, 24, -65, 50], icon: "lake",
    items: ["Lake Superior", "Lake Michigan", "Lake Huron", "Lake Erie", "Lake Ontario", "Great Salt Lake", "Lake Tahoe", "Lake Champlain", "Lake Okeechobee", "Lake Pontchartrain", "Lake Winnebago", "Oneida Lake", "Flathead Lake", "Yellowstone Lake", "Pyramid Lake", "Lake Mead", "Lake Powell", "Seneca Lake", "Cayuga Lake", "Utah Lake", "Salton Sea", "Lake Sakakawea", "Lake Oahe", "Moosehead Lake", "Lake Winnipesaukee", "Lake Pend Oreille", "Lake Havasu", "Mille Lacs Lake", "Upper Klamath Lake", "Iliamna Lake"],
  },
  {
    id: "us-rivers", group: "countries", sub: "United States", title: "USA · Rivers", blurb: "The Mississippi and every river that feeds it.", bounds: [-130, 24, -65, 50], icon: "river",
    items: ["Mississippi", "Missouri", "Ohio", ["Colorado", "Colorado", { near: [-112, 36] }], "Columbia", "Rio Grande", "Hudson", "Arkansas", "Snake", "Tennessee", "Potomac", "Sacramento", "San Joaquin", "Brazos", "Savannah", "Willamette", "Klamath", "Gila", "Wabash", "Allegheny", "Alabama", "Chattahoochee", "Platte", "Canadian", "Susquehanna", "Delaware", "Connecticut", "Pecos", "Red", "Yellowstone", "Arkansas", "Illinois"],
  },
  {
    id: "us-seas", group: "countries", sub: "United States", title: "USA · Bays & Sounds", blurb: "Chesapeake to Cook Inlet.", bounds: [-170, 24, -64, 72], icon: "wave",
    items: ["Gulf of Mexico", "Chesapeake Bay", "San Francisco Bay", "Gulf of Alaska", "Bering Sea", "Chukchi Sea", "Beaufort Sea", "Delaware Bay", "Long Island Sound", "Pamlico Sound", "Albemarle Sound", "Massachusetts Bay", "Monterey Bay", "Salish Sea", "Cook Inlet", "Bristol Bay", "Prince William Sound", "Gulf of Maine", "Straits of Florida", "Norton Sound", "Kotzebue Sound", "Lake Pontchartrain"],
  },

  /* ───────── THEMED ───────── */
  {
    id: "great-lakes", group: "themed", title: "The Five Great Lakes", blurb: "Superior, Michigan, Huron, Erie and Ontario. Just the five.", bounds: [-93, 41, -74, 50], icon: "lake",
    items: ["Lake Superior", "Lake Michigan", "Lake Huron", "Lake Erie", "Lake Ontario"],
  },
  {
    id: "great-lakes-waters", group: "themed", title: "Great Lakes Bays & Rivers", blurb: "The bays, channels, rivers and smaller lakes around the Great Lakes.", bounds: [-93, 41, -72, 50], icon: "river",
    items: ["Georgian Bay", "Lake Saint Clair", "Saginaw Bay", "Whitefish Bay", "North Channel", "Niagara", "St. Clair", "St. Lawrence", "Lake Nipigon", "Lake Nipissing", "Lake Simcoe"],
  },
  {
    id: "rift-lakes", group: "themed", title: "The Rift Valley Lakes", blurb: "Africa is slowly splitting. These lakes mark the crack.", bounds: [20, -17, 46, 14], icon: "lake",
    items: ["Lake Tanganyika", "Lake Malawi", "Lake Turkana", "Lake Albert", "Lake Edward", "Lake Kivu", "Lake Victoria", "Lake Rukwa", "Lake Kyoga", ["Lake Mweru", "Lac Moeru"], "Lake Bangweulu", "Lake Assal", "Lake Tana"],
  },
  {
    id: "mediterranean", group: "themed", title: "The Mediterranean", blurb: "Every sea, strait and gulf of the old centre of the world.", bounds: [-8, 29, 42, 48], icon: "wave",
    items: ["Mediterranean Sea", "Adriatic Sea", "Aegean Sea", "Ionian Sea", "Tyrrhenian Sea", "Ligurian Sea", "Balearic Sea", "Alboran Sea", "Sea of Marmara", "Black Sea", "Strait of Gibraltar", "Bosporus", "Dardanelles", "Gulf of Sidra", "Gulf of Gabès", "Sea of Crete", "Golfe du Lion", "Suez Canal", "Sea of Azov"],
  },
  {
    id: "salt-seas", group: "themed", title: "Salt Lakes & Dying Seas", blurb: "Landlocked waters that never reach the ocean.", bounds: [-125, -40, 150, 55], icon: "lake",
    items: ["Caspian Sea", "Dead Sea", "Great Salt Lake", "South Aral Sea", "Lake Urmia", "Salton Sea", "Lake Eyre North", "Lake Van", "Qinghai Hu", "Lake Balkhash", "Issyk-Kul", "Lake Assal", "Lake Turkana", "Lake Chad", "Pyramid Lake", "Lake Tuz", "Lake Gairdner", "Lake Torrens"],
  },
  {
    id: "polar-seas", group: "themed", title: "Poles Apart", blurb: "The icy waters of the far north and the far south.", bounds: [-180, -82, 180, 82], icon: "anchor",
    items: ["Arctic Ocean", "Southern Ocean", "Beaufort Sea", "Chukchi Sea", "East Siberian Sea", "Laptev Sea", "Kara Sea", "Barents Sea", "Greenland Sea", "Lincoln Sea", "Baffin Bay", "Weddell Sea", "Ross Sea", "Amundsen Sea", "Bellingshausen Sea", "Davis Sea", "Scotia Sea", "Drake Passage"],
  },
];
