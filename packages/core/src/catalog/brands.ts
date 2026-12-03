import { vehicleTypes, type VehicleType } from "../schemas";
import { partGroups, type CatalogBrand, type PartGroup } from "./types";

/*
 * Brands across the RC hobby: who makes whole rigs, and who makes which
 * kinds of part. This list is the single source for every brand suggestion
 * in the app.
 *
 * It was compiled in December 2026 from the brand lists of the large hobby
 * retailers and from community round-ups, across cars, trucks, crawlers,
 * drones, planes, helicopters and boats. It covers the popular names, not
 * every maker there is, and it will need additions as the hobby moves.
 *
 * To add a brand, add one line:
 *
 *   b("Name as the brand writes it", "what rigs it sells", "what parts it sells", ["other spellings"])
 *
 * The second and third arguments are space-separated words from the rig
 * types and part groups. Leave one as "" if it does not apply. A misspelt
 * word is caught by the tests. Put the line in the section it belongs to:
 * each section says which kinds of rig its brands are offered for first.
 * Keep each section in alphabetical order.
 */

function words<T extends string>(list: string, allowed: readonly T[]): T[] {
  return list
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      if (!allowed.includes(word as T)) {
        throw new Error(`Unknown word "${word}" in the brand catalog.`);
      }
      return word as T;
    });
}

function b(
  name: string,
  makes: string,
  parts: string,
  aliases: string[] = [],
): CatalogBrand {
  const made = words<VehicleType>(makes, vehicleTypes);
  return {
    name,
    aliases,
    makes: made,
    parts: words<PartGroup>(parts, partGroups),
    usedOn: made,
  };
}

/**
 * Marks a section of brands with the kinds of rig their parts go on, so a
 * truck is offered truck ESC brands before drone ones.
 */
function usedOn(types: string, section: CatalogBrand[]): CatalogBrand[] {
  const sectionTypes = words<VehicleType>(types, vehicleTypes);
  return section.map((brand) => ({
    ...brand,
    usedOn: [...new Set([...sectionTypes, ...brand.makes])],
  }));
}

