// The repair job catalogue (Stage 2, 13 Dec 2026). Written by hand, no AI, no API cost.
//
// Every problem on the site names the part that fails ("electronic throttle body"). Each job
// below says how hard that repair is, roughly how long it takes, and what it needs, and carries
// a pattern that recognises the part names it covers. matchJob() tries the jobs IN ORDER and the
// first one that fits wins, so specific jobs sit above broad ones ("torque converter" above
// "transmission", "airbag" above "wiring"). A job's `not` pattern hands a part name on to a later
// job ("wiper transmission" is not a transmission). Anything that matches nothing gets no
// rating, which is better than a wrong one. Check a change with the coverage report described
// in claude.md before trusting it.
//
// The four levels (Sam, 13 Dec 2026):
//   diy_easy      : basic hand tools, about an hour, little to go wrong
//   diy_moderate  : jack stands and a fuller toolset, an afternoon; a mistake costs money, rarely safety
//   professional  : a lift, special tools, programming with a scan tool, or opening the engine
//                   or transmission
//   pro_safety    : the part stops, steers or protects the car, or the job involves high voltage
//                   or fuel under pressure. A mistake you can't see shows up in an emergency, so
//                   we say "Pro only" even where some owners do it themselves. Anything that
//                   opens the brake hydraulics counts, calipers included, because air left in
//                   the lines means a pedal that sinks when it matters.
//
// Times are typical shop ranges for a car with no seized bolts. They vary a lot between cars
// (a V6 tucked under the cowl takes far longer than an inline four), so the site shows them
// as a range, never a promise.

export type Difficulty = "diy_easy" | "diy_moderate" | "professional" | "pro_safety";

export type Job = {
  slug: string;
  title: string;
  difficulty: Difficulty;
  minutes: [number, number];
  tools: string;
  match: RegExp;
  not?: RegExp; // a part name that also fits this belongs to a later job
};

const job = (
  slug: string,
  title: string,
  difficulty: Difficulty,
  minutes: [number, number],
  tools: string,
  match: RegExp,
  not?: RegExp,
): Job => ({ slug, title, difficulty, minutes, tools, match, not });

const HAND = "basic hand tools";
const TRIM = "basic hand tools, trim tools";
const JACK = "jack, jack stands, socket set, torque wrench";
const SHOP = "vehicle lift and specialist tools";
const SCAN = "scan tool";
const DEALER = "dealer or specialist shop with factory scan tool";
const HV = "high-voltage trained technician";
const BLEED = "jack stands, brake bleeding (a scan tool on cars with ABS)";

