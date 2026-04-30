/* global window */
// Bright-star catalog for the local-sky planetarium.
// Subset of the Yale Bright Star Catalogue, J2000 epoch.
// ra: right ascension in hours (0–24). dec: declination in degrees (-90 to +90).
// mag: apparent visual magnitude. name: proper name (only when widely known).
// Stars without a `name` render as dots; named stars can be labeled.

window.STARS = [
  // ---- Brightest (mag < 1.5) ----
  { name: "Sirius",      ra:  6.7525, dec: -16.7161, mag: -1.46 },
  { name: "Canopus",     ra:  6.3992, dec: -52.6957, mag: -0.74 },
  { name: "Arcturus",    ra: 14.2610, dec:  19.1825, mag: -0.05 },
  { name: "Vega",        ra: 18.6156, dec:  38.7837, mag:  0.03 },
  { name: "Capella",     ra:  5.2782, dec:  45.9980, mag:  0.08 },
  { name: "Rigel",       ra:  5.2423, dec:  -8.2017, mag:  0.18 },
  { name: "Procyon",     ra:  7.6550, dec:   5.2250, mag:  0.34 },
  { name: "Achernar",    ra:  1.6286, dec: -57.2367, mag:  0.46 },
  { name: "Betelgeuse",  ra:  5.9195, dec:   7.4071, mag:  0.50 },
  { name: "Hadar",       ra: 14.0637, dec: -60.3730, mag:  0.61 },
  { name: "Altair",      ra: 19.8464, dec:   8.8683, mag:  0.77 },
  { name: "Acrux",       ra: 12.4433, dec: -63.0991, mag:  0.77 },
  { name: "Aldebaran",   ra:  4.5987, dec:  16.5093, mag:  0.85 },
  { name: "Spica",       ra: 13.4199, dec: -11.1614, mag:  0.97 },
  { name: "Antares",     ra: 16.4901, dec: -26.4320, mag:  1.06 },
  { name: "Pollux",      ra:  7.7553, dec:  28.0262, mag:  1.14 },
  { name: "Fomalhaut",   ra: 22.9608, dec: -29.6222, mag:  1.16 },
  { name: "Deneb",       ra: 20.6906, dec:  45.2803, mag:  1.25 },
  { name: "Mimosa",      ra: 12.7953, dec: -59.6887, mag:  1.25 },
  { name: "Regulus",     ra: 10.1395, dec:  11.9672, mag:  1.35 },
  { name: "Adhara",      ra:  6.9771, dec: -28.9722, mag:  1.50 },

  // ---- Bright stars (mag 1.5–2.5) ----
  { name: "Castor",      ra:  7.5765, dec:  31.8883, mag:  1.58 },
  { name: "Shaula",      ra: 17.5601, dec: -37.1038, mag:  1.62 },
  { name: "Gacrux",      ra: 12.5194, dec: -57.1132, mag:  1.63 },
  { name: "Bellatrix",   ra:  5.4188, dec:   6.3497, mag:  1.64 },
  { name: "Elnath",      ra:  5.4382, dec:  28.6075, mag:  1.65 },
  { name: "Miaplacidus", ra:  9.2200, dec: -69.7172, mag:  1.69 },
  { name: "Alnilam",     ra:  5.6036, dec:  -1.2019, mag:  1.69 },
  { name: "Alnair",      ra: 22.1372, dec: -46.9610, mag:  1.74 },
  { name: "Alioth",      ra: 12.9005, dec:  55.9598, mag:  1.76 },
  { name: "Alnitak",     ra:  5.6793, dec:  -1.9426, mag:  1.79 },
  { name: "Mirfak",      ra:  3.4054, dec:  49.8612, mag:  1.79 },
  { name: "Dubhe",       ra: 11.0621, dec:  61.7508, mag:  1.81 },
  { name: "Wezen",       ra:  7.1399, dec: -26.3936, mag:  1.83 },
  { name: "Kaus Australis", ra: 18.4029, dec: -34.3847, mag: 1.85 },
  { name: "Avior",       ra:  8.3753, dec: -59.5095, mag:  1.86 },
  { name: "Alkaid",      ra: 13.7923, dec:  49.3133, mag:  1.86 },
  { name: "Sargas",      ra: 17.6219, dec: -42.9978, mag:  1.87 },
  { name: "Menkalinan",  ra:  5.9921, dec:  44.9475, mag:  1.90 },
  { name: "Atria",       ra: 16.8112, dec: -69.0277, mag:  1.91 },
  { name: "Alhena",      ra:  6.6285, dec:  16.3993, mag:  1.93 },
  { name: "Peacock",     ra: 20.4275, dec: -56.7351, mag:  1.94 },
  { name: "Polaris",     ra:  2.5302, dec:  89.2641, mag:  1.97 },
  { name: "Mirzam",      ra:  6.3783, dec: -17.9559, mag:  1.98 },
  { name: "Alphard",     ra:  9.4598, dec:  -8.6586, mag:  1.99 },
  { name: "Hamal",       ra:  2.1196, dec:  23.4624, mag:  2.00 },
  { name: "Algieba",     ra: 10.3329, dec:  19.8415, mag:  2.01 },
  { name: "Diphda",      ra:  0.7264, dec: -17.9866, mag:  2.04 },
  { name: "Nunki",       ra: 18.9211, dec: -26.2967, mag:  2.05 },
  { name: "Mirach",      ra:  1.1622, dec:  35.6206, mag:  2.06 },
  { name: "Alpheratz",   ra:  0.1398, dec:  29.0904, mag:  2.06 },
  { name: "Saiph",       ra:  5.7959, dec:  -9.6697, mag:  2.07 },
  { name: "Kochab",      ra: 14.8451, dec:  74.1555, mag:  2.07 },
  { name: "Rasalhague",  ra: 17.5823, dec:  12.5602, mag:  2.08 },
  { name: "Almach",      ra:  2.0649, dec:  42.3297, mag:  2.10 },
  { name: "Algol",       ra:  3.1361, dec:  40.9556, mag:  2.12 },
  { name: "Denebola",    ra: 11.8177, dec:  14.5720, mag:  2.14 },
  { name: "Naos",        ra:  8.0596, dec: -40.0033, mag:  2.21 },
  { name: "Suhail",      ra:  9.1330, dec: -43.4326, mag:  2.21 },
  { name: "Aspidiske",   ra:  9.2850, dec: -59.2754, mag:  2.21 },
  { name: "Mintaka",     ra:  5.5334, dec:  -0.2991, mag:  2.23 },
  { name: "Sadr",        ra: 20.3705, dec:  40.2567, mag:  2.23 },
  { name: "Eltanin",     ra: 17.9434, dec:  51.4889, mag:  2.23 },
  { name: "Mizar",       ra: 13.3988, dec:  54.9254, mag:  2.23 },
  { name: "Schedar",     ra:  0.6751, dec:  56.5373, mag:  2.24 },
  { name: "Caph",        ra:  0.1530, dec:  59.1497, mag:  2.27 },
  { name: "Dschubba",    ra: 16.0056, dec: -22.6217, mag:  2.29 },
  { name: "Larawag",     ra: 16.8361, dec: -34.2933, mag:  2.29 },
  { name: "Merak",       ra: 11.0307, dec:  56.3824, mag:  2.34 },
  { name: "Izar",        ra: 14.7498, dec:  27.0741, mag:  2.37 },
  { name: "Enif",        ra: 21.7364, dec:   9.8750, mag:  2.39 },
  { name: "Ankaa",       ra:  0.4380, dec: -42.3060, mag:  2.40 },
  { name: "Phecda",      ra: 11.8972, dec:  53.6948, mag:  2.41 },
  { name: "Girtab",      ra: 17.7083, dec: -39.0299, mag:  2.41 },
  { name: "Scheat",      ra: 23.0628, dec:  28.0828, mag:  2.42 },
  { name: "Sabik",       ra: 17.1730, dec: -15.7251, mag:  2.43 },
  { name: "Alderamin",   ra: 21.3096, dec:  62.5856, mag:  2.45 },
  { name: "Aludra",      ra:  7.4014, dec: -29.3030, mag:  2.45 },
  { name: "Aljanah",     ra: 20.7702, dec:  33.9703, mag:  2.46 },
  { name: "Navi",        ra:  0.9451, dec:  60.7167, mag:  2.47 },
  { name: "Markab",      ra: 23.0793, dec:  15.2052, mag:  2.49 },

  // ---- Filling out constellations (mag 2.5–3.5) ----
  { name: "Menkar",      ra:  3.0379, dec:   4.0897, mag:  2.54 },
  { name: "Zosma",       ra: 11.2350, dec:  20.5237, mag:  2.56 },
  { name: "Ascella",     ra: 19.0432, dec: -29.8801, mag:  2.59 },
  { name: "Zubeneschamali", ra: 15.2832, dec: -9.3829, mag:  2.61 },
  { name: "Acrab",       ra: 16.0906, dec: -19.8054, mag:  2.62 },
  { name: "Sheratan",    ra:  1.9105, dec:  20.8081, mag:  2.64 },
  { name: "Ruchbah",     ra:  1.4304, dec:  60.2353, mag:  2.68 },
  { name: "Muphrid",     ra: 13.9114, dec:  18.3977, mag:  2.68 },
  { name: "Lesath",      ra: 17.5126, dec: -37.2958, mag:  2.69 },
  { name: "Kaus Media",  ra: 18.3499, dec: -29.8281, mag:  2.70 },
  { name: "Tarazed",     ra: 19.7710, dec:  10.6133, mag:  2.72 },
  { name: "Porrima",     ra: 12.6943, dec:  -1.4494, mag:  2.74 },
  { name: "Zubenelgenubi", ra: 14.8479, dec: -16.0418, mag:  2.75 },
  { name: "Hatysa",      ra:  5.5928, dec:  -5.9097, mag:  2.77 },
  { name: "Rastaban",    ra: 17.5071, dec:  52.3014, mag:  2.79 },
  { name: "Kaus Borealis", ra: 18.4661, dec: -25.4217, mag: 2.81 },
  { ra: 16.5988, dec: -28.2161, mag:  2.82 }, // tau Sco
  { name: "Vindemiatrix", ra: 13.0362, dec:  10.9591, mag:  2.83 },
  { name: "Algenib",     ra:  0.2206, dec:  15.1836, mag:  2.83 },
  { name: "Alcyone",     ra:  3.7913, dec:  24.1051, mag:  2.85 },
  { name: "Atik",        ra:  3.9020, dec:  31.8836, mag:  2.85 },
  { name: "Deneb Algedi", ra: 21.7840, dec: -16.1273, mag:  2.85 },
  { name: "Fawaris",     ra: 19.7496, dec:  45.1306, mag:  2.87 },
  { ra:  6.3829, dec:  22.5137, mag:  2.88 }, // mu Gem (Tejat)
  { ra: 19.1622, dec: -21.0237, mag:  2.88 }, // pi Sgr (Albaldah)
  { name: "Cor Caroli",  ra: 12.5634, dec:  38.3184, mag:  2.89 },
  { name: "Gomeisa",     ra:  7.4527, dec:   8.2893, mag:  2.89 },
  { ra: 16.3534, dec: -25.5928, mag:  2.89 }, // sigma Sco
  { ra: 15.9810, dec: -26.1141, mag:  2.89 }, // pi Sco
  { ra:  3.9579, dec:  40.0102, mag:  2.90 }, // epsilon Per
  { name: "Sadalsuud",   ra: 21.5259, dec:  -5.5712, mag:  2.91 },
  { name: "Sadalmelik",  ra: 22.0964, dec:  -0.3199, mag:  2.95 },
  { ra:  9.7644, dec:  23.7740, mag:  2.97 }, // epsilon Leo (Algenubi)
  { ra:  3.7150, dec:  47.7876, mag:  3.01 }, // delta Per
  { ra:  6.3389, dec: -30.0635, mag:  3.02 }, // zeta CMa (Phurud)
  { ra: 14.5346, dec:  38.3082, mag:  3.04 }, // gamma Boo (Seginus)
  { ra: 15.3454, dec:  71.8340, mag:  3.05 }, // gamma UMi (Pherkad)
  { name: "Albireo",     ra: 19.5120, dec:  27.9597, mag:  3.05 },
  { ra: 20.3500, dec: -14.7814, mag:  3.05 }, // beta Cap (Dabih)
  { ra:  6.7325, dec:  25.1311, mag:  3.06 }, // epsilon Gem (Mebsuta)
  { ra: 19.2092, dec:  67.6614, mag:  3.07 }, // delta Dra (Altais)
  { ra: 17.1467, dec:  65.7147, mag:  3.17 }, // zeta Dra
  { ra: 18.7110, dec: -26.9907, mag:  3.17 }, // phi Sgr
  { ra:  4.8307, dec:   6.9612, mag:  3.19 }, // pi3 Ori (Tabit)
  { ra: 21.2150, dec:  30.2271, mag:  3.20 }, // zeta Cyg
  { name: "Alfirk",      ra: 21.4775, dec:  70.5607, mag:  3.23 },
  { ra: 18.9821, dec:  32.6896, mag:  3.24 }, // gamma Lyr (Sulafat)
  { ra:  0.6555, dec:  30.8612, mag:  3.27 }, // delta And
  { name: "Megrez",      ra: 12.2571, dec:  57.0326, mag:  3.31 },
  { ra: 19.1153, dec: -27.6707, mag:  3.32 }, // tau Sgr
  { ra: 11.2375, dec:  15.4297, mag:  3.33 }, // theta Leo (Chertan)
  { ra: 13.5784, dec:  -0.5957, mag:  3.37 }, // zeta Vir (Heze)
  { ra:  1.9067, dec:  63.6701, mag:  3.38 }, // epsilon Cas (Segin)
  { ra: 12.9264, dec:   3.3974, mag:  3.39 }, // delta Vir (Auva)
  { ra: 10.2767, dec:  23.4173, mag:  3.43 }, // zeta Leo (Adhafera)
  { ra: 18.8347, dec:  33.3627, mag:  3.45 }, // beta Lyr (Sheliak)
  { ra:  4.4767, dec:  19.1804, mag:  3.53 }, // epsilon Tau (Ain)
  { ra:  8.2754, dec:   9.1855, mag:  3.53 }, // beta Cnc (Tarf)
  { ra: 20.3001, dec: -12.5081, mag:  3.57 }, // alpha Cap (Algedi)
  { ra: 11.8447, dec:   1.7647, mag:  3.59 }, // beta Vir (Zavijava)
  { name: "Thuban",      ra: 14.0731, dec:  64.3758, mag:  3.65 },
  { ra:  4.3299, dec:  15.6276, mag:  3.65 }, // gamma Tau (Hyadum I)
];
