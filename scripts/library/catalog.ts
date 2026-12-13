// The full catalogue (Stage 1, Sam 13 Dec 2026): every car with 300+ NHTSA owner complaints for
// model years 2000-2025, counted from the bulk complaint files already on disk. Free to build:
// no API calls. A car appears on the site only once the library builder has written its problems.
//
// One row per car people actually search for:
//   [make, model, NHTSA names, generations, "check"?]
// - NHTSA names: every spelling NHTSA files this car under, comma separated. "MAKE|MODEL" when
//   NHTSA files it under another make (older Ram trucks are "DODGE|RAM 1500").
// - Generations: "name start-end; name start-end", US model years, never overlapping, so each
//   year belongs to exactly one generation. Drafted from public model histories (Wikipedia).
// - "check": the generation years were less certain; these are on Sam's spot-check list.
//
// Merges: trims, body styles and drivetrains are the same car (Wrangler 4-DR 4X4 → Wrangler,
// BMW 328I/335XI → 3 Series). Hybrids and EVs with 300+ complaints of their own stay separate,
// because their problems differ (a hybrid battery fault doesn't belong on the plain Camry page).
// Left out: motorcycles, RVs, heavy truck chassis, and cars under 300 complaints after merging.

export type CatalogRow = [make: string, model: string, nhtsa: string, generations: string, check?: "check"];