export const JOBS: Job[] = [
  // --- Airbags, belts, seats (pro_safety) ------------------------------------------------
  job("airbag-clockspring", "Replace the steering wheel clockspring", "pro_safety", [60, 120], DEALER, /clock ?spring|spiral cable/),
  job("occupant-sensor", "Replace the passenger seat occupant sensor", "pro_safety", [90, 240], DEALER, /occupant|passenger presence|presence sensor|classification|weight sensor|\bocs\b|\bods\b/),
  job("airbag-inflator", "Replace an airbag inflator or module", "pro_safety", [60, 180], DEALER, /inflator|takata|air ?bag (module|cover)|(curtain|side|knee|driver|passenger( front)?) air ?bag/),
  job("head-restraint", "Replace an active head restraint", "pro_safety", [30, 90], DEALER, /head ?restraint|headrest/),
  job("airbag-control", "Diagnose and repair the airbag system", "pro_safety", [60, 180], DEALER, /air ?bag|\bsrs\b|restraint control|inflatable seat ?belt/),
  job("seat-belt", "Replace a seat belt retractor, buckle or pretensioner", "pro_safety", [60, 150], DEALER, /seat ?belt|pretension|d-ring|buckle/),

  // --- Hybrid and electric (pro_safety: high voltage) --------------------------------------
  job("hybrid-battery", "Replace the hybrid battery", "pro_safety", [180, 480], HV, /hybrid (ima )?battery|ima battery|high[- ]voltage battery|traction battery|battery pack|voltage protection/),
  job("hybrid-inverter", "Replace the hybrid inverter or power electronics", "pro_safety", [180, 480], HV, /inverter|hybrid|high[- ]voltage|dc[- ]dc converter|battery energy control/),

  // --- Power distribution (above fuel, so a fuel pump relay inside the TIPM lands here) -------
  job("tipm", "Replace the power distribution module (TIPM)", "professional", [60, 180], DEALER, /\btipm\b|integrated power module|power module|power distribution|fuse (box|block)|junction (box|block)|relay box/, /battery cable/),

  // --- Brakes -----------------------------------------------------------------------------
  job("floor-mat", "Secure or replace the floor mat (pedal entrapment)", "diy_easy", [5, 15], "none", /floor mat/),
  job("wheel-speed-sensor", "Replace a wheel speed sensor", "diy_easy", [20, 60], HAND, /wheel speed sensor|abs sensor|encoder ring|tone ring/),
  job("abs-unit", "Replace the ABS / stability control unit", "pro_safety", [120, 300], `${DEALER}, brake bleeding`, /\babs\b|anti-?lock|\bhecu\b|hydraulic (electronic )?control unit|modulator|brake.*actuator|brake control (module|unit|system)|electronic brake|\besc\b|\bvsa\b|stability control|booster pump|skid control|\bvsc\b|yaw rate|integrated brake system/),
  job("brake-master", "Replace the brake master cylinder", "pro_safety", [90, 180], BLEED, /master cylinder/, /clutch/),
  job("brake-booster", "Replace the brake booster", "pro_safety", [120, 300], BLEED, /brake booster|booster|brake (vacuum|power) assist|power assist vacuum/),
  job("brake-vacuum-pump", "Replace the brake vacuum pump", "professional", [90, 240], SHOP, /vacuum pump/),
  job("brake-lines", "Replace a brake hose or brake line", "pro_safety", [60, 180], `${BLEED}, flare tools`, /brake (hose|line|pipe|tube)|brake .*hose|brake.*hydraulic/),
  job("brake-caliper", "Replace a brake caliper", "pro_safety", [60, 150], BLEED, /caliper|slide pin/),
  job("electric-parking-brake", "Repair the electronic parking brake", "professional", [60, 180], SCAN, /electronic parking brake|electric parking brake|parking brake (actuator|module|motor)/),
  job("parking-brake", "Adjust or replace the parking brake cable", "diy_moderate", [60, 150], JACK, /parking brake|emergency brake(?! assist)/),
  job("drum-brakes", "Replace rear drum brake shoes or adjuster", "diy_moderate", [60, 150], JACK, /brake drum|drum brake|rear drums?|brake shoe/),
  job("brake-light-switch", "Replace the brake light switch", "diy_easy", [15, 45], HAND, /(brake|stop) ?(light|lamp)\)? switch|brake switch|brake pedal (stop|bumper)|stop lamp switch/),
  job("brake-pads-rotors", "Replace brake pads and rotors", "diy_moderate", [60, 150], JACK, /brake pad|\bpads\b|rotor/),

  // --- Steering ---------------------------------------------------------------------------
  job("steering-damper", "Replace the steering damper and track bar", "diy_moderate", [60, 180], JACK, /steering damper|steering stabili[sz]er|track bar|death wobble/),
  job("steering-coupler", "Replace the steering column coupler", "professional", [60, 180], SHOP, /flexible coupling|coupler|steering (column )?coupling/),
  job("steering-lock", "Replace the electronic steering column lock", "professional", [60, 120], DEALER, /steering (column )?lock/),
  job("steering-shaft", "Replace the steering intermediate shaft", "pro_safety", [60, 150], JACK, /steering.*shaft|intermediate steering shaft/),
  job("power-steering-pump", "Replace the power steering pump", "diy_moderate", [90, 180], JACK, /power steering pump|hydraulic electric power steering/),
  job("power-steering-hose", "Replace a power steering hose", "diy_moderate", [60, 150], JACK, /power steering (line|hose|fluid)/),
  job("tie-rod", "Replace a tie rod end", "diy_moderate", [60, 120], `${JACK}, then an alignment`, /tie rod|drag link/, /rear|wiper/),
  job("steering-rack", "Replace the power steering rack", "pro_safety", [180, 420], `${SHOP}, then an alignment`, /steering (rack|gear|pinion)|rack and pinion|pinion and rack|\bepas\b|\beps\b|\bmdps\b|power steering|steering (assist|torque|motor|module|control|system|column)|torque sensor|steering wheel/, /leather|wrap|peel|stitch|heated|wheel (cover|trim)/),

  // --- Fuel (fuel under pressure is pro_safety) ----------------------------------------------
  job("fuel-pump-relay", "Replace the fuel pump relay or fuse", "diy_easy", [10, 30], HAND, /fuel pump (relay|fuse)/),
  job("high-pressure-fuel", "Replace the high-pressure fuel pump or fuel rail", "pro_safety", [120, 300], SHOP, /high[- ]pressure fuel|\bhpfp\b|fuel rail|high pressure (pump|pipe)/),
  job("fuel-injectors", "Replace fuel injectors", "professional", [90, 300], SHOP, /injector|direct injection|fuel injection/),
  job("purge-valve", "Replace the EVAP purge valve", "diy_easy", [15, 45], HAND, /purge/),
  job("fuel-filler", "Replace the fuel filler neck or EVAP parts", "diy_moderate", [60, 180], JACK, /filler|fill (tube|neck|pipe|system)|\bevap|vapou?r|charcoal|canister|tank vent|fuel cap|gas cap/, /evaporator/),
  job("fuel-pressure-sensor", "Replace the fuel pressure sensor", "diy_moderate", [30, 90], HAND, /fuel pressure sensor/),
  job("fuel-lines", "Replace a leaking fuel line", "pro_safety", [60, 180], SHOP, /fuel (hose|line|pipe|leak)|fuel (supply|delivery|feed|return) (line|pipe|hose|tube)/),
  job("fuel-pump", "Replace the in-tank fuel pump", "professional", [90, 240], SHOP, /fuel pump|fuel (lift|delivery|transfer) pump|lift pump|fuel level sensor|fuel (level )?sender|sending unit|fuel tank|fuel (pump |delivery )?module|fuel gauge/),

  // --- Engine internals (professional) ------------------------------------------------------
  job("oil-dilution", "Software update for fuel-diluted oil", "professional", [60, 120], DEALER, /fuel[- ]diluted|oil dilution|oil contaminated with fuel|fuel in (the )?oil/),
  job("head-gasket", "Replace the head gasket or cylinder head", "professional", [480, 1200], SHOP, /head gasket|cylinder head|coolant intrusion|coolant leaks? into/, /^spark plug/),
  job("oil-control-solenoid", "Replace the oil control solenoid", "diy_moderate", [30, 90], HAND, /oil control (solenoid|valve|spool)|vvt solenoid|vtc solenoid/),
  job("lifters", "Replace collapsed valve lifters", "professional", [600, 1500], SHOP, /lifter|cylinder deactivation|active fuel management|\bafm\b|\bdod\b|rocker arm/),
  job("engine-bearings", "Replace the engine (bearing failure)", "professional", [900, 2400], SHOP, /bearing|connecting rod|crankshaft|short block|long block|engine block|engine internals|seize|engine replacement/, /wheel|carrier|crankshaft position|crankshaft sensor|support/),
  job("piston-rings", "Repair oil burning (piston rings)", "professional", [900, 2400], SHOP, /piston|\brings\b|oil consumption|burns oil/, /caliper/),
  job("timing-chain", "Replace the timing chain or belt", "professional", [360, 900], SHOP, /timing (chain|belt|cover)|chain tensioner|balance shaft/),
  job("cam-phaser", "Replace the cam phasers (variable valve timing)", "professional", [300, 720], SHOP, /phaser|\bvct\b|\bvvt|\bvtc\b|variable valve|camshaft gear|cam carrier|camshaft|vanos/, /position|sensor/),
  job("trans-cooler-line", "Replace a transmission cooler line", "diy_moderate", [60, 150], JACK, /(transmission|fluid) (oil )?cooler|cooler (line|hose)/),
  job("oil-cooler", "Replace the oil cooler or oil filter housing", "diy_moderate", [120, 300], JACK, /oil cooler|oil filter (housing|adapter)/),
  job("oil-pan", "Fix an oil leak (oil pan or valve cover gasket)", "diy_moderate", [60, 300], JACK, /oil pan|oil leak|rear main seal|valve cover/),
  job("oil-pump", "Replace the engine oil pump", "professional", [300, 720], SHOP, /oil pump/, /transmission/),
  job("engine-mount", "Replace an engine or transmission mount", "diy_moderate", [60, 180], JACK, /engine (and \w+ )?mounts?|motor mount|transmission mount/),
  job("turbo", "Replace the turbocharger", "professional", [300, 720], SHOP, /turbocharger|wastegate|supercharger|turbo (oil|line|pipe|hose|boost)|charge air cooler|intercooler/, /spark plug|radiator/),
  job("drive-belt", "Replace the serpentine belt, tensioner or idler", "diy_easy", [20, 60], HAND, /serpentine|drive belt|belt tensioner|idler pulley|accessory belt/),
  job("pcv", "Replace the PCV valve", "diy_easy", [15, 45], HAND, /\bpcv\b|crankcase vent|oil separator/),

  // --- Cooling -----------------------------------------------------------------------------
  job("water-pump", "Replace the water pump", "diy_moderate", [120, 300], JACK, /water pump|coolant pump/),
  job("thermostat", "Replace the thermostat or thermostat housing", "diy_moderate", [60, 150], HAND, /thermostat|thermo control|thermal control valve|coolant (outlet|housing|crossover|flow|bypass|control)|bypass (valve|joint)/),
  job("radiator", "Replace the radiator", "diy_moderate", [90, 180], JACK, /radiator/, /fan/),
  job("cooling-fan", "Replace the cooling fan", "diy_moderate", [60, 150], JACK, /cooling fan|radiator fan|fan motor|fan module/),
  job("heater-core", "Replace the heater core", "professional", [300, 720], SHOP, /heater core/),
  job("coolant-leak", "Find and fix a coolant leak", "diy_moderate", [30, 180], `${HAND}, cooling system pressure tester`, /coolant|heater hose|cooling system/),

  // --- Ignition, sensors, charging ------------------------------------------------------------
  job("spark-plugs-coils", "Replace spark plugs and ignition coils", "diy_moderate", [30, 180], HAND, /spark plug|ignition coil|coil pack|misfire/),
  job("crank-sensor", "Replace the crankshaft or camshaft position sensor", "diy_moderate", [30, 90], HAND, /(crankshaft|camshaft|crank|cam) (position )?sensor/),
  job("accelerator-pedal", "Replace the accelerator pedal sensor", "diy_easy", [20, 60], HAND, /accelerator|pedal (position )?sensor|\bapp sensor/),
  job("throttle-body", "Clean or replace the throttle body", "diy_moderate", [30, 90], `${HAND}, idle relearn`, /throttle/),
  job("o2-maf", "Replace an oxygen, airflow or knock sensor", "diy_easy", [15, 60], `${HAND}, sensor socket`, /oxygen sensor|\bo2\b|mass air ?flow|\bmaf\b|air[- /]fuel ratio|a\/f sensor|knock sensor|map sensor/),
  job("egr", "Clean or replace the EGR valve", "diy_moderate", [60, 180], HAND, /\begr\b|exhaust gas recirculation/),
  job("secondary-air", "Replace the secondary air injection pump or valve", "professional", [120, 300], SHOP, /secondary air/),
  job("diesel-emissions", "Repair the diesel emissions system", "professional", [120, 480], DEALER, /\bdpf\b|particulate|\bdef\b|urea|adblue|\bnox\b|\bscr\b|glow plug|diesel/),
  job("idle-stop", "Diagnose the auto stop-start system", "professional", [60, 180], SCAN, /idle stop|stop[- /]start|auto stop|auto start-stop/),
  job("starter", "Replace the starter motor", "diy_moderate", [60, 180], JACK, /starter/),
  job("alternator", "Replace the alternator", "diy_moderate", [60, 180], HAND, /alternator|generator(?! control)|charging|electrical load detector/),
  job("battery-drain", "Find a battery drain", "professional", [60, 240], `${SCAN}, multimeter`, /parasitic|battery drain|drains? the battery/),
  job("battery-cables", "Clean or replace battery cables and grounds", "diy_easy", [20, 60], HAND, /battery (cable|terminal|clamp|connection)|(negative|positive) battery|ground (connection|strap|wire|cable)s?|body ground/),
  job("battery-sensor", "Replace the battery sensor", "diy_easy", [15, 45], HAND, /battery (sensor|monitor)|current sensor/),
  job("battery", "Replace the 12-volt battery", "diy_easy", [15, 45], HAND, /battery/, /control module|gps|garmin|portable/),
  job("ecu-software", "Engine computer software update or replacement", "professional", [60, 180], DEALER, /(engine|powertrain) control (module|unit|software|programming)|\becm\b|\bpcm\b|\becu\b|engine management|engine computer|cylinder management calibration/, /transmission|skid control/),

  // --- Transmission and drivetrain ------------------------------------------------------------
  job("shift-cable-bushing", "Replace the shift cable bushing", "diy_easy", [20, 60], HAND, /cable bushing|shift(er)? bushing/),
  job("shift-cable", "Replace the shift cable", "diy_moderate", [60, 150], JACK, /shift(er)? cable|shift linkage/, /manual/),
  job("clutch-hydraulics", "Replace the clutch master or slave cylinder", "diy_moderate", [60, 180], `${JACK}, clutch bleeding`, /clutch (master|slave|line)|slave cylinder/),
  job("dual-clutch", "Repair the dual-clutch transmission (clutch pack or control unit)", "professional", [360, 720], DEALER, /dual[- ]clutch|\bdct\b|\bdsg\b|mechatronic|powershift|\bdps6\b/),
  job("torque-converter", "Replace the torque converter", "professional", [360, 720], SHOP, /torque converter/),
  job("cvt", "Replace or rebuild the CVT", "professional", [480, 1080], SHOP, /\bcvt\b|continuously variable/),
  job("trans-software", "Transmission software update", "professional", [60, 120], DEALER, /(transmission|transaxle).*(software|calibration|programming|reflash)|shift (programming|calibration)|ecm shift|clutch software/),
  job("trans-oil-pump", "Replace the transmission oil pump", "professional", [480, 1080], SHOP, /transmission.*oil pump|electric oil pump/),
  job("trans-valve-body", "Repair the transmission valve body, solenoids or sensors", "professional", [180, 420], SHOP, /valve body|solenoid|lead frame|transmission (control|range|speed|module|position)|\btcm\b|output speed|input speed|range (sensor|switch)|pressure control|wave plate/),
  job("trans-fluid", "Change the transmission fluid", "diy_moderate", [30, 90], JACK, /transmission fluid/),
  job("transfer-case", "Repair the transfer case or power transfer unit", "professional", [240, 600], SHOP, /power transfer unit|\bptu\b|transfer case/),
  job("shifter", "Repair or replace the gear shifter", "professional", [60, 180], SCAN, /shifter|shift (lever|knob|module|interlock|lock|button)|park position|gear selector|gear shift|park (logic|mechanism|lock)/),
  job("manual-clutch", "Replace the clutch", "professional", [360, 720], SHOP, /clutch|flywheel|synchroni[sz]er|manual transmission/, /compressor|\ba\/?c\b/),
  job("awd-coupling", "Repair the AWD or 4WD system", "professional", [120, 480], SHOP, /\bawd\b|\b4wd\b|four[- ]wheel drive|all[- ]wheel drive|axle disconnect|wheel end actuator|differential|rear drive unit|coupling/),
  job("transmission", "Rebuild or replace the transmission", "professional", [600, 1440], SHOP, /transmission|transaxle|gearbox|[0-9]+-speed|\bautomatic\b(?! (high|head|light|lamp|climate|temperature|emergency|braking|door|liftgate|wiper|seat|park))/, /wiper|braking|radar|cruise|camera|hitch/),
  job("driveshaft", "Replace the driveshaft or universal joints", "diy_moderate", [60, 180], JACK, /driveshaft|drive shaft|propeller shaft|u-?joint|universal joint|carrier bearing/),
  job("cv-axle", "Replace a CV axle", "diy_moderate", [60, 180], JACK, /half ?shaft|\bcv\b|axle shaft|drive axle|front axle|intermediate shaft/),
  job("wheel-bearing", "Replace a wheel bearing or hub", "diy_moderate", [60, 180], `${JACK}, possibly a press`, /wheel bearing|hub (bearing|assembly|fastener)|wheel hub/),

  // --- Suspension, frame, wheels ----------------------------------------------------------------
  job("frame-rust", "Repair frame, subframe or structural rust", "pro_safety", [240, 1440], "body shop with welding", /\bframe\b|subframe|crossmember|rust|corrosion|spot weld|\bweld|structur|unibody|floor pan|rocker panel|body mount|axle beam/, /seat|control|module|door frame|window frame|license/),
  job("sway-bar-link", "Replace a sway bar link", "diy_easy", [30, 60], JACK, /sway bar|stabili[sz]er (bar|link)|end link/),
  job("control-arm", "Replace a control arm, link or bushing", "diy_moderate", [60, 180], `${JACK}, then an alignment`, /control arm|toe link|trailing arm|suspension (arm|link)|lateral link|lower link|upper link|rear link|bushing|ball joint|rear tie rod|knuckle|spindle|camber/, /wiper|shifter|pedal|cable/),
  job("struts-shocks", "Replace struts or shocks", "diy_moderate", [90, 240], `${JACK}, then an alignment`, /strut|shock|damper/, /hood|liftgate|tailgate|hatch|trunk|back door|steering/),
  job("coil-spring", "Replace a coil spring", "professional", [90, 240], `${SHOP}, spring compressor`, /coil spring/),
  job("leaf-spring", "Replace a leaf spring", "professional", [120, 300], SHOP, /leaf spring|spring hanger|shackle/),
  job("air-suspension", "Repair the air suspension", "professional", [120, 360], SHOP, /air spring|air suspension|air ride|air strut|leveling/),
  job("rear-axle", "Repair the rear axle", "professional", [120, 360], SHOP, /rear axle|axle cross pin|axle shaft/),
  job("alignment", "Wheel alignment and suspension check", "professional", [30, 90], "alignment rack", /alignment|suspension/),
  job("lug-nuts", "Replace swollen lug nuts or wheel studs", "diy_easy", [15, 45], HAND, /lug nut|wheel stud/),
  job("tpms", "Replace a tire pressure sensor", "professional", [30, 90], "tire shop", /\btpms\b|tire pressure/, /label|manual/),
  job("tires", "Replace the tires", "professional", [30, 60], "tire shop", /\btires?\b|tyre/, /label|placard/),
  job("wheels", "Replace a damaged wheel", "diy_easy", [15, 30], HAND, /\bwheels?\b|wheel rim/, /seal|well|house|steering/),

  // --- Lighting -------------------------------------------------------------------------------
  job("headlight-ballast", "Replace the HID headlight ballast", "diy_moderate", [30, 120], HAND, /ballast/),
  job("headlight-bulb", "Replace a headlight bulb", "diy_easy", [10, 45], HAND, /(head ?lamp|head ?light|low beam|high beam|\bhid\b|xenon|fog).*bulb/),
  job("lamp-wiring", "Repair a melted lamp connector or socket", "diy_moderate", [30, 120], `${HAND}, crimp connectors`, /(lamp|light|beam|bulb).*(connector|socket|wiring|harness|pigtail)|(connector|socket).*(lamp|light|bulb)/),
  job("tail-lamp", "Replace or reseal a tail lamp or brake lamp", "diy_easy", [15, 60], HAND, /tail ?(lamp|light)|rear (combination )?lamp|brake (lamp|light)|stop lamp|chmsl|high[- ]mount|turn signal|marker|license (plate )?lamp|reverse (lamp|light)s?|back-?up (lamp|light)s?|\bbulbs?\b|led board/, /switch|camera/),
  job("horn", "Replace the horn or horn relay", "diy_easy", [20, 60], HAND, /\bhorns?\b/, /pad|yoke|steering|airbag/),
  job("lighting-switch", "Replace the headlight or turn signal switch", "diy_moderate", [30, 90], HAND, /headlight switch|multifunction|turn signal switch|combination switch|light switch|dimmer|auto switch|hazard (warning )?switch/, /camera|radar/),
  job("headlight-assembly", "Replace the headlight assembly", "diy_moderate", [30, 180], HAND, /head ?lamp|head ?light|projector|reflector|daytime running|\bdrl\b|low beam|high beam/),
  job("interior-lights", "Repair interior lights", "diy_easy", [10, 45], HAND, /dome|interior (light|lamp)|map light|overhead console|courtesy|illumination/),

  // --- Driver assistance, keys, screens -----------------------------------------------------------
  job("rear-camera", "Repair the backup camera", "diy_moderate", [30, 120], HAND, /rear ?view camera|backup camera|back-up camera|rear camera|reverse camera|camera (software|cable)/),
  job("adas-calibration", "Repair or recalibrate driver-assist sensors", "professional", [60, 180], "dealer or ADAS calibration shop", /camera|radar|collision|emergency braking|lane (keep|depart)|adaptive cruise|sensing|driver assist|blind spot|parking (sensor|assist)|pre-?collision|eyesight|steering angle sensor|lane tracing|blind zone|ready alert/),
  job("ignition-switch", "Repair the ignition switch or keyless start", "professional", [60, 180], DEALER, /ignition (switch|lock|cylinder|node|key)|wireless ignition|keyless|push[- ]button|immobili[sz]er|passlock|theft[- ]deterrent|key fob|smart key|start button|ignition and shift/),
  job("instrument-cluster", "Repair or replace the instrument cluster", "professional", [60, 180], DEALER, /instrument (cluster|panel cluster)|gauge cluster|combination meter|speedometer|\bcluster\b|odometer|gauges?\b|gear position indicator/),
  job("infotainment", "Repair the radio or infotainment system", "professional", [30, 120], DEALER, /radio|infotainment|head unit|display|navigation|touch ?screen|\bsync\b|uconnect|bluetooth|audio|speaker|telematics|onstar|antenna/, /paint/),
  job("fuse-relay", "Replace a fuse or relay", "diy_easy", [5, 30], HAND, /\bfuses?\b|\brelays?\b|fuse plate/),

  // --- Body, glass, doors ---------------------------------------------------------------------
  job("hood-latch", "Replace the hood latch", "diy_moderate", [30, 90], HAND, /hood (latch|release|striker)|secondary (hood )?latch/),
  job("sliding-door", "Repair the power sliding door", "professional", [60, 240], SHOP, /sliding door/),
  job("power-liftgate", "Repair the power liftgate", "professional", [60, 180], SCAN, /power (liftgate|back door|tailgate|hatch)|liftgate (module|motor|control|pinch)/),
  job("lift-supports", "Replace liftgate, hood or trunk struts", "diy_easy", [15, 30], HAND, /(liftgate|tailgate|hatch|hood|trunk|deck ?lid).*(strut|support|gas spring|stay)/),
  job("door-lock-actuator", "Replace a door lock actuator", "diy_moderate", [60, 150], TRIM, /lock actuator|door lock|power lock|central lock|child (safety )?lock/),
  job("door-latch", "Replace a door latch", "diy_moderate", [60, 150], TRIM, /latch|ajar|door check|door striker/),
  job("door-handle", "Replace a door handle", "diy_moderate", [30, 120], TRIM, /handle/),
  job("window-regulator", "Replace a window regulator, motor or switch", "diy_moderate", [60, 150], TRIM, /window (regulator|motor|switch|track)|regulator|power window/),
  job("tailgate", "Repair the tailgate or liftgate", "diy_moderate", [30, 120], HAND, /tailgate|liftgate|hatch|trunk|deck ?lid/, /glass|seal/),
  job("sunroof", "Repair the sunroof", "professional", [60, 240], SHOP, /sunroof|moon ?roof|panoramic|roof glass|vista roof|sky ?slider|power roof/),
  job("wiper-linkage", "Replace the wiper linkage or motor", "diy_moderate", [60, 120], HAND, /wiper/),
  job("washer", "Repair the windshield washer", "diy_easy", [15, 60], HAND, /washer/),
  job("sun-visor", "Replace a sun visor", "diy_easy", [10, 30], HAND, /visor/),
  job("mirrors", "Replace a side mirror or mirror glass", "diy_easy", [30, 60], TRIM, /mirror/),
  job("windshield", "Replace the windshield", "professional", [60, 120], "auto glass shop", /windshield|windscreen|front glass/),
  job("glass", "Replace a window or rear glass", "professional", [60, 180], "auto glass shop", /glass|window|defrost(er)? grid/),
  job("exhaust-fumes", "Find and seal an exhaust fume leak into the cabin", "professional", [60, 300], SHOP, /exhaust (fumes|odou?r)|fumes|sulfur|carbon monoxide|exhaust.*(cabin|seal)/),
  job("water-leak", "Find and seal a water leak", "diy_moderate", [30, 180], HAND, /water leak|seals?\b|sealer|drain (tube|hose)|weather ?strip|body plug|cowl/),
  job("dash-pad", "Replace the dashboard pad", "professional", [240, 600], SHOP, /dash ?board|dash pad|top pad|instrument panel/),
  job("seats", "Repair a seat frame, track or heater", "diy_moderate", [60, 180], `${HAND}, disconnect the battery first`, /seat|lumbar|recliner/),
  job("trim", "Refit or replace interior or exterior trim", "diy_easy", [15, 60], TRIM, /trim|pillar|molding|moulding|cladding|emblem|garnish|headliner|console|carpet|roof rail|cover/),
  job("paint", "Repaint peeling paint or clear coat", "professional", [480, 2400], "body shop", /paint|clear ?coat/),
  job("body-panels", "Repair a bumper or body panel", "professional", [120, 480], "body shop", /bumper|fender|body panel|quarter panel|grille|splash shield|heat shield|underbody/),

  // --- Heating and air conditioning -----------------------------------------------------------
  job("ac-system", "Repair the AC compressor, condenser or lines", "professional", [120, 300], "AC shop (refrigerant certification required)", /\ba\/?c\b|air condition|compressor|condenser|evaporator|refrigerant/),
  job("blower", "Replace the blower motor or resistor", "diy_easy", [20, 60], HAND, /blower|resistor/),
  job("blend-door", "Replace a blend door actuator", "diy_moderate", [30, 120], HAND, /blend door|mode door|hvac actuator|temperature actuator/),
  job("climate-control", "Repair the heater or climate control", "professional", [60, 240], SHOP, /climate|hvac|heater|defrost|ventilation/),

  // --- Exhaust --------------------------------------------------------------------------------
  job("catalytic-converter", "Replace the catalytic converter", "professional", [60, 240], SHOP, /catalytic|\bcat\b/),
  job("exhaust", "Repair an exhaust leak", "diy_moderate", [60, 180], JACK, /exhaust|muffler|manifold|flex pipe|resonator|heat exchanger/),

  // --- Last resort: vague electrical and engine problems ---------------------------------------------
  job("body-control", "Body control module repair or programming", "professional", [60, 180], DEALER, /body control|\bbcm\b|central timer|\bctm\b|gateway|can bus|control modules?|module (software|programming)|software|electronic control|electronic module/),
  job("wiring", "Trace and repair a wiring fault", "professional", [60, 480], `${SCAN}, wiring diagrams`, /wiring|harness|connector|wires?\b|electrical|short circuit|electronics/),
  job("engine-diagnosis", "Diagnose stalling or power loss", "professional", [60, 180], SCAN, /stall|power loss|loses power|unintended acceleration|engine|power ?train|drivetrain|cruise control|speed control|fuel system/),
];

const BY_SLUG = new Map(JOBS.map((j) => [j.slug, j]));
if (BY_SLUG.size !== JOBS.length) throw new Error("jobs.ts: two jobs share a slug");

export const jobBySlug = (slug: string) => BY_SLUG.get(slug);

// Matches on the part name only. The issue title was tried as a fallback and gave more wrong
// matches than right ones, so a part name nothing recognises simply gets no rating.
export function matchJob(partName: string): Job | undefined {
  const part = partName.toLowerCase();
  return JOBS.find((j) => j.match.test(part) && !j.not?.test(part));
}

// The labels shown on the site live in lib/library.ts (DIFFICULTY_LABEL).
