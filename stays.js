// All three layouts use this list.
// Original 29 checked December 6, 2026; eight additions checked December 7, 2026.
// Listing details are a snapshot. The host page is the source for current terms.
// Local covers and source-attributed photo albums are provided for the additions too.
const stays = [
  {
    id: "70538", title: "An eco village in Tuscany", place: "Province of Arezzo", country: "Italy",
    type: "Eco village", minimum: "1 week", pairs: true, fee: "€20/day",
    description: "Help with gardening, cooking, and repairs in a woodland community.",
  },
  {
    id: "101085", title: "Farm life in western Norway", place: "Etne", country: "Norway",
    type: "Farmstay", minimum: "2 weeks", pairs: true,
    description: "Help with gardening, farm chores, painting, and repairs in western Norway.",
  },
  {
    id: "106008", title: "A family stay near Copenhagen", place: "Dragør", country: "Denmark",
    type: "Homestay", minimum: "14 days", pairs: true,
    description: "Pitch in with childcare, meals, and everyday household tasks.",
  },
  {
    id: "64818", title: "Family farmstay in Mayenne", place: "Mayenne", country: "France",
    type: "Farmstay", minimum: "4 weeks", pairs: false,
    description: "Help a family with meals, cleaning, and caring for animals.",
  },
  {
    id: "108519", title: "Eco-building in Sardinia", place: "San Vito", country: "Italy",
    type: "Permaculture", minimum: "2 weeks", pairs: true,
    description: "Help with natural building, garden work, and the kitchen.",
  },
  {
    id: "68369", title: "August farm work in Occitanie", place: "Aude", country: "France",
    type: "Farmstay", minimum: "2 weeks", pairs: true,
    description: "Farm and garden work in August. Check the dates with the host.",
  },
  {
    id: "91324", title: "Tell the story of a regenerative farm", place: "Metropolitan City of Bari", country: "Italy",
    type: "Permaculture", minimum: "1 week", pairs: true, fee: "€10/day",
    description: "Make photos, videos, social posts, and written content for the project.",
  },
  {
    id: "63575", title: "Natural building in the Alcantara Valley", place: "Castiglione di Sicilia", country: "Italy",
    type: "Sustainable community", minimum: "2 weeks", pairs: true,
    description: "Help with natural building and projects around a sustainable community.",
  },
  {
    id: "63350", title: "Community work near Lisbon", place: "Caneças", country: "Portugal",
    type: "Nonprofit", minimum: "2 weeks", pairs: true, fee: "€15/day",
    description: "Support a community nonprofit with social work, painting, and repairs.",
  },
  {
    id: "76948", title: "A permaculture eco house in Cornwall", place: "Cornwall", country: "United Kingdom",
    type: "Permaculture", minimum: "2 weeks", pairs: true,
    description: "Help with the garden, repairs, and kitchen at a permaculture project.",
  },
  {
    id: "78535", title: "A permaculture farm in Sicily", place: "Montelepre", country: "Italy",
    type: "Permaculture", minimum: "1 week", pairs: true,
    description: "Tend the gardens and crops and help with small repairs on a Sicilian farm.",
  },
  {
    id: "86457", title: "A tiny farm in Eidsvoll", place: "Eidsvoll", country: "Norway",
    type: "Farmstay", minimum: "2 weeks", pairs: true,
    description: "Help out on a small farm in Eidsvoll.",
  },
  {
    id: "93343", title: "A farmstay in northern Norway", place: "Porsanger", country: "Norway",
    type: "Farmstay", minimum: "4 days", pairs: true,
    description: "Care for animals and help with farm chores and repairs.",
  },
  {
    id: "98375", title: "A small farm in Aksdal", place: "Aksdal", country: "Norway",
    type: "Farm", minimum: "2 weeks", pairs: true,
    description: "Help care for animals and pitch in with farm chores and repairs.",
  },
  {
    id: "117392", title: "Forest restoration and a glass house", place: "Bengtsfors", country: "Sweden",
    type: "Permaculture", minimum: "1 day", pairs: true,
    description: "Help restore a forest at a project that lists a glass house for accommodation.",
  },
  {
    id: "90521", title: "Gardening and outdoor projects", place: "Finnerödja", country: "Sweden",
    type: "Homestay", minimum: "1 week", pairs: true,
    description: "Lend a hand in the garden and with outdoor projects.",
  },
  {
    id: "58290", title: "A smallholding in southwest Scotland", place: "Dumfries and Galloway", country: "United Kingdom",
    type: "Farmstay", minimum: "2 weeks", pairs: true,
    description: "Help with farming, DIY, tractor upkeep, and alpaca care on a smallholding with a large garden.",
  },
  {
    id: "105987", title: "A farm and glamping stay near Westport", place: "Westport, County Mayo", country: "Ireland",
    type: "Farmstay", minimum: "1 week", pairs: true,
    description: "Help with animals, glamping units, gardening, and painting on a family farm with Connemara ponies.",
  },
  {
    id: "103647", title: "An old house and garden in Stralsund", place: "Stralsund", country: "Germany",
    type: "Homestay", minimum: "1 week", pairs: true,
    description: "Help paint, repair, and garden at an old house with a large chemical-free garden. The host bakes.",
  },
  {
    id: "91411", title: "An eco and wellness property in Kockengen", place: "Kockengen, Utrecht", country: "Netherlands",
    type: "Eco/wellness property", minimum: "30 days", pairs: true,
    description: "Clean short-stay rentals and help with gardening, carpentry, painting, and repairs.",
  },
  {
    id: "75048", title: "A family farm in Unterstockstall", place: "Unterstockstall", country: "Austria",
    type: "Farmstay", minimum: "3 weeks", pairs: true,
    description: "Help with goats, sheep, cows, horses, and chickens on a family farm with a volunteer guesthouse.",
  },
  {
    id: "73644", title: "A vegan animal sanctuary in Tábua", place: "Tábua, Coimbra District", country: "Portugal",
    type: "Farmstay", minimum: "4 weeks", pairs: true, fee: "€5/day",
    description: "Care for rescued farm animals and help with cleaning, repairs, and painting at a vegan sanctuary.",
  },
  {
    id: "100916", title: "A family stay in Alocén", place: "Alocén, Guadalajara", country: "Spain",
    type: "Farmstay", minimum: "2 weeks", pairs: true,
    description: "Help with childcare, housework, meals, and occasional garden tasks for a family with a three-year-old.",
  },
  {
    id: "89187", title: "A house and garden in the Ain", place: "Veyrin, Ain", country: "France",
    type: "Homestay", minimum: "10 days", pairs: true,
    description: "Help with an organic garden, housekeeping, and hosting pilgrims at a large house in a hamlet near the Alps.",
  },
  {
    id: "109690", title: "A countryside homestay in Abruzzo", place: "Castel Frentano, Province of Chieti", country: "Italy",
    type: "Homestay", minimum: "1 week", pairs: true, fee: "€40/week",
    description: "Help with cleaning, cooking, animals, and painting at a countryside home about 20 minutes from the sea.",
  },
  {
    id: "71397", title: "A vegetable garden stay in Kastoria", place: "Kastoria", country: "Greece",
    type: "Homestay", minimum: "1 week", pairs: true,
    description: "Plant, harvest, and care for a permaculture vegetable garden with a family in Kastoria.",
  },
  {
    id: "108862", title: "A permaculture garden in Topusko", place: "Općina Topusko", country: "Croatia",
    type: "Permaculture", minimum: "1 week", pairs: true,
    description: "Help with gardening, natural building, animals, and cooking over fire at a rural permaculture project.",
  },
  {
    id: "59787", title: "Eco villa projects in Megalopoli", place: "Megalopoli", country: "Greece",
    type: "Sustainable community", minimum: "3 weeks", pairs: true, fee: "€2/day",
    description: "Help restore a historic villa and garden with a community NGO: cooking, building, gardening, and upkeep.",
  },
  {
    id: "96876", title: "A castle restoration in Portugal", place: "Valongo, Pedrógão Grande", country: "Portugal",
    type: "Farmstay", minimum: "3 weeks", pairs: true,
    description: "Join a castle restoration in central Portugal with building, gardening, aquaponics, and animal care.",
  },
  {
    id: "76874", title: "Syntropic agriculture in Palmela", place: "Palmela", country: "Portugal",
    type: "Farm", minimum: "4 weeks", pairs: true,
    description: "Help transform a monoculture farm into biodiversity using syntropic agroecology near Setúbal.",
  },
  {
    id: "71093", title: "A family permaculture project in Brittany", place: "Ploubezre, Brittany", country: "France",
    type: "Permaculture project", minimum: "3 weeks", pairs: true,
    description: "Help with a permaculture garden, orchard, and medicinal-plant beds at a family place in Brittany.",
  },
  {
    id: "30209", title: "Sustainable living in rural Croatia", place: "Vojnić", country: "Croatia",
    type: "Permaculture project", minimum: "4 weeks", pairs: true, fee: "€100 one-time course",
    description: "Learn permaculture and self-sufficiency while caring for animals, gardens, and a food forest.",
  },
  {
    id: "97078", title: "A 16th-century Catalan farmhouse", place: "Guixers, Catalonia", country: "Spain",
    type: "Farmstay", minimum: "2 weeks", pairs: true,
    description: "Help restore a 16th-century Catalan farmhouse and care for animals, orchards, and gardens.",
  },
  {
    id: "103325", title: "A more sustainable bungalow in Moray", place: "Moray, Scotland", country: "United Kingdom",
    type: "Homestay", minimum: "1 week", pairs: true,
    description: "Help with sustainable projects, log splitting, repairs, and the garden at a family home in Moray.",
  },
  {
    id: "103129", title: "A forest-edge farm in Hechthausen", place: "Hechthausen, Lower Saxony", country: "Germany",
    type: "Homestay", minimum: "2 weeks", pairs: true,
    description: "Help with animals, fencing, painting, and garden projects on a small farm at the forest edge.",
  },
  {
    id: "40634", title: "An organic farm in Alaska", place: "Palmer, Alaska", country: "United States", outside: true,
    url: "https://www.worldpackers.com/positions/40634?source=web_discover_ab_full",
    type: "Farm", pairs: true,
    description: "Help grow vegetables on an organic farm near Palmer.",
  },
  {
    id: "44793", title: "A family ranch near Tuxpan", place: "Tuxpan, Veracruz", country: "Mexico", outside: true,
    url: "https://www.worldpackers.com/positions/44793?source=web_discover_ab_full",
    type: "Farm", minimum: "5 days", pairs: true,
    description: "Help with gardening, repairs, and building projects on a family-run ranch.",
  },
];