export const brands: readonly CatalogBrand[] = [
  // ── Cars and trucks ──
  ...usedOn("car truck crawler", [
    b("3Racing", "car", "chassis suspension", ["Sakura"]),
    b("Arrma", "car truck", "body tires wheels chassis suspension drivetrain", [
      "ARRMA",
    ]),
    b("Awesomatix", "car", "chassis suspension"),
    b("Carisma", "car truck crawler", "body"),
    b("CEN Racing", "truck", "", ["CEN"]),
    b("ECX", "car truck", ""),
    b("FTX", "car truck crawler", ""),
    b("HB Racing", "car truck", "chassis suspension", ["Hot Bodies", "HB"]),
    b("Hobao", "car truck", ""),
    b("HPI Racing", "car truck", "body wheels tires", ["HPI"]),
    b("Infinity", "car", ""),
    b("Kyosho", "car truck boat helicopter plane", "body chassis", [
      "Mini-Z",
      "Mini Z",
    ]),
    b(
      "Losi",
      "car truck crawler",
      "body tires wheels chassis suspension drivetrain",
      ["Team Losi"],
    ),
    b("Maverick", "car truck", ""),
    b("MJX", "car truck", "", ["MJX Hyper Go", "Hyper Go"]),
    b("MST", "car crawler", "chassis body", ["Max Speed Technology"]),
    b("Mugen Seiki", "car truck", "chassis suspension", ["Mugen"]),
    b("Overdose", "car", "chassis wheels", ["OD"]),
    b("Primal RC", "truck", "", ["Primal"]),
    b("Redcat", "car truck crawler", "", ["Redcat Racing"]),
    b("Reve D", "car", "chassis suspension servo gyro"),
    b("Rlaarlo", "car truck", ""),
    b("Schumacher", "car truck", "tires chassis"),
    b("Serpent", "car truck", "chassis"),
    b("Tamiya", "car truck crawler", "body chassis motor"),
    b("Team Associated", "car truck", "body chassis suspension drivetrain", [
      "AE",
      "Associated",
      "Team AE",
    ]),
    b("Team Corally", "car truck", "motor esc battery", ["Corally"]),
    b("Tekno RC", "car truck", "chassis suspension drivetrain", ["Tekno"]),
    b("TLR", "car truck", "chassis suspension drivetrain", [
      "Team Losi Racing",
    ]),
    b(
      "Traxxas",
      "car truck crawler boat",
      "esc motor servo radio receiver battery body tires wheels chassis suspension drivetrain lights winch",
      ["TRX"],
    ),
    b("WLtoys", "car truck helicopter boat", "", ["WL Toys"]),
    b("XRAY", "car truck", "chassis suspension", ["Team XRAY"]),
    b("Yokomo", "car truck", "chassis suspension motor esc", ["Team Yokomo"]),
  ]),

  // ── Crawlers and scale trucks ──
  ...usedOn("crawler truck car", [
    b(
      "Axial",
      "crawler truck",
      "body tires wheels chassis suspension drivetrain",
      ["Axial Racing"],
    ),
    b("Cross RC", "crawler truck", "chassis", ["CrossRC"]),
    b("Eazy RC", "crawler", "", ["EazyRC"]),
    b("Element RC", "crawler", "chassis suspension drivetrain", [
      "Element",
      "Enduro",
    ]),
    b("FMS", "crawler plane", "body", ["FMS Model", "FMS Hobby"]),
    b("Gmade", "crawler", "suspension chassis tires"),
    b("HobbyPlus", "crawler", "", ["Hobby Plus"]),
    b("Orlandoo Hunter", "crawler", "", ["Orlandoo"]),
    b("Panda Hobby", "crawler", "", ["Panda"]),
    b(
      "RC4WD",
      "crawler truck",
      "tires wheels body chassis drivetrain winch lights",
      ["RC4WD Trail Finder"],
    ),
    b("RGT", "crawler truck", ""),
    b("Vanquish Products", "crawler", "wheels chassis drivetrain suspension", [
      "Vanquish",
      "VP",
      "VRD",
    ]),
  ]),

  // ── Speed controllers and motors ──
  ...usedOn("car truck crawler boat plane helicopter", [
    b("Castle Creations", "", "esc motor", ["Castle", "Mamba", "Castle Mamba"]),
    b("Dynamite", "", "motor esc battery", ["Fuze"]),
    b("EcoPower", "", "servo battery motor esc", ["Eco Power"]),
    b("Fantom", "", "motor esc", ["Fantom Racing"]),
    b("FuriTek", "", "esc motor chassis", ["Furitek"]),
    b("GoolRC", "", "motor esc servo"),
    b("Hobbywing", "", "esc motor", [
      "HobbyWing",
      "HW",
      "Hobby Wing",
      "XeRun",
      "EzRun",
      "QuicRun",
      "SeaKing",
    ]),
    b("Holmes Hobbies", "", "motor esc servo", ["Holmes", "HH"]),
    b("Leopard", "", "motor", ["Leopard Hobby"]),
    b("LRP", "", "esc motor battery engine"),
    b("Maclan", "", "esc motor battery", ["Maclan Racing"]),
    b("Muchmore", "", "esc motor battery", ["Muchmore Racing", "Much More"]),
    b("Neu Motors", "", "motor", ["Neu", "Neu-Castle"]),
    b("Novak", "", "esc motor"),
    b("Reedy", "", "motor esc battery servo"),
    b("REDS Racing", "", "engine esc motor servo", ["REDS"]),
    b("SkyRC", "", "esc motor", ["Sky RC", "Toro"]),
    b("Speed Passion", "", "esc motor"),
    b("Spektrum", "", "radio receiver esc motor servo battery gyro", [
      "Spectrum",
      "Firma",
      "Spektrum Firma",
      "SPM",
    ]),
    b("Surpass Hobby", "", "motor esc", ["Surpass", "Rocket"]),
    b("Team Orion", "", "motor esc battery engine", ["Orion"]),
    b("Tekin", "", "esc motor", ["Team Tekin"]),
    b("Tenshock", "", "motor"),
    b("TP Power", "", "motor", ["TP"]),
    b("Trinity", "", "motor esc battery", ["Team Trinity"]),
    b("ZTW", "", "esc", ["ZTW Seal", "ZTW Mantis"]),
  ]),

  // ── Nitro, gas and turbine engines ──
  ...usedOn("car truck plane helicopter boat", [
    b("Alpha Plus", "", "engine", ["Alpha"]),
    b("Desert Aircraft", "", "engine", ["DA"]),
    b("DLE", "", "engine", ["DLE Engines"]),
    b("Evolution", "", "engine", ["Evolution Engines"]),
    b("JetCat", "", "engine", ["Jet Cat"]),
    b("KingTech", "", "engine", ["King Tech"]),
    b("Novarossi", "", "engine", ["Nova"]),
    b("O.S. Engines", "", "engine", ["OS", "O.S.", "OS Engines", "OS Max"]),
    b("RCGF", "", "engine", ["Stinger", "RCGF Stinger"]),
    b("Saito", "", "engine"),
    b("Swiwin", "", "engine"),
    b("Werks", "", "engine", ["Werks Racing"]),
    b("Xicoy", "", "engine"),
    b("Zenoah", "", "engine"),
  ]),

  // ── Radios and receivers ──
  ...usedOn("car truck crawler boat plane helicopter drone", [
    b("DumboRC", "", "radio receiver", ["Dumbo RC"]),
    b("FlySky", "", "radio receiver", ["Fly Sky", "Flysky Noble", "FS"]),
    b("FrSky", "", "radio receiver", ["Fr Sky", "Taranis"]),
    b("Futaba", "", "radio receiver servo gyro"),
    b("Graupner", "boat", "radio receiver props"),
    b("ImmersionRC", "", "vtx receiver antenna", ["Immersion RC", "Ghost"]),
    b("Jeti", "", "radio receiver esc", ["Jeti Duplex", "Jeti Model"]),
    b("JR", "helicopter", "radio receiver servo", ["JR Propo"]),
    b("Jumper", "", "radio", ["Jumper RC"]),
    b("KO Propo", "", "radio receiver servo", ["KO"]),
    b("Lemon RX", "", "receiver gyro", ["Lemon"]),
    b("PowerBox", "", "receiver gyro radio", ["PowerBox Systems", "iGyro"]),
    b("RadioLink", "", "radio receiver flight-controller gps", ["Radiolink"]),
    b("RadioMaster", "", "radio receiver", ["Radio Master", "RM"]),
    b("Sanwa", "", "radio receiver servo", ["Airtronics"]),
    b("TBS", "drone", "radio receiver vtx frame antenna", [
      "Team BlackSheep",
      "Team Black Sheep",
      "Crossfire",
      "Tracer",
    ]),
  ]),

  // ── Servos ──
  ...usedOn("car truck crawler boat plane helicopter", [
    b("AGFRC", "", "servo", ["AGF"]),
    b("BK Servo", "", "servo", ["BK"]),
    b("GDW", "", "servo"),
    b("Highest", "", "servo"),
    b("Hitec", "", "servo radio", ["Hitec RCD"]),
    b("JX Servo", "", "servo", ["JX"]),
    b("KST", "", "servo"),
    b("MKS", "", "servo", ["MKS Servos"]),
    b("NSDRC", "", "servo", ["NSD"]),
    b("Power HD", "", "servo", ["PowerHD"]),
    b("ProModeler", "", "servo", ["Pro Modeler"]),
    b("ProTek RC", "", "servo battery", ["ProTek", "Protek"]),
    b("Reefs RC", "", "servo winch", ["Reefs"]),
    b("Savox", "", "servo", ["Savöx"]),
    b("Theta", "", "servo"),
    b("Torq", "", "servo"),
    b("Xpert", "", "servo", ["Xpert RC"]),
  ]),

  // ── Batteries ──
  ...usedOn("car truck crawler boat plane helicopter drone", [
    b("Admiral", "", "battery receiver motor"),
    b("Auline", "", "battery"),
    b("Bonka", "", "battery"),
    b("CNHL", "", "battery", ["China Hobby Line"]),
    b("Common Sense RC", "", "battery", ["CSRC", "Lectron Pro"]),
    b("Dinogy", "", "battery"),
    b("Gens Ace", "", "battery", ["Gens", "GensAce"]),
    b("GNB", "", "battery", ["Gaoneng"]),
    b("HRB", "", "battery"),
    b("Intellect", "", "battery"),
    b("Liperior", "", "battery"),
    b("MaxAmps", "", "battery", ["Max Amps"]),
    b("Molicel", "", "battery"),
    b("Onyx", "", "battery"),
    b("Ovonic", "", "battery"),
    b("Powerhobby", "", "battery servo motor tires", ["Power Hobby"]),
    b("Pulse", "", "battery", ["Pulse Ultra"]),
    b("Roaring Top", "", "battery"),
    b("SMC", "", "battery", ["SMC Racing"]),
    b("Sunpadow", "", "battery"),
    b("Tattu", "", "battery", ["Tattu R-Line"]),
    b("Thunder Power", "", "battery", ["TP RC"]),
    b("Turnigy", "", "battery esc motor radio servo", [
      "HobbyKing",
      "Hobby King",
    ]),
    b("Venom", "", "battery", ["Venom Power"]),
    b("Zeee", "", "battery"),
  ]),

  // ── Tires, wheels and bodies ──
  ...usedOn("car truck crawler", [
    b("AKA", "", "tires wheels", ["AKA Racing"]),
    b("Bittydesign", "", "body", ["Bitty Design"]),
    b("BSR", "", "tires", ["BSR Racing"]),
    b("Contact RC", "", "tires wheels", ["Contact"]),
    b("DE Racing", "", "wheels chassis"),
    b("Duratrax", "", "tires wheels", ["DuraTrax"]),
    b("GRP", "", "tires", ["GRP Tyres"]),
    b("JConcepts", "", "tires wheels body suspension", ["J Concepts", "JC"]),
    b("Jetko", "", "tires wheels"),
    b("Killerbody", "", "body lights", ["Killer Body"]),
    b("Leadfinger", "", "body", ["Leadfinger Racing"]),
    b("Louise RC", "", "tires wheels", ["Louise"]),
    b("McAllister", "", "body", ["McAllister Racing"]),
    b("Method RC", "", "wheels", ["Method"]),
    b("Phat Bodies", "", "body"),
    b("Pro-Line", "", "tires wheels body suspension", [
      "Proline",
      "Pro Line",
      "Pro-Line Racing",
    ]),
    b("Protoform", "", "body", ["PROTOform", "Proto Form"]),
    b("Raw Speed", "", "tires", ["Raw Speed RC"]),
    b("Ride", "", "tires wheels"),
    b("Sorex", "", "tires"),
    b("Sweep", "", "tires wheels", ["Sweep Racing"]),
  ]),

  // ── Upgrade and hop-up parts ──
  ...usedOn("car truck crawler", [
    b("1UP Racing", "", "hardware", ["1UP"]),
    b("Avid RC", "", "hardware drivetrain", ["Avid"]),
    b("Desert Lizard", "", "suspension"),
    b("Exotek", "", "chassis suspension", ["Exotek Racing"]),
    b("Fast Eddy Bearings", "", "hardware", ["FastEddy", "Fast Eddy"]),
    b("GPM Racing", "", "suspension chassis drivetrain", ["GPM"]),
    b("Hot Racing", "", "suspension chassis drivetrain hardware", ["HR"]),
    b("Incision", "", "drivetrain suspension", ["Incision RC"]),
    b("Injora", "", "wheels tires suspension chassis motor servo lights", [
      "INJORA",
    ]),
    b("Integy", "", "suspension chassis hardware"),
    b("Lunsford", "", "hardware suspension", ["Lunsford Racing"]),
    b("M2C Racing", "", "chassis suspension", ["M2C"]),
    b("Meus Racing", "", "chassis suspension motor", ["Meus"]),
    b("MIP", "", "drivetrain", ["Moore's Ideal Products"]),
    b("Robinson Racing", "", "drivetrain", ["RRP", "Robinson"]),
    b("RPM", "", "suspension chassis", ["RPM RC"]),
    b("Samix", "", "chassis suspension drivetrain"),
    b("Schelle", "", "drivetrain hardware", ["Schelle Racing"]),
    b("Scorched RC", "", "chassis drivetrain", ["Scorched"]),
    b("SSD RC", "", "wheels drivetrain chassis", ["SSD"]),
    b("T-Bone Racing", "", "chassis", ["TBR", "T Bone Racing"]),
    b("Treal", "", "chassis suspension wheels drivetrain"),
    b("Vitavon", "", "chassis suspension"),
    b("Yeah Racing", "", "suspension chassis wheels hardware lights winch", [
      "Yeah",
    ]),
  ]),

  // ── Drones: ready-made quads and frames ──
  ...usedOn("drone", [
    b("AOS", "", "frame", ["AOS RC"]),
    b("Armattan", "", "frame"),
    b("Axisflying", "drone", "motor frame", ["Axis Flying"]),
    b("BetaFPV", "drone", "frame motor flight-controller battery radio props", [
      "Beta FPV",
      "Meteor",
      "Pavo",
    ]),
    b("DarwinFPV", "drone", "frame", ["Darwin FPV"]),
    b("Diatone", "drone", "frame flight-controller esc", [
      "Diatone Mamba",
      "Roma",
    ]),
    b("DJI", "drone", "vtx camera radio", ["DJI FPV", "O3", "O4", "Avata"]),
    b("EMAX", "drone", "motor esc servo frame props", ["Emax", "Tinyhawk"]),
    b("Five33", "drone", "frame props", ["Five 33"]),
    b("FlyFishRC", "drone", "frame motor", ["FlyFish RC", "Volador"]),
    b("Flywoo", "drone", "frame motor flight-controller battery"),
    b("GEPRC", "drone", "frame motor flight-controller esc vtx", [
      "GepRC",
      "Cinelog",
      "Mark5",
    ]),
    b("Happymodel", "drone", "frame flight-controller motor receiver", [
      "HappyModel",
      "Mobula",
      "Happy Model",
    ]),
    b("HGLRC", "drone", "frame flight-controller esc motor gps vtx"),
    b("iFlight", "drone", "frame motor flight-controller esc battery", [
      "Nazgul",
      "XING",
      "Chimera",
    ]),
    b("ImpulseRC", "", "frame", ["Impulse RC", "Apex"]),
    b(
      "Lumenier",
      "drone",
      "frame motor esc battery antenna flight-controller",
      ["QAV"],
    ),
    b("NewBeeDrone", "drone", "frame motor flight-controller battery esc", [
      "NBD",
      "New Bee Drone",
    ]),
    b("Pyrodrone", "", "frame", ["Pyro Drone"]),
    b("Rotor Riot", "drone", "frame motor", ["RotorRiot", "Hypetrain"]),
    b("SpeedyBee", "drone", "flight-controller esc frame vtx", [
      "Speedy Bee",
      "Speedybee",
    ]),
    b("Sub250", "drone", "frame motor", ["Sub 250"]),
    b("Tiny Whoop", "drone", "frame props motor", ["TinyWhoop"]),
  ]),

  // ── Drones: motors, electronics, video and props ──
  ...usedOn("drone plane", [
    b("Aikon", "", "esc flight-controller"),
    b("AKK", "", "vtx"),
    b("BrotherHobby", "", "motor", ["Brother Hobby"]),
    b("Caddx", "", "camera vtx", ["CaddxFPV", "Caddx FPV"]),
    b("CubePilot", "", "flight-controller gps", ["Cube Pilot", "Pixhawk"]),
    b("DALProp", "", "props", ["Dalprop", "DAL"]),
    b("Ethix", "", "props battery antenna"),
    b("Fat Shark", "", "vtx camera", ["Fatshark", "FatShark"]),
    b("FETtec", "", "esc flight-controller"),
    b("Flycolor", "", "esc", ["Fly Color"]),
    b("Foxeer", "", "camera vtx motor flight-controller esc frame antenna"),
    b("Gemfan", "", "props"),
    b("GoPro", "", "camera", ["Go Pro"]),
    b("HDZero", "", "vtx camera", ["HD Zero"]),
    b("Holybro", "", "flight-controller esc vtx gps"),
    b("HQProp", "", "props", ["HQ Prop", "HQ", "HQ Props"]),
    b("Insta360", "", "camera", ["Insta 360"]),
    b("JHEMCU", "", "flight-controller esc"),
    b("MAD Components", "", "motor esc props", [
      "MAD",
      "Mad Components",
      "MAD Motor",
      "MAD Motors",
    ]),
    b("Matek", "", "flight-controller gps", ["Mateksys", "Matek Systems"]),
    b("RCinPower", "", "motor", ["RCINPOWER", "RC in Power"]),
    b("RunCam", "", "camera vtx", ["Run Cam"]),
    b("Rush FPV", "", "vtx flight-controller esc antenna", ["RushFPV", "Rush"]),
    b("Spedix", "", "esc"),
    b("T-Motor", "", "motor esc props flight-controller frame", [
      "Tmotor",
      "T Motor",
      "TMotor",
    ]),
    b("TrueRC", "", "antenna", ["True RC"]),
    b("VAS", "", "antenna", ["Video Aerial Systems"]),
    b("Walksnail", "", "vtx camera", ["Walksnail Avatar", "Avatar"]),
    b("XILO", "", "motor flight-controller esc battery"),
  ]),

  // ── Planes ──
  ...usedOn("plane", [
    b("AJ Aircraft", "plane", "", ["AJ"]),
    b("Arrows Hobby", "plane", "", ["Arrows RC", "Arrows"]),
    b("AtomRC", "plane", "", ["Atom RC"]),
    b("Avios", "plane", ""),
    b("Balsa USA", "plane", ""),
    b("Black Horse", "plane", "", ["Black Horse Models"]),
    b("Boomerang", "plane", "", ["Boomerang Jets"]),
    b("CARF", "plane", "", ["CARF-Models", "CARF Models"]),
    b("Carl Goldberg", "plane", "", ["Goldberg"]),
    b("Durafly", "plane", ""),
    b("Dynam", "plane", ""),
    b("E-flite", "plane", "motor esc servo landing-gear", [
      "Eflite",
      "E flite",
      "UMX",
      "E-Flite",
    ]),
    b("Elite Aerosports", "plane", ""),
    b("Extreme Flight", "plane", "motor servo", [
      "EF",
      "Extreme Flight RC",
      "Xpwr",
    ]),
    b("Flex Innovations", "plane", "gyro motor", [
      "Flex",
      "Aura",
      "Premier Aircraft",
    ]),
    b("FlightLine", "plane", "", ["FlightLineRC", "Flight Line"]),
    b("Flite Test", "plane", "motor", ["FT", "FliteTest"]),
    b("Freewing", "plane", "motor landing-gear", ["Freewing Model"]),
    b("Great Planes", "plane", "motor hardware", ["Rimfire"]),
    b("H-King", "plane", "", ["HKing"]),
    b("Hangar 9", "plane", "", ["Hangar9", "H9"]),
    b("Heewing", "plane", "", ["HEE WING", "HeeWing"]),
    b("HobbyZone", "plane", "", ["Hobby Zone"]),
    b("Legacy Aviation", "plane", ""),
    b("Max-Thrust", "plane", "", ["Max Thrust"]),
    b("Multiplex", "plane", "servo radio"),
    b("Old School Model Works", "plane", "", ["OSMW"]),
    b("ParkZone", "plane", "", ["Park Zone"]),
    b("Phoenix Model", "plane", "", ["Phoenix"]),
    b("Pilot-RC", "plane", "", ["Pilot RC"]),
    b("Precision Aerobatics", "plane", "motor", ["PA"]),
    b("RiteWing", "plane", "", ["Ritewing"]),
    b("Seagull Models", "plane", "", ["Seagull"]),
    b("SIG", "plane", "hardware", ["Sig Manufacturing", "SIG Mfg"]),
    b("Skynetic", "plane", ""),
    b("Skywing", "plane", "", ["SkyWing RC", "Sky Wing"]),
    b("SonicModell", "plane", "", ["Sonic Modell"]),
    b("Strix", "plane", "esc"),
    b("Tomahawk Aviation", "plane", "", ["Tomahawk"]),
    b("Top Flite", "plane", "", ["TopFlite"]),
    b("Tower Hobbies", "plane", "", ["Tower"]),
    b("Twisted Hobbys", "plane", "", ["Twisted Hobbies"]),
    b("VolantexRC", "plane boat", "", ["Volantex"]),
    b("XFly", "plane", "", ["XFly-Model", "XFly Model"]),
    b("ZOHD", "plane", ""),
  ]),

  // ── Plane power, props and fittings ──
  ...usedOn("plane", [
    b("Aeronaut", "boat", "props"),
    b("APC", "", "props", ["APC Propellers"]),
    b("AXi", "", "motor", ["AXI"]),
    b("BadAss", "", "motor", ["Bad Ass", "BadAss Power"]),
    b("Biela", "", "props"),
    b("Cobra", "", "motor esc", ["Cobra Motors"]),
    b("Du-Bro", "", "hardware wheels", ["Dubro", "Du Bro"]),
    b("Electron Retracts", "", "landing-gear", ["Electron"]),
    b("Falcon", "", "props", ["Falcon Propellers"]),
    b("Hacker", "", "motor esc", ["Hacker Motor"]),
    b("Hobby Eagle", "", "gyro", ["HobbyEagle"]),
    b("JP Hobby", "", "landing-gear", ["JP"]),
    b("Master Airscrew", "", "props", ["MAS"]),
    b("Mejzlik", "", "props"),
    b("Robart", "", "landing-gear hardware"),
    b("Sullivan", "", "hardware", ["Sullivan Products"]),
    b("SunnySky", "", "motor esc", ["Sunny Sky"]),
    b("Tru-Turn", "", "hardware", ["Tru Turn"]),
    b("Xoar", "", "props"),
  ]),

  // ── Helicopters ──
  ...usedOn("helicopter", [
    b("Align", "helicopter", "servo motor esc gyro blades", [
      "T-Rex",
      "Trex",
      "Align T-Rex",
    ]),
    b("Blade", "helicopter", "blades", ["Blade Helis"]),
    b("Eachine", "helicopter drone", ""),
    b("Flywing", "helicopter", "gyro", ["Fly Wing", "FLYWING"]),
    b("Goosky", "helicopter", "", ["GooSky"]),
    b("Hirobo", "helicopter", ""),
    b("Mikado", "helicopter", "gyro radio", ["Mikado Logo", "VBar", "Logo"]),
    b("Miniature Aircraft", "helicopter", "", ["Whiplash", "MA"]),
    b("OMPHobby", "helicopter plane", "", ["OMP", "OMP Hobby"]),
    b("Oxy Heli", "helicopter", "", ["Oxy"]),
    b("Roban", "helicopter", ""),
    b("SAB", "helicopter", "blades", [
      "SAB Goblin",
      "Goblin",
      "SAB Heli Division",
      "Kraken",
      "RAW",
    ]),
    b("soXos", "helicopter", ""),
    b("Synergy", "helicopter", "", ["Synergy RC"]),
    b("Thunder Tiger", "helicopter boat", "", ["Raptor"]),
    b("Tron", "helicopter", "", ["Tron Helicopters"]),
    b("Vario", "helicopter", "", ["Vario Helicopter"]),
    b("XLPower", "helicopter", "", ["XL Power", "Protos", "Specter"]),
    b("Yu Xiang", "helicopter", "", ["YuXiang", "YXZNRC"]),
  ]),

  // ── Helicopter electronics and blades ──
  ...usedOn("helicopter", [
    b("Azure Power", "", "blades props", ["Azure"]),
    b("Bavarian Demon", "", "gyro"),
    b("BeastX", "", "gyro", ["Microbeast", "Beast X"]),
    b("Edge", "", "blades", ["Edge Blades"]),
    b("EGODRIFT", "", "motor", ["Egodrift", "Tengu"]),
    b("Halo", "", "blades"),
    b("KDE Direct", "", "motor esc", ["KDE"]),
    b("Kontronik", "", "esc motor", ["Kosmik", "Pyro"]),
    b("Lynx Heli", "", "hardware chassis", ["Lynx", "Lynx Heli Innovations"]),
    b("MSH", "", "gyro", ["Brain", "iKon", "MSH Brain"]),
    b("Rail", "", "blades", ["Rail Blades", "RotorTech Rail"]),
    b("RotorTech", "", "blades", ["Rotor Tech"]),
    b("Scorpion", "", "motor esc", ["Scorpion Power", "Tribunus"]),
    b("SpinBlades", "", "blades", ["Spin Blades"]),
    b("Spirit", "", "gyro", ["Spirit System", "Spirit FBL"]),
    b("Switch Blades", "", "blades", ["Switch"]),
    b("Xnova", "", "motor", ["X-Nova", "XNOVA"]),
    b("YGE", "", "esc"),
    b("Zeal", "", "blades"),
  ]),

  // ── Boats ──
  ...usedOn("boat", [
    b("Aquacraft", "boat", "", ["AquaCraft"]),
    b("Atomik", "boat", "", ["Atomik RC"]),
    b("Billing Boats", "boat", "", ["Billing"]),
    b("Bonzi", "boat", "", ["Bonzi Sports"]),
    b("Dumas", "boat", "props hardware"),
    b("Feilun", "boat", "", ["FeiLun"]),
    b("Insane Boats", "boat", "", ["Insane"]),
    b("Joysway", "boat", "", ["DragonForce", "Dragon Force", "DF65", "DF95"]),
    b("Krick", "boat", ""),
    b("MHZ", "boat", "hull", ["MHZ Powerboats"]),
    b("Oxidean Marine", "boat", "", ["Oxidean"]),
    b("Pro Boat", "boat", "hull props", ["ProBoat", "Proboat"]),
    b("TFL Hobby", "boat", "hull hardware props", ["TFL", "TFL Racing"]),
    b("UDI RC", "boat", "", ["UDIRC", "UDI"]),
    b("Zonda", "boat", ""),
  ]),

  // ── Boat power and running gear ──
  ...usedOn("boat", [
    b("ABC Props", "", "props", ["ABC"]),
    b("Etti", "", "esc motor", ["ETTI"]),
    b("Grimracer", "", "props hardware", ["Grim Racer"]),
    b("Lehner", "", "motor", ["Lehner Motoren", "LMT"]),
    b("Octura", "", "props hardware", ["Octura Models"]),
    b("Offshore Electrics", "", "hardware motor esc props", ["OSE"]),
    b("Prather", "", "props", ["Prather Products"]),
    b("Speedmaster", "", "hardware"),
    b("SSS", "", "motor"),
    b("Swordfish", "", "esc"),
    b("Zippkits", "", "hull hardware", ["Zipp Kits", "Zipp"]),
  ]),
];