export const CATALOG: CatalogRow[] = [
  // ── Acura ──
  ["Acura", "ILX", "ILX", "1st gen 2013-2022"],
  ["Acura", "Integra", "INTEGRA", "DE 2023-2025"],
  ["Acura", "MDX", "MDX", "1st gen 2001-2006; 2nd gen 2007-2013; 3rd gen 2014-2020; 4th gen 2022-2025"],
  ["Acura", "RDX", "RDX", "1st gen 2007-2012; 2nd gen 2013-2018; 3rd gen 2019-2025"],
  ["Acura", "RL", "RL", "1st gen 1996-2004; 2nd gen 2005-2012"],
  ["Acura", "TL", "TL", "2nd gen 1999-2003; 3rd gen 2004-2008; 4th gen 2009-2014"],
  ["Acura", "TLX", "TLX", "1st gen 2015-2020; 2nd gen 2021-2025"],
  ["Acura", "TSX", "TSX", "1st gen 2004-2008; 2nd gen 2009-2014"],

  // ── Alfa Romeo ──
  ["Alfa Romeo", "Giulia", "GIULIA", "952 2017-2025"],
  ["Alfa Romeo", "Stelvio", "STELVIO", "949 2018-2025"],

  // ── Audi ──
  ["Audi", "A3", "A3, A3 CABRIOLET, S3", "8P 2006-2013; 8V 2015-2020; 8Y 2022-2025"],
  ["Audi", "A4", "A4, A4 ALLROAD", "B5 1996-2001; B6 2002-2005; B7 2006-2008; B8 2009-2016; B9 2017-2025"],
  ["Audi", "S4", "S4", "B5 2000-2002; B6 2004-2005; B7 2006-2008; B8 2010-2016; B9 2018-2025", "check"],
  ["Audi", "A5", "A5, S5", "1st gen 2008-2017; 2nd gen 2018-2025"],
  ["Audi", "A6", "A6, S6", "C5 1998-2004; C6 2005-2011; C7 2012-2018; C8 2019-2025"],
  ["Audi", "A8", "A8", "D2 1997-2003; D3 2004-2010; D4 2011-2018; D5 2019-2025"],
  ["Audi", "Q3", "Q3", "1st gen 2015-2018; 2nd gen 2019-2025"],
  ["Audi", "Q5", "Q5, Q5 E, SQ5", "1st gen 2009-2017; 2nd gen 2018-2025"],
  ["Audi", "Q7", "Q7", "1st gen 2007-2015; 2nd gen 2017-2025"],
  ["Audi", "Q8", "Q8", "1st gen 2019-2025"],
  ["Audi", "TT", "TT", "8N 2000-2006; 8J 2008-2015; 8S 2016-2023"],

  // ── BMW ──
  ["BMW", "1 Series", "1 SERIES, 128I, 135I", "E82 2008-2013"],
  ["BMW", "3 Series", "3 SERIES, 320I, 323I, 325CI, 325I, 325XI, 328, 328D, 328I, 328XI, 330CI, 330I, 330XI, 335I, 335XI", "E46 1999-2005; E90 2006-2011; F30 2012-2018; G20 2019-2025"],
  ["BMW", "4 Series", "428I, 430I", "F32 2014-2020; G22 2021-2025"],
  ["BMW", "5 Series", "5 SERIES, 525I, 528I, 528XI, 530I, 530XI, 535I, 535XI, 540I, 545I, 550I", "E39 1997-2003; E60 2004-2010; F10 2011-2016; G30 2017-2023; G60 2024-2025"],
  ["BMW", "7 Series", "7 SERIES, 740I, 745I, 745LI, 750I, 750LI", "E65 2002-2008; F01 2009-2015; G11 2016-2022; G70 2023-2025"],
  ["BMW", "M3", "M3", "E46 2001-2006; E90 2008-2013; F80 2015-2018; G80 2021-2025"],
  ["BMW", "X1", "X1, X1 SAV", "E84 2013-2015; F48 2016-2022; U11 2023-2025"],
  ["BMW", "X3", "X3, X3 SAV", "E83 2004-2010; F25 2011-2017; G01 2018-2024; G45 2025-2025"],
  ["BMW", "X5", "X5, X5 SAV", "E53 2000-2006; E70 2007-2013; F15 2014-2018; G05 2019-2025"],
  ["BMW", "X6", "X6", "E71 2008-2014; F16 2015-2019; G06 2020-2025"],
  ["BMW", "X7", "X7", "G07 2019-2025"],
  ["BMW", "Z4", "Z4", "E85 2003-2008; E89 2009-2016; G29 2019-2025"],

  // ── Buick ──
  ["Buick", "Century", "CENTURY", "6th gen 1997-2005"],
  ["Buick", "Enclave", "ENCLAVE", "1st gen 2008-2017; 2nd gen 2018-2024; 3rd gen 2025-2025"],
  ["Buick", "Encore", "ENCORE", "1st gen 2013-2022"],
  ["Buick", "Encore GX", "ENCORE GX", "1st gen 2020-2025"],
  ["Buick", "Envision", "ENVISION", "1st gen 2016-2020; 2nd gen 2021-2025"],
  ["Buick", "LaCrosse", "LACROSSE", "1st gen 2005-2009; 2nd gen 2010-2016; 3rd gen 2017-2019"],
  ["Buick", "LeSabre", "LESABRE", "8th gen 2000-2005"],
  ["Buick", "Lucerne", "LUCERNE", "1st gen 2006-2011"],
  ["Buick", "Rainier", "RAINIER", "1st gen 2004-2007"],
  ["Buick", "Regal", "REGAL", "4th gen 1997-2004; 5th gen 2011-2017; 6th gen 2018-2020"],
  ["Buick", "Rendezvous", "RENDEZVOUS", "1st gen 2002-2007"],
  ["Buick", "Terraza", "TERRAZA", "1st gen 2005-2007"],
  ["Buick", "Verano", "VERANO", "1st gen 2012-2017"],

  // ── Cadillac ──
  ["Cadillac", "ATS", "ATS", "1st gen 2013-2019"],
  ["Cadillac", "CTS", "CTS", "1st gen 2003-2007; 2nd gen 2008-2013; 3rd gen 2014-2019"],
  ["Cadillac", "DeVille", "DEVILLE", "8th gen 2000-2005"],
  ["Cadillac", "DTS", "DTS", "1st gen 2006-2011"],
  ["Cadillac", "Escalade", "ESCALADE, ESCALADE ESV, ESCALADE EXT", "GMT800 2002-2006; GMT900 2007-2014; K2XX 2015-2020; T1XX 2021-2025"],
  ["Cadillac", "SRX", "SRX", "1st gen 2004-2009; 2nd gen 2010-2016"],
  ["Cadillac", "STS", "STS", "1st gen 2005-2011"],
  ["Cadillac", "XT5", "XT5", "1st gen 2017-2025"],
  ["Cadillac", "XTS", "XTS", "1st gen 2013-2019"],

  // ── Chevrolet ──
  ["Chevrolet", "Avalanche", "AVALANCHE, AVALANCHE 1500, AVALANCHE 2500", "GMT800 2002-2006; GMT900 2007-2013"],
  ["Chevrolet", "Aveo", "AVEO", "T200/T250 2004-2011"],
  ["Chevrolet", "Blazer", "BLAZER", "S-10 Blazer 1995-2005; 3rd gen 2019-2025"],
  ["Chevrolet", "Bolt", "BOLT EV, BOLT EUV", "1st gen 2017-2023"],
  ["Chevrolet", "Camaro", "CAMARO", "4th gen 1993-2002; 5th gen 2010-2015; 6th gen 2016-2024"],
  ["Chevrolet", "Captiva", "CAPTIVA, CAPTIVA SPORT", "1st gen 2012-2015"],
  ["Chevrolet", "Cavalier", "CAVALIER", "3rd gen 1995-2005"],
  ["Chevrolet", "Cobalt", "COBALT, COBALT SS", "1st gen 2005-2010"],
  ["Chevrolet", "Colorado", "COLORADO", "1st gen 2004-2012; 2nd gen 2015-2022; 3rd gen 2023-2025"],
  ["Chevrolet", "Corvette", "CORVETTE, CORVETTE Z06", "C5 1997-2004; C6 2005-2013; C7 2014-2019; C8 2020-2025"],
  ["Chevrolet", "Cruze", "CRUZE", "1st gen 2011-2015; 2nd gen 2016-2019"],
  ["Chevrolet", "Equinox", "EQUINOX", "1st gen 2005-2009; 2nd gen 2010-2017; 3rd gen 2018-2024; 4th gen 2025-2025"],
  ["Chevrolet", "Equinox EV", "EQUINOX EV", "1st gen 2024-2025"],
  ["Chevrolet", "Express", "EXPRESS, EXPRESS 1500, EXPRESS 3500", "1st gen 1996-2002; 2nd gen 2003-2025"],
  ["Chevrolet", "HHR", "HHR", "1st gen 2006-2011"],
  ["Chevrolet", "Impala", "IMPALA", "8th gen 2000-2005; 9th gen 2006-2013; 10th gen 2014-2020"],
  ["Chevrolet", "Malibu", "MALIBU, MALIBU MAXX, MALIBU CLASSIC", "5th gen 1997-2003; 6th gen 2004-2007; 7th gen 2008-2012; 8th gen 2013-2015; 9th gen 2016-2025"],
  ["Chevrolet", "Monte Carlo", "MONTE CARLO", "6th gen 2000-2005; 7th gen 2006-2007"],
  ["Chevrolet", "S10", "S10", "2nd gen 1994-2004"],
  ["Chevrolet", "Silverado 1500", "SILVERADO, SILVERADO 1500", "GMT800 1999-2006; GMT900 2007-2013; K2XX 2014-2018; T1XX 2019-2025"],
  ["Chevrolet", "Silverado HD", "SILVERADO 2500, SILVERADO 3500, SILVERADO 1500 HD", "GMT800 1999-2006; GMT900 2007-2014; K2XX 2015-2019; T1XX 2020-2025"],
  ["Chevrolet", "Sonic", "SONIC", "1st gen 2012-2020"],
  ["Chevrolet", "Spark", "SPARK", "M300 2013-2015; M400 2016-2022"],
  ["Chevrolet", "Suburban", "SUBURBAN, SUBURBAN 1500, SUBURBAN 2500", "GMT800 2000-2006; GMT900 2007-2014; K2XX 2015-2020; T1XX 2021-2025"],
  ["Chevrolet", "Tahoe", "TAHOE", "GMT800 2000-2006; GMT900 2007-2014; K2XX 2015-2020; T1XX 2021-2025"],
  ["Chevrolet", "TrailBlazer", "TRAILBLAZER, TRAILBLAZER EXT, TRAILBLAZER 360, TRAILBLAZER EXT 370", "GMT360 2002-2009; 2nd gen 2021-2025"],
  ["Chevrolet", "Traverse", "TRAVERSE", "1st gen 2009-2017; 2nd gen 2018-2023; 3rd gen 2024-2025"],
  ["Chevrolet", "Trax", "TRAX", "1st gen 2015-2022; 2nd gen 2024-2025"],
  ["Chevrolet", "Uplander", "UPLANDER", "1st gen 2005-2009"],
  ["Chevrolet", "Venture", "VENTURE", "2nd gen 1997-2005"],
  ["Chevrolet", "Volt", "VOLT", "1st gen 2011-2015; 2nd gen 2016-2019"],

  // ── Chrysler ──
  ["Chrysler", "200", "200", "1st gen 2011-2014; 2nd gen 2015-2017"],
  ["Chrysler", "300", "300, 300 AWD, 300C", "LX 2005-2010; LD 2011-2023"],
  ["Chrysler", "300M", "300M", "1st gen 1999-2004"],
  ["Chrysler", "Aspen", "ASPEN, ASPEN 4X4", "1st gen 2007-2009"],
  ["Chrysler", "Concorde", "CONCORDE", "2nd gen 1998-2004"],
  ["Chrysler", "Crossfire", "CROSSFIRE, CROSSFIRE CONVERTIBLE, CROSSFIRE ROADSTER", "1st gen 2004-2008"],
  ["Chrysler", "Pacifica", "PACIFICA", "Crossover 2004-2008; RU minivan 2017-2025"],
  ["Chrysler", "Pacifica Hybrid", "PACIFICA PLUG-IN HYBRID", "RU 2017-2025"],
  ["Chrysler", "PT Cruiser", "PT CRUISER", "1st gen 2001-2010"],
  ["Chrysler", "Sebring", "SEBRING, SEBRING CONV, SEBRING CONVERTIBLE, SEBRING SEDAN", "2nd gen 2001-2006; 3rd gen 2007-2010"],
  ["Chrysler", "Town and Country", "TOWN AND COUNTRY", "RS 2001-2007; RT 2008-2016"],

  // ── Dodge ──
  ["Dodge", "Avenger", "AVENGER", "2nd gen 2008-2014"],
  ["Dodge", "Caliber", "CALIBER, CALIBER AWD", "1st gen 2007-2012"],
  ["Dodge", "Challenger", "CHALLENGER", "LC 2008-2023"],
  ["Dodge", "Charger", "CHARGER", "LX 2006-2010; LD 2011-2023"],
  ["Dodge", "Dakota", "DAKOTA", "2nd gen 1997-2004; 3rd gen 2005-2011"],
  ["Dodge", "Dart", "DART", "PF 2013-2016"],
  ["Dodge", "Durango", "DURANGO, DURANGO 4X4", "1st gen 1998-2003; 2nd gen 2004-2009; 3rd gen 2011-2025"],
  ["Dodge", "Grand Caravan", "GRAND CARAVAN, CARAVAN", "3rd gen 1996-2000; 4th gen 2001-2007; 5th gen 2008-2020"],
  ["Dodge", "Intrepid", "INTREPID", "2nd gen 1998-2004"],
  ["Dodge", "Journey", "JOURNEY, JOURNEY AWD", "1st gen 2009-2020"],
  ["Dodge", "Magnum", "MAGNUM", "1st gen 2005-2008"],
  ["Dodge", "Neon", "NEON", "2nd gen 2000-2005"],
  ["Dodge", "Nitro", "NITRO, NITRO 4X2, NITRO 4X4", "1st gen 2007-2011"],
  ["Dodge", "Stratus", "STRATUS", "1st gen 1995-2000; 2nd gen 2001-2006"],

  // ── Fiat ──
  ["Fiat", "500", "500", "1st gen 2012-2019"],
  ["Fiat", "500L", "500L", "1st gen 2014-2020"],
  ["Fiat", "500X", "500X", "1st gen 2016-2023"],

  // ── Fisker ──
  ["Fisker", "Ocean", "OCEAN", "1st gen 2023-2024"],

  // ── Ford ──
  ["Ford", "Bronco", "BRONCO", "6th gen 2021-2025"],
  ["Ford", "Bronco Sport", "BRONCO SPORT", "1st gen 2021-2025"],
  ["Ford", "C-Max", "C-MAX, C-MAX ENERGI, REDUNDANT C-MAX HYBRID", "2nd gen 2013-2018"],
  ["Ford", "Crown Victoria", "CROWN VICTORIA, CVPI", "2nd gen 1998-2011"],
  ["Ford", "E-Series", "E-150, E-250, E-350, E-450", "4th gen 1992-2007; 4th gen facelift 2008-2014; Cutaway 2015-2025", "check"],
  ["Ford", "EcoSport", "ECOSPORT", "1st gen 2018-2022"],
  ["Ford", "Edge", "EDGE", "1st gen 2007-2014; 2nd gen 2015-2024"],
  ["Ford", "Escape", "ESCAPE", "1st gen 2001-2007; 2nd gen 2008-2012; 3rd gen 2013-2019; 4th gen 2020-2025"],
  ["Ford", "Escape Hybrid", "ESCAPE HYBRID", "1st gen 2005-2012; 4th gen 2020-2025"],
  ["Ford", "Excursion", "EXCURSION", "1st gen 2000-2005"],
  ["Ford", "Expedition", "EXPEDITION", "1st gen 1997-2002; 2nd gen 2003-2006; 3rd gen 2007-2017; 4th gen 2018-2025"],
  ["Ford", "Explorer", "EXPLORER, EXPLORER SPORT", "2nd gen 1995-2001; 3rd gen 2002-2005; 4th gen 2006-2010; 5th gen 2011-2019; 6th gen 2020-2025"],
  ["Ford", "Explorer Sport Trac", "EXPLORER SPORT TRAC", "1st gen 2001-2005; 2nd gen 2007-2010"],
  ["Ford", "F-150", "F-150, F-150 HYBRID", "10th gen 1997-2003; 11th gen 2004-2008; 12th gen 2009-2014; 13th gen 2015-2020; 14th gen 2021-2025"],
  ["Ford", "F-150 Lightning", "F-150 LIGHTNING BEV", "1st gen 2022-2025"],
  ["Ford", "F-250 Super Duty", "F-250 SD, F-250, F SUPER DUTY", "1st gen 1999-2007; 2nd gen 2008-2010; 3rd gen 2011-2016; 4th gen 2017-2022; 5th gen 2023-2025"],
  ["Ford", "F-350 Super Duty", "F-350 SD, F-350", "1st gen 1999-2007; 2nd gen 2008-2010; 3rd gen 2011-2016; 4th gen 2017-2022; 5th gen 2023-2025"],
  ["Ford", "Fiesta", "FIESTA", "6th gen 2011-2019"],
  ["Ford", "Five Hundred", "FIVE HUNDRED, 500", "1st gen 2005-2007"],
  ["Ford", "Flex", "FLEX", "1st gen 2009-2019"],
  ["Ford", "Focus", "FOCUS", "1st gen 2000-2007; 2nd gen 2008-2011; 3rd gen 2012-2018"],
  ["Ford", "Focus Electric", "FOCUS ELECTRIC", "1st gen 2012-2018"],
  ["Ford", "Freestar", "FREESTAR", "1st gen 2004-2007"],
  ["Ford", "Freestyle", "FREESTYLE, TAURUS X", "1st gen 2005-2009"],
  ["Ford", "Fusion", "FUSION", "1st gen 2006-2012; 2nd gen 2013-2020"],
  ["Ford", "Fusion Hybrid", "FUSION HYBRID", "1st gen 2010-2012; 2nd gen 2013-2020"],
  ["Ford", "Fusion Energi", "FUSION ENERGI", "1st gen 2013-2020"],
  ["Ford", "Maverick", "MAVERICK, MAVERICK HYBRID", "1st gen 2022-2025"],
  ["Ford", "Mustang", "MUSTANG, MUSTANG GT", "SN95 1999-2004; S197 2005-2014; S550 2015-2023; S650 2024-2025"],
  ["Ford", "Mustang Mach-E", "MUSTANG MACH E", "1st gen 2021-2025"],
  ["Ford", "Ranger", "RANGER", "3rd gen 1998-2011; T6 2019-2023; 5th gen 2024-2025"],
  ["Ford", "Taurus", "TAURUS", "4th gen 2000-2007; 5th gen 2008-2009; 6th gen 2010-2019"],
  ["Ford", "Transit", "TRANSIT", "1st gen 2015-2025"],
  ["Ford", "Transit Connect", "TRANSIT CONNECT", "1st gen 2010-2013; 2nd gen 2014-2023"],
  ["Ford", "Windstar", "WINDSTAR", "2nd gen 1999-2003"],

  // ── Genesis ──
  ["Genesis", "G80", "G80", "1st gen 2017-2020; 2nd gen 2021-2025"],
  ["Genesis", "GV70", "GV70", "1st gen 2022-2025"],
  ["Genesis", "GV80", "GV80", "1st gen 2021-2025"],

  // ── GMC ──
  ["GMC", "Acadia", "ACADIA", "1st gen 2007-2016; 2nd gen 2017-2023; 3rd gen 2024-2025"],
  ["GMC", "Canyon", "CANYON", "1st gen 2004-2012; 2nd gen 2015-2022; 3rd gen 2023-2025"],
  ["GMC", "Envoy", "ENVOY, ENVOY DENALI, ENVOY XL, ENVOY XL 370, ENVOY XUV", "GMT360 2002-2009"],
  ["GMC", "Sierra 1500", "SIERRA, SIERRA 1500, SIERRA DENALI", "GMT800 1999-2006; GMT900 2007-2013; K2XX 2014-2018; T1XX 2019-2025"],
  ["GMC", "Sierra HD", "SIERRA 2500, SIERRA 3500", "GMT800 1999-2006; GMT900 2007-2014; K2XX 2015-2019; T1XX 2020-2025"],
  ["GMC", "Terrain", "TERRAIN", "1st gen 2010-2017; 2nd gen 2018-2025"],
  ["GMC", "Yukon", "YUKON, YUKON DENALI", "GMT800 2000-2006; GMT900 2007-2014; K2XX 2015-2020; T1XX 2021-2025"],
  ["GMC", "Yukon XL", "YUKON XL, YUKON DENALI XL, YUKON XL 1500", "GMT800 2000-2006; GMT900 2007-2014; K2XX 2015-2020; T1XX 2021-2025"],

  // ── Honda ──
  ["Honda", "Accord", "ACCORD", "6th gen 1998-2002; 7th gen 2003-2007; 8th gen 2008-2012; 9th gen 2013-2017; 10th gen 2018-2022; 11th gen 2023-2025"],
  ["Honda", "Accord Hybrid", "ACCORD HYBRID", "7th gen 2005-2007; 9th gen 2014-2017; 10th gen 2018-2022; 11th gen 2023-2025"],
  ["Honda", "Civic", "CIVIC, CIVIC SI", "7th gen 2001-2005; 8th gen 2006-2011; 9th gen 2012-2015; 10th gen 2016-2021; 11th gen 2022-2025"],
  ["Honda", "Civic Hybrid", "CIVIC HYBRID", "1st gen 2003-2005; 2nd gen 2006-2011; 3rd gen 2012-2015; 11th gen 2025-2025"],
  ["Honda", "Clarity", "CLARITY PLUG-IN HYBRID", "1st gen 2018-2021"],
  ["Honda", "CR-V", "CR-V", "1st gen 1997-2001; 2nd gen 2002-2006; 3rd gen 2007-2011; 4th gen 2012-2016; 5th gen 2017-2022; 6th gen 2023-2025"],
  ["Honda", "CR-V Hybrid", "CR-V HYBRID", "5th gen 2020-2022; 6th gen 2023-2025"],
  ["Honda", "Crosstour", "CROSSTOUR, ACCORD CROSSTOUR", "1st gen 2010-2015"],
  ["Honda", "Element", "ELEMENT", "1st gen 2003-2011"],
  ["Honda", "Fit", "FIT", "1st gen 2007-2008; 2nd gen 2009-2013; 3rd gen 2015-2020"],
  ["Honda", "HR-V", "HR-V", "1st gen 2016-2022; 2nd gen 2023-2025"],
  ["Honda", "Insight", "INSIGHT", "1st gen 2000-2006; 2nd gen 2010-2014; 3rd gen 2019-2022"],
  ["Honda", "Odyssey", "ODYSSEY", "2nd gen 1999-2004; 3rd gen 2005-2010; 4th gen 2011-2017; 5th gen 2018-2025"],
  ["Honda", "Passport", "PASSPORT", "2nd gen 1998-2002; 3rd gen 2019-2025"],
  ["Honda", "Pilot", "PILOT", "1st gen 2003-2008; 2nd gen 2009-2015; 3rd gen 2016-2022; 4th gen 2023-2025"],
  ["Honda", "Prologue", "PROLOGUE", "1st gen 2024-2025"],
  ["Honda", "Ridgeline", "RIDGELINE", "1st gen 2006-2014; 2nd gen 2017-2025"],

  // ── Hummer ──
  ["Hummer", "H2", "H2", "1st gen 2003-2009"],
  ["Hummer", "H3", "H3", "1st gen 2006-2010"],

  // ── Hyundai ──
  ["Hyundai", "Accent", "ACCENT", "LC 2000-2005; MC 2006-2011; RB 2012-2017; HC 2018-2022"],
  ["Hyundai", "Azera", "AZERA", "1st gen 2006-2011; 2nd gen 2012-2017"],
  ["Hyundai", "Elantra", "ELANTRA", "XD 2001-2006; HD 2007-2010; MD 2011-2016; AD 2017-2020; CN7 2021-2025"],
  ["Hyundai", "Entourage", "ENTOURAGE", "1st gen 2007-2008"],
  ["Hyundai", "Genesis", "GENESIS", "BH 2009-2014; DH 2015-2016"],
  ["Hyundai", "Genesis Coupe", "GENESIS COUPE", "1st gen 2010-2016"],
  ["Hyundai", "Ioniq 5", "IONIQ 5", "1st gen 2022-2025"],
  ["Hyundai", "Kona", "KONA", "1st gen 2018-2023; 2nd gen 2024-2025"],
  ["Hyundai", "Palisade", "PALISADE", "1st gen 2020-2025"],
  ["Hyundai", "Santa Cruz", "SANTA CRUZ", "1st gen 2022-2025"],
  ["Hyundai", "Santa Fe", "SANTA FE", "SM 2001-2006; CM 2007-2012; DM 2013-2018; TM 2019-2023; MX5 2024-2025"],
  ["Hyundai", "Santa Fe Hybrid", "SANTA FE HYBRID", "TM 2021-2023; MX5 2024-2025"],
  ["Hyundai", "Santa Fe Sport", "SANTA FE SPORT", "DM 2013-2018"],
  ["Hyundai", "Sonata", "SONATA", "EF 1999-2005; NF 2006-2010; YF 2011-2014; LF 2015-2019; DN8 2020-2025"],
  ["Hyundai", "Sonata Hybrid", "SONATA HYBRID", "YF 2011-2015; LF 2016-2019; DN8 2020-2025"],
  ["Hyundai", "Tiburon", "TIBURON", "RD 1997-2001; GK 2003-2008"],
  ["Hyundai", "Tucson", "TUCSON", "1st gen 2005-2009; 2nd gen 2010-2015; 3rd gen 2016-2021; 4th gen 2022-2025"],
  ["Hyundai", "Tucson Hybrid", "TUCSON HYBRID", "4th gen 2022-2025"],
  ["Hyundai", "Veloster", "VELOSTER", "1st gen 2012-2017; 2nd gen 2019-2021"],
  ["Hyundai", "Veracruz", "VERACRUZ", "1st gen 2007-2012"],
  ["Hyundai", "XG350", "XG350", "1st gen 2002-2005"],

  // ── Infiniti ──
  ["Infiniti", "FX35", "FX35", "S50 2003-2008; S51 2009-2012"],
  ["Infiniti", "G35", "G35", "V35 2003-2006; V36 2007-2008"],
  ["Infiniti", "G37", "G37", "V36 2008-2013"],
  ["Infiniti", "M35", "M35, M45, M37", "Y34 2003-2004; Y50 2006-2010; Y51 2011-2013", "check"],
  ["Infiniti", "Q50", "Q50", "V37 2014-2024"],
  ["Infiniti", "QX50", "QX50", "J50 2014-2017; J55 2019-2025"],
  ["Infiniti", "QX56", "QX56", "JA60 2004-2010; Z62 2011-2013"],
  ["Infiniti", "QX60", "QX60, JX35", "L50 2013-2020; L51 2022-2025"],

  // ── Isuzu ──
  ["Isuzu", "Rodeo", "RODEO", "2nd gen 1998-2004"],

  // ── Jaguar ──
  ["Jaguar", "I-Pace", "I-PACE", "1st gen 2019-2024"],
  ["Jaguar", "S-Type", "S-TYPE", "1st gen 2000-2008"],
  ["Jaguar", "X-Type", "X-TYPE", "1st gen 2002-2008"],
  ["Jaguar", "XF", "XF", "X250 2009-2015; X260 2016-2024"],

  // ── Jeep ──
  ["Jeep", "Cherokee", "CHEROKEE", "XJ 1984-2001; KL 2014-2023"],
  ["Jeep", "Commander", "COMMANDER, COMMANDER 4X2, COMMANDER 4X4", "XK 2006-2010"],
  ["Jeep", "Compass", "COMPASS, COMPASS 4X4, COMPASS FWD", "MK49 2007-2016; MP 2017-2025"],
  ["Jeep", "Gladiator", "GLADIATOR", "JT 2020-2025"],
  ["Jeep", "Grand Cherokee", "GRAND CHEROKEE, GRAND CHEROKEE L, GRAND CHEROKEE 4XE, LAREDO", "WJ 1999-2004; WK 2005-2010; WK2 2011-2021; WL 2022-2025"],
  ["Jeep", "Liberty", "LIBERTY", "KJ 2002-2007; KK 2008-2012"],
  ["Jeep", "Patriot", "PATRIOT, PATRIOT 4X4, PATRIOT FWD", "MK74 2007-2017"],
  ["Jeep", "Renegade", "RENEGADE", "BU 2015-2023"],
  ["Jeep", "Wagoneer", "WAGONEER, GRAND WAGONEER", "WS 2022-2025"],
  ["Jeep", "Wrangler", "WRANGLER, WRANGLER UNLIMITED, WRANGLER 2-DR 4X4, WRANGLER 4-DR 4X2, WRANGLER 4-DR 4X4, WRANGLER SAHARA, WRANGLER 4XE", "TJ 1997-2006; JK 2007-2018; JL 2019-2025"],

  // ── Kia ──
  ["Kia", "Amanti", "AMANTI", "1st gen 2004-2009"],
  ["Kia", "Carnival", "CARNIVAL, CARNIVAL HYBRID", "KA4 2022-2025"],
  ["Kia", "EV6", "EV6", "1st gen 2022-2025"],
  ["Kia", "EV9", "EV9", "1st gen 2024-2025"],
  ["Kia", "Forte", "FORTE", "TD 2010-2013; YD 2014-2018; BD 2019-2024"],
  ["Kia", "K5", "K5", "DL3 2021-2025"],
  ["Kia", "Niro", "NIRO, NIRO EV", "1st gen 2017-2022; 2nd gen 2023-2025"],
  ["Kia", "Optima", "OPTIMA", "1st gen 2001-2005; 2nd gen 2006-2010; 3rd gen 2011-2015; 4th gen 2016-2020"],
  ["Kia", "Optima Hybrid", "OPTIMA HYBRID", "3rd gen 2011-2016; 4th gen 2017-2020"],
  ["Kia", "Rio", "RIO", "1st gen 2001-2005; 2nd gen 2006-2011; 3rd gen 2012-2017; 4th gen 2018-2023", "check"],
  ["Kia", "Rondo", "RONDO", "1st gen 2007-2010"],
  ["Kia", "Sedona", "SEDONA, SEDONA EX", "1st gen 2002-2005; 2nd gen 2006-2014; 3rd gen 2015-2021"],
  ["Kia", "Seltos", "SELTOS", "1st gen 2021-2025"],
  ["Kia", "Sorento", "SORENTO", "1st gen 2003-2010; 2nd gen 2011-2015; 3rd gen 2016-2020; 4th gen 2021-2025"],
  ["Kia", "Soul", "SOUL", "1st gen 2010-2013; 2nd gen 2014-2019; 3rd gen 2020-2025"],
  ["Kia", "Spectra", "SPECTRA", "1st gen 2000-2003; 2nd gen 2004-2009", "check"],
  ["Kia", "Sportage", "SPORTAGE", "1st gen 1995-2002; 2nd gen 2005-2010; 3rd gen 2011-2016; 4th gen 2017-2022; 5th gen 2023-2025"],
  ["Kia", "Telluride", "TELLURIDE", "1st gen 2020-2025"],

  // ── Land Rover ──
  ["Land Rover", "Defender", "DEFENDER", "L663 2020-2025"],
  ["Land Rover", "Discovery", "DISCOVERY, DISCOVERY II, LR3, LR4", "Discovery II 1999-2004; LR3 2005-2009; LR4 2010-2016; Discovery 5 2017-2024"],
  ["Land Rover", "Freelander", "FREELANDER, LR2", "Freelander 2002-2005; LR2 2008-2015"],
  ["Land Rover", "Range Rover", "RANGE ROVER", "P38 1995-2002; L322 2003-2012; L405 2013-2021; L460 2022-2025"],
  ["Land Rover", "Range Rover Evoque", "RANGE ROVER EVOQUE", "L538 2012-2019; L551 2020-2025"],
  ["Land Rover", "Range Rover Sport", "RANGE ROVER SPORT", "L320 2006-2013; L494 2014-2022; L461 2023-2025"],

  // ── Lexus ──
  ["Lexus", "ES", "ES, ES 330, ES 350, ES300, ES330, ES350", "XV20 1997-2001; XV30 2002-2006; XV40 2007-2012; XV60 2013-2018; XV70 2019-2025"],
  ["Lexus", "GS", "GS, GS 350, GS300", "S160 1998-2005; S190 2006-2011; L10 2013-2020"],
  ["Lexus", "GX", "GX, GX460, GX470", "J120 2003-2009; J150 2010-2023; J250 2024-2025"],
  ["Lexus", "IS", "IS, IS 250, IS 300, IS 350", "XE10 2001-2005; XE20 2006-2013; XE30 2014-2025"],
  ["Lexus", "LS", "LS, LS430, LS460", "XF30 2001-2006; XF40 2007-2017; XF50 2018-2025"],
  ["Lexus", "NX", "NX", "AZ10 2015-2021; AZ20 2022-2025"],
  ["Lexus", "RX", "RX, RX HYBRID, RX300, RX330, RX350", "XU10 1999-2003; XU30 2004-2009; AL10 2010-2015; AL20 2016-2022; AL30 2023-2025"],

  // ── Lincoln ──
  ["Lincoln", "Aviator", "AVIATOR", "1st gen 2003-2005; 2nd gen 2020-2025"],
  ["Lincoln", "LS", "LS", "1st gen 2000-2006"],
  ["Lincoln", "MKC", "MKC", "1st gen 2015-2019"],
  ["Lincoln", "MKS", "MKS", "1st gen 2009-2016"],
  ["Lincoln", "MKT", "MKT", "1st gen 2010-2019"],
  ["Lincoln", "MKX", "MKX", "1st gen 2007-2015; 2nd gen 2016-2018"],
  ["Lincoln", "MKZ", "MKZ, MKZ HYBRID, ZEPHYR", "1st gen 2006-2012; 2nd gen 2013-2020"],
  ["Lincoln", "Nautilus", "NAUTILUS", "1st gen 2019-2023; 2nd gen 2024-2025"],
  ["Lincoln", "Navigator", "NAVIGATOR", "1st gen 1998-2002; 2nd gen 2003-2006; 3rd gen 2007-2017; 4th gen 2018-2025"],
  ["Lincoln", "Town Car", "TOWN CAR", "3rd gen 1998-2011"],

  // ── Mazda ──
  ["Mazda", "626", "626", "GF 1998-2002"],
  ["Mazda", "CX-30", "CX-30", "1st gen 2020-2025"],
  ["Mazda", "CX-5", "CX-5", "KE 2013-2016; KF 2017-2025"],
  ["Mazda", "CX-7", "CX-7", "1st gen 2007-2012"],
  ["Mazda", "CX-9", "CX-9", "1st gen 2007-2015; 2nd gen 2016-2023"],
  ["Mazda", "CX-90", "CX-90, CX-90 PLUG-IN HYBRID", "1st gen 2024-2025"],
  ["Mazda", "Mazda3", "MAZDA3, MAZDASPEED3", "BK 2004-2009; BL 2010-2013; BM 2014-2018; BP 2019-2025"],
  ["Mazda", "Mazda5", "MAZDA5", "1st gen 2006-2010; 2nd gen 2012-2015"],
  ["Mazda", "Mazda6", "MAZDA6", "GG 2003-2008; GH 2009-2013; GJ 2014-2021"],
  ["Mazda", "MPV", "MPV", "2nd gen 2000-2006"],
  ["Mazda", "RX-8", "RX-8", "1st gen 2004-2011"],
  ["Mazda", "Tribute", "TRIBUTE", "1st gen 2001-2007; 2nd gen 2008-2011"],

  // ── Mercedes-Benz ──
  ["Mercedes-Benz", "C-Class", "C 300, C230, C240, C250, C280, C300, C320, C350", "W203 2001-2007; W204 2008-2014; W205 2015-2021; W206 2022-2025"],
  ["Mercedes-Benz", "CLA", "CLA 250, CLA250", "C117 2014-2019; C118 2020-2025"],
  ["Mercedes-Benz", "E-Class", "E CLASS, E300, E320, E350, E500, E550, AMG E55", "W210 1996-2002; W211 2003-2009; W212 2010-2016; W213 2017-2023; W214 2024-2025"],
  ["Mercedes-Benz", "GL-Class", "GL350, GL450, GLS 450, GLS450", "X164 2007-2012; X166 2013-2019; X167 2020-2025"],
  ["Mercedes-Benz", "GLA", "GLA 250", "X156 2015-2020; H247 2021-2025"],
  ["Mercedes-Benz", "GLC", "GLC 300, GLC300", "X253 2016-2022; X254 2023-2025"],
  ["Mercedes-Benz", "GLE", "GLE 350, GLE350, GLE 450", "W166 2016-2019; V167 2020-2025"],
  ["Mercedes-Benz", "GLK", "GLK350", "X204 2010-2015"],
  ["Mercedes-Benz", "M-Class", "ML320, ML350, ML430, ML500", "W163 1998-2005; W164 2006-2011; W166 2012-2015"],
  ["Mercedes-Benz", "R-Class", "R350", "W251 2006-2013"],
  ["Mercedes-Benz", "S-Class", "S CLASS, S430, S500, S550", "W220 2000-2006; W221 2007-2013; W222 2014-2020; W223 2021-2025"],
  ["Mercedes-Benz", "Sprinter", "SPRINTER 2500, SPRINTER 3500, DODGE|SPRINTER, DODGE|SPRINTER 2500, DODGE|SPRINTER 3500", "T1N 2003-2006; NCV3 2007-2018; VS30 2019-2025"],

  // ── Mercury ──
  ["Mercury", "Grand Marquis", "GRAND MARQUIS", "2nd gen 1998-2011"],
  ["Mercury", "Mariner", "MARINER, MARINER HYBRID", "1st gen 2005-2007; 2nd gen 2008-2011"],
  ["Mercury", "Milan", "MILAN", "1st gen 2006-2011"],
  ["Mercury", "Montego", "MONTEGO", "1st gen 2005-2007"],
  ["Mercury", "Monterey", "MONTEREY", "1st gen 2004-2007"],
  ["Mercury", "Mountaineer", "MOUNTAINEER", "2nd gen 2002-2005; 3rd gen 2006-2010"],
  ["Mercury", "Sable", "SABLE", "4th gen 2000-2005; 5th gen 2008-2009"],

  // ── Mini ──
  ["Mini", "Cooper", "COOPER, COOPER S, COOPER CONVERTIBLE, COOPER S CONVERTIBLE", "R50/R53 2002-2006; R56 2007-2013; F56 2014-2025"],
  ["Mini", "Clubman", "CLUBMAN, COOPER CLUBMAN, COOPER S CLUBMAN", "R55 2008-2014; F54 2016-2024"],
  ["Mini", "Countryman", "COUNTRYMAN, COOPER COUNTRYMAN", "R60 2011-2016; F60 2017-2024; U25 2025-2025"],

  // ── Mitsubishi ──
  ["Mitsubishi", "Diamante", "DIAMANTE", "2nd gen 1997-2004"],
  ["Mitsubishi", "Eclipse", "ECLIPSE, ECLIPSE SPYDER", "3rd gen 2000-2005; 4th gen 2006-2012"],
  ["Mitsubishi", "Endeavor", "ENDEAVOR", "1st gen 2004-2011"],
  ["Mitsubishi", "Galant", "GALANT", "8th gen 1999-2003; 9th gen 2004-2012"],
  ["Mitsubishi", "Lancer", "LANCER, LANCER EVOLUTION", "CS 2002-2007; CY 2008-2017"],
  ["Mitsubishi", "Outlander", "OUTLANDER", "1st gen 2003-2006; 2nd gen 2007-2013; 3rd gen 2014-2021; 4th gen 2022-2025"],
  ["Mitsubishi", "Outlander Sport", "OUTLANDER SPORT", "1st gen 2011-2024"],

  // ── Nissan ──
  ["Nissan", "350Z", "350Z", "Z33 2003-2009"],
  ["Nissan", "370Z", "370Z", "Z34 2009-2020"],
  ["Nissan", "Altima", "ALTIMA", "2nd gen 1998-2001; 3rd gen 2002-2006; 4th gen 2007-2012; 5th gen 2013-2018; 6th gen 2019-2025"],
  ["Nissan", "Armada", "ARMADA", "1st gen 2004-2015; 2nd gen 2017-2024; 3rd gen 2025-2025"],
  ["Nissan", "Cube", "CUBE", "Z12 2009-2014"],
  ["Nissan", "Frontier", "FRONTIER", "D22 1998-2004; D40 2005-2021; D41 2022-2025"],
  ["Nissan", "Juke", "JUKE", "1st gen 2011-2017"],
  ["Nissan", "Kicks", "KICKS", "1st gen 2018-2024; 2nd gen 2025-2025"],
  ["Nissan", "Leaf", "LEAF", "1st gen 2011-2017; 2nd gen 2018-2025"],
  ["Nissan", "Maxima", "MAXIMA", "5th gen 2000-2003; 6th gen 2004-2008; 7th gen 2009-2015; 8th gen 2016-2023"],
  ["Nissan", "Murano", "MURANO", "Z50 2003-2007; Z51 2009-2014; Z52 2015-2024; Z53 2025-2025"],
  ["Nissan", "Pathfinder", "PATHFINDER", "R50 1996-2004; R51 2005-2012; R52 2013-2020; R53 2022-2025"],
  ["Nissan", "Quest", "QUEST", "2nd gen 1999-2002; 3rd gen 2004-2009; 4th gen 2011-2017"],
  ["Nissan", "Rogue", "ROGUE", "1st gen 2008-2013; 2nd gen 2014-2020; 3rd gen 2021-2025"],
  ["Nissan", "Rogue Sport", "ROGUE SPORT", "1st gen 2017-2022"],
  ["Nissan", "Sentra", "SENTRA", "B15 2000-2006; B16 2007-2012; B17 2013-2019; B18 2020-2025"],
  ["Nissan", "Titan", "TITAN, TITAN XD", "1st gen 2004-2015; 2nd gen 2016-2024"],
  ["Nissan", "Versa", "VERSA, VERSA NOTE", "1st gen 2007-2011; 2nd gen 2012-2019; 3rd gen 2020-2025"],
  ["Nissan", "Xterra", "XTERRA", "1st gen 2000-2004; 2nd gen 2005-2015"],

  // ── Oldsmobile ──
  ["Oldsmobile", "Alero", "ALERO", "1st gen 1999-2004"],
  ["Oldsmobile", "Intrigue", "INTRIGUE", "1st gen 1998-2002"],

  // ── Polestar ──
  ["Polestar", "2", "POLESTAR 2", "1st gen 2021-2025"],

  // ── Pontiac ──
  ["Pontiac", "Aztek", "AZTEK", "1st gen 2001-2005"],
  ["Pontiac", "Bonneville", "BONNEVILLE", "9th gen 2000-2005"],
  ["Pontiac", "G5", "G5", "1st gen 2007-2009"],
  ["Pontiac", "G6", "G6", "1st gen 2005-2010"],
  ["Pontiac", "Grand Am", "GRAND AM", "5th gen 1999-2005"],
  ["Pontiac", "Grand Prix", "GRAND PRIX", "6th gen 1997-2003; 7th gen 2004-2008"],
  ["Pontiac", "GTO", "GTO", "4th gen 2004-2006"],
  ["Pontiac", "Montana", "MONTANA", "1st gen 1999-2005; Montana SV6 2006-2006", "check"],
  ["Pontiac", "Solstice", "SOLSTICE", "1st gen 2006-2010"],
  ["Pontiac", "Sunfire", "SUNFIRE", "1st gen 1995-2005"],
  ["Pontiac", "Torrent", "TORRENT", "1st gen 2006-2009"],
  ["Pontiac", "Vibe", "VIBE", "1st gen 2003-2008; 2nd gen 2009-2010"],

  // ── Porsche ──
  ["Porsche", "Cayenne", "CAYENNE, CAYENNE S", "9PA 2003-2010; 92A 2011-2018; 9YA 2019-2025"],
  ["Porsche", "Macan", "MACAN", "95B 2015-2025"],
  ["Porsche", "Taycan", "TAYCAN", "J1 2020-2025"],

  // ── Ram (older trucks were filed as Dodge) ──
  ["Ram", "1500", "1500, DODGE|RAM 1500, DODGE|RAM, DODGE|RAM QUAD CAB", "2nd gen 1994-2001; DR 2002-2008; DS 2009-2018; DT 2019-2025"],
  ["Ram", "2500", "2500, DODGE|RAM 2500", "2nd gen 1994-2002; 3rd gen 2003-2009; 4th gen 2010-2018; 5th gen 2019-2025"],
  ["Ram", "3500", "3500, DODGE|RAM 3500", "2nd gen 1994-2002; 3rd gen 2003-2009; 4th gen 2010-2018; 5th gen 2019-2025"],
  ["Ram", "ProMaster", "PROMASTER", "1st gen 2014-2025"],

  // ── Saab ──
  ["Saab", "9-3", "9-3", "1st gen 1999-2002; 2nd gen 2003-2011"],
  ["Saab", "9-5", "9-5", "1st gen 1999-2009; 2nd gen 2010-2011"],

  // ── Saturn ──
  ["Saturn", "Aura", "AURA", "1st gen 2007-2009"],
  ["Saturn", "Ion", "ION", "1st gen 2003-2007"],
  ["Saturn", "L-Series", "LS, L200, L300", "1st gen 2000-2005"],
  ["Saturn", "Outlook", "OUTLOOK", "1st gen 2007-2010"],
  ["Saturn", "Sky", "SKY", "1st gen 2007-2009"],
  ["Saturn", "Vue", "VUE", "1st gen 2002-2007; 2nd gen 2008-2010"],

  // ── Scion ──
  ["Scion", "tC", "TC", "1st gen 2005-2010; 2nd gen 2011-2016"],
  ["Scion", "xB", "XB", "1st gen 2004-2006; 2nd gen 2008-2015"],

  // ── Smart ──
  ["Smart", "Fortwo", "FORTWO", "451 2008-2015; 453 2016-2019"],

  // ── Subaru ──
  ["Subaru", "Ascent", "ASCENT", "1st gen 2019-2025"],
  ["Subaru", "Crosstrek", "CROSSTREK, XV CROSSTREK", "1st gen 2013-2017; 2nd gen 2018-2023; 3rd gen 2024-2025"],
  ["Subaru", "Forester", "FORESTER", "SF 1998-2002; SG 2003-2008; SH 2009-2013; SJ 2014-2018; SK 2019-2025"],
  ["Subaru", "Impreza", "IMPREZA", "GC 1993-2001; GD 2002-2007; GH 2008-2011; GJ 2012-2016; GT 2017-2023; GU 2024-2025"],
  ["Subaru", "Legacy", "LEGACY", "BE 2000-2004; BL 2005-2009; BM 2010-2014; BN 2015-2019; BW 2020-2025"],
  ["Subaru", "Outback", "OUTBACK", "2nd gen 2000-2004; 3rd gen 2005-2009; 4th gen 2010-2014; 5th gen 2015-2019; 6th gen 2020-2025"],
  ["Subaru", "WRX", "WRX", "GD 2002-2007; GV 2008-2014; VA 2015-2021; VB 2022-2025"],

  // ── Suzuki ──
  ["Suzuki", "Forenza", "FORENZA, RENO", "1st gen 2004-2008"],
  ["Suzuki", "Grand Vitara", "GRAND VITARA", "1st gen 1999-2005; 2nd gen 2006-2013"],
  ["Suzuki", "SX4", "SX4", "1st gen 2007-2013"],
  ["Suzuki", "XL7", "XL7, XL-7", "1st gen 2001-2006; 2nd gen 2007-2009"],

  // ── Tesla ──
  ["Tesla", "Cybertruck", "CYBERTRUCK", "1st gen 2024-2025"],
  ["Tesla", "Model 3", "MODEL 3", "1st gen 2017-2023; Highland 2024-2025"],
  ["Tesla", "Model S", "MODEL S", "1st gen 2012-2020; Refresh 2021-2025"],
  ["Tesla", "Model X", "MODEL X", "1st gen 2016-2020; Refresh 2021-2025"],
  ["Tesla", "Model Y", "MODEL Y", "1st gen 2020-2025"],

  // ── Toyota ──
  ["Toyota", "4Runner", "4RUNNER, 4 RUNNER", "N180 1996-2002; N210 2003-2009; N280 2010-2024; N300 2025-2025"],
  ["Toyota", "Avalon", "AVALON", "XX20 2000-2004; XX30 2005-2012; XX40 2013-2018; XX50 2019-2022"],
  ["Toyota", "C-HR", "C-HR", "1st gen 2018-2022"],
  ["Toyota", "Camry", "CAMRY", "XV20 1997-2001; XV30 2002-2006; XV40 2007-2011; XV50 2012-2017; XV70 2018-2024; XV80 2025-2025"],
  ["Toyota", "Camry Hybrid", "CAMRY HYBRID", "XV40 2007-2011; XV50 2012-2017; XV70 2018-2024; XV80 2025-2025"],
  ["Toyota", "Camry Solara", "CAMRY SOLARA", "1st gen 1999-2003; 2nd gen 2004-2008"],
  ["Toyota", "Corolla", "COROLLA", "E110 1998-2002; E130 2003-2008; E140 2009-2013; E170 2014-2019; E210 2020-2025"],
  ["Toyota", "Corolla Cross", "COROLLA CROSS", "1st gen 2022-2025"],
  ["Toyota", "FJ Cruiser", "FJ CRUISER", "1st gen 2007-2014"],
  ["Toyota", "Grand Highlander", "GRAND HIGHLANDER", "1st gen 2024-2025"],
  ["Toyota", "Highlander", "HIGHLANDER", "1st gen 2001-2007; 2nd gen 2008-2013; 3rd gen 2014-2019; 4th gen 2020-2025"],
  ["Toyota", "Highlander Hybrid", "HIGHLANDER HYBRID", "1st gen 2006-2007; 2nd gen 2008-2013; 3rd gen 2014-2019; 4th gen 2020-2025"],
  ["Toyota", "Matrix", "MATRIX, COROLLA MATRIX", "1st gen 2003-2008; 2nd gen 2009-2014"],
  ["Toyota", "Prius", "PRIUS", "1st gen 2001-2003; 2nd gen 2004-2009; 3rd gen 2010-2015; 4th gen 2016-2022; 5th gen 2023-2025"],
  ["Toyota", "Prius V", "PRIUS V", "1st gen 2012-2017"],
  ["Toyota", "RAV4", "RAV4", "XA10 1996-2000; XA20 2001-2005; XA30 2006-2012; XA40 2013-2018; XA50 2019-2025"],
  ["Toyota", "RAV4 Prime", "RAV4 PRIME", "XA50 2021-2025"],
  ["Toyota", "Sequoia", "SEQUOIA, SEQUOIA SR5", "1st gen 2001-2007; 2nd gen 2008-2022; 3rd gen 2023-2025"],
  ["Toyota", "Sienna", "SIENNA, REDUNDANT SIENNA, SIENNA HYBRID", "XL10 1998-2003; XL20 2004-2010; XL30 2011-2020; XL40 2021-2025"],
  ["Toyota", "Tacoma", "TACOMA", "1st gen 1995-2004; 2nd gen 2005-2015; 3rd gen 2016-2023; 4th gen 2024-2025"],
  ["Toyota", "Tundra", "TUNDRA", "1st gen 2000-2006; 2nd gen 2007-2021; 3rd gen 2022-2025"],
  ["Toyota", "Venza", "VENZA, VENZA HYBRID", "1st gen 2009-2015; 2nd gen 2021-2024"],
  ["Toyota", "Yaris", "YARIS, YARIS H/B", "XP90 2007-2011; XP130 2012-2020"],

  // ── Volkswagen ──
  ["Volkswagen", "Atlas", "ATLAS", "1st gen 2018-2025"],
  ["Volkswagen", "Atlas Cross Sport", "ATLAS CROSS SPORT", "1st gen 2020-2025"],
  ["Volkswagen", "Beetle", "BEETLE", "New Beetle 1998-2010; A5 2012-2019"],
  ["Volkswagen", "CC", "CC", "1st gen 2009-2017"],
  ["Volkswagen", "Eos", "EOS", "1st gen 2007-2016"],
  ["Volkswagen", "Golf", "GOLF, RABBIT, R32, GOLF R, GOLF ALLTRACK, GOLF SPORTWAGEN", "Mk4 1999-2005; Mk5 2006-2009; Mk6 2010-2014; Mk7 2015-2021; Mk8 2022-2024"],
  ["Volkswagen", "GTI", "GTI", "Mk4 2000-2005; Mk5 2006-2009; Mk6 2010-2014; Mk7 2015-2021; Mk8 2022-2025"],
  ["Volkswagen", "ID.4", "ID.4", "1st gen 2021-2025"],
  ["Volkswagen", "Jetta", "JETTA, JETTA SPORTWAGEN, JETTA HYBRID", "Mk4 1999-2004; Mk5 2005-2010; Mk6 2011-2018; Mk7 2019-2025"],
  ["Volkswagen", "Passat", "PASSAT", "B5 1998-2005; B6 2006-2010; NMS 2012-2022"],
  ["Volkswagen", "Routan", "ROUTAN", "1st gen 2009-2014"],
  ["Volkswagen", "Taos", "TAOS", "1st gen 2022-2025"],
  ["Volkswagen", "Tiguan", "TIGUAN", "1st gen 2009-2017; 2nd gen 2018-2024; 3rd gen 2025-2025"],
  ["Volkswagen", "Touareg", "TOUAREG", "1st gen 2004-2010; 2nd gen 2011-2017"],

  // ── Volvo ──
  ["Volvo", "S40", "S40", "1st gen 2000-2004; 2nd gen 2005-2011"],
  ["Volvo", "S60", "S60", "1st gen 2001-2009; 2nd gen 2011-2018; 3rd gen 2019-2024"],
  ["Volvo", "S80", "S80", "1st gen 1999-2006; 2nd gen 2007-2016"],
  ["Volvo", "V70", "V70", "P2 2000-2007; P3 2008-2010"],
  ["Volvo", "XC40", "XC40", "1st gen 2019-2025"],
  ["Volvo", "XC60", "XC60", "1st gen 2010-2017; 2nd gen 2018-2025"],
  ["Volvo", "XC70", "XC70, V70XC", "P2 2001-2007; P3 2008-2016"],
  ["Volvo", "XC90", "XC90", "1st gen 2003-2014; 2nd gen 2016-2025"],
];
