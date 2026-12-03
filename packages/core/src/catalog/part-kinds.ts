import type { VehicleType } from "../schemas";
import type { PartGroup, PartKind } from "./types";

/*
 * The kinds of part offered in the "Kind of part" field, for each kind of
 * rig. The order within a rig type is the order people see before they
 * type, so the parts changed most often come first.
 *
 * To add one: add a line. `slot` is what gets stored, in lower case.
 */

const surface: VehicleType[] = ["car", "truck", "crawler"];
const air: VehicleType[] = ["plane", "helicopter", "drone"];
const all: VehicleType[] = [...surface, ...air, "boat"];

function kind(
  label: string,
  group: PartGroup,
  types: VehicleType[],
  aliases: string[] = [],
): PartKind {
  return { slot: label.toLowerCase(), label, group, types, aliases };
}

export const partKinds: readonly PartKind[] = [
  // Power and control, on almost everything
  kind("ESC", "esc", all, ["speed controller", "speed control", "speedo"]),
  kind("Motor", "motor", all, ["brushless", "brushed", "power system"]),
  kind("Battery", "battery", all, ["lipo", "pack", "cells"]),
  kind("Receiver", "receiver", all, ["rx"]),
  kind("Radio", "radio", all, ["transmitter", "tx", "controller", "remote"]),
  kind("Servo", "servo", ["plane", "boat", "drone"], ["servos"]),
  kind("Steering servo", "servo", surface, ["servo"]),
  kind("BEC", "esc", all, ["voltage regulator"]),
  kind("Lights", "lights", all, ["led", "light kit", "light bar"]),

  // Cars, trucks and crawlers
  kind("Body", "body", [...surface, "boat"], ["shell", "lid"]),
  kind("Tires", "tires", surface, ["tyres", "rubber"]),
  kind("Wheels", "wheels", surface, ["rims", "beadlocks"]),
  kind("Shocks", "suspension", surface, ["dampers", "coilovers"]),
  kind("Springs", "suspension", surface),
  kind("Arms", "suspension", surface, [
    "a-arms",
    "suspension arms",
    "wishbones",
  ]),
  kind("Shock towers", "suspension", surface, ["tower"]),
  kind("Sway bars", "suspension", surface, ["anti-roll bars"]),
  kind("Chassis", "chassis", surface, ["frame rails", "tub"]),
  kind("Chassis brace", "chassis", surface, ["brace"]),
  kind("Bumper", "chassis", surface, ["bumpers"]),
  kind("Skid plate", "chassis", surface, ["skid"]),
  kind("Wing", "body", ["car", "truck"], ["spoiler"]),
  kind("Wheelie bar", "chassis", ["car", "truck"]),
  kind("Pinion gear", "drivetrain", surface, ["pinion"]),
  kind("Spur gear", "drivetrain", surface, ["spur"]),
  kind("Differential", "drivetrain", surface, ["diff", "diffs"]),
  kind("Driveshafts", "drivetrain", surface, ["cvd", "axles", "dogbones"]),
  kind("Center driveshaft", "drivetrain", surface),
  kind("Transmission", "drivetrain", surface, ["gearbox", "trans"]),
  kind("Slipper clutch", "drivetrain", ["car", "truck"], ["slipper"]),
  kind("Bearings", "hardware", all),
  kind("Hubs", "suspension", surface, ["knuckles", "c-hubs", "hub carriers"]),
  kind("Steering", "suspension", surface, ["bellcrank", "servo saver", "rack"]),
  kind("Servo horn", "hardware", [...surface, "plane", "boat"]),
  kind("Motor mount", "hardware", [...surface, "plane", "boat"]),
  kind("Motor fan", "hardware", surface, ["fan", "cooling fan"]),
  kind(
    "Engine",
    "engine",
    [...surface, "plane", "helicopter", "boat"],
    ["nitro", "gas"],
  ),
  kind(
    "Exhaust",
    "engine",
    [...surface, "plane", "helicopter", "boat"],
    ["pipe", "muffler", "header"],
  ),
  kind("Clutch", "drivetrain", ["car", "truck", "helicopter", "boat"]),
  kind("Fuel tank", "hardware", [...surface, "plane", "helicopter", "boat"]),

  // Crawlers
  kind("Axles", "drivetrain", ["crawler"], ["portal axles", "portals"]),
  kind("Links", "suspension", ["crawler"], ["link kit"]),
  kind("Winch", "winch", ["crawler", "truck"], ["servo winch"]),
  kind("Sliders", "chassis", ["crawler"], ["rock sliders"]),
  kind(
    "Tire foams",
    "tires",
    ["crawler", "car", "truck"],
    ["foams", "inserts"],
  ),
  kind("Brass weights", "hardware", ["crawler"], ["brass", "weights"]),
  kind("Transfer case", "drivetrain", ["crawler"]),

  // Drones
  kind("Frame", "frame", ["drone"]),
  kind(
    "Flight controller",
    "flight-controller",
    ["drone", "plane"],
    ["fc", "stack", "aio"],
  ),
  kind(
    "Props",
    "props",
    ["drone", "plane", "boat"],
    ["propellers", "propeller", "prop"],
  ),
  kind(
    "VTX",
    "vtx",
    ["drone", "plane"],
    ["video transmitter", "air unit", "o3", "o4"],
  ),
  kind(
    "Camera",
    "camera",
    ["drone", "plane", "car", "truck", "crawler"],
    ["fpv camera", "action camera"],
  ),
  kind("Antenna", "antenna", air, ["vtx antenna"]),
  kind("GPS", "gps", ["drone", "plane"], ["gnss"]),
  kind("Arms", "frame", ["drone"], ["frame arms"]),
  kind("Capacitor", "hardware", ["drone"], ["cap"]),
  kind("Buzzer", "hardware", ["drone", "plane"], ["beeper"]),

  // Planes
  kind(
    "Landing gear",
    "landing-gear",
    ["plane", "helicopter"],
    ["retracts", "undercarriage", "skids"],
  ),
  kind("Wing", "body", ["plane"], ["wings"]),
  kind("Spinner", "hardware", ["plane"]),
  kind("Gyro", "gyro", ["plane"], ["stabilizer", "as3x", "aura"]),
  kind("EDF unit", "motor", ["plane"], ["edf", "ducted fan"]),
  kind("Turbine", "engine", ["plane", "helicopter"], ["jet engine"]),
  kind("Control horns", "hardware", ["plane"], ["pushrods", "linkages"]),
  kind("Floats", "landing-gear", ["plane"]),

  // Helicopters
  kind("Main blades", "blades", ["helicopter"], ["mains", "rotor blades"]),
  kind("Tail blades", "blades", ["helicopter"]),
  kind(
    "Flybarless unit",
    "gyro",
    ["helicopter"],
    ["fbl", "gyro", "vbar", "flight controller"],
  ),
  kind("Cyclic servos", "servo", ["helicopter"], ["swash servos"]),
  kind("Tail servo", "servo", ["helicopter"], ["rudder servo"]),
  kind("Canopy", "body", ["helicopter", "plane", "drone"]),
  kind("Main gear", "drivetrain", ["helicopter"]),
  kind("Tail boom", "chassis", ["helicopter"], ["boom"]),
  kind("Rotor head", "drivetrain", ["helicopter"], ["head", "swashplate"]),
  kind("Tail rotor", "drivetrain", ["helicopter"], ["tail case", "tail hub"]),
  kind("Governor", "esc", ["helicopter"]),

  // Boats
  kind("Hull", "hull", ["boat"]),
  kind("Rudder", "hardware", ["boat"]),
  kind("Flex shaft", "drivetrain", ["boat"], ["flex cable", "driveline"]),
  kind("Strut", "hardware", ["boat"], ["stinger"]),
  kind("Trim tabs", "hardware", ["boat"], ["turn fins"]),
  kind("Water cooling", "hardware", ["boat"], ["water jacket", "pickup"]),
  kind("Hatch", "hull", ["boat"], ["hatch tape", "canopy"]),
  kind("Sails", "hull", ["boat"], ["sail", "rig"]),
];