/**
 * The names most people in each corner of the hobby reach for first. These
 * are shown ahead of the rest of their group before anything is typed, so
 * the list opens on familiar names instead of whatever sorts first
 * alphabetically. It is a judgement call: adjust it as the hobby shifts.
 * Every name here must also be in the list above, which the tests check.
 */
export const popularBrands: ReadonlySet<string> = new Set([
  // Cars, trucks and crawlers
  "Traxxas",
  "Arrma",
  "Losi",
  "Team Associated",
  "Axial",
  "Element RC",
  "Tamiya",
  "Kyosho",
  "Redcat",
  "Tekno RC",
  "Vanquish Products",
  "RC4WD",
  // Surface electronics
  "Hobbywing",
  "Castle Creations",
  "Spektrum",
  "Tekin",
  "Futaba",
  "Sanwa",
  "FlySky",
  "RadioMaster",
  "Savox",
  "ProTek RC",
  "Reefs RC",
  // Batteries
  "Gens Ace",
  "SMC",
  "CNHL",
  "Tattu",
  // Tires, bodies and upgrades
  "Pro-Line",
  "JConcepts",
  "RPM",
  "Hot Racing",
  "Injora",
  // Drones
  "iFlight",
  "GEPRC",
  "BetaFPV",
  "DJI",
  "T-Motor",
  "SpeedyBee",
  "Foxeer",
  "RunCam",
  "HQProp",
  "Gemfan",
  "TBS",
  // Planes
  "E-flite",
  "FMS",
  "Freewing",
  "HobbyZone",
  "Hangar 9",
  "APC",
  // Helicopters
  "Align",
  "SAB",
  "OMPHobby",
  "Blade",
  "Goosky",
  "Mikado",
  // Boats
  "Pro Boat",
  "TFL Hobby",
  // Engines
  "O.S. Engines",
]);
