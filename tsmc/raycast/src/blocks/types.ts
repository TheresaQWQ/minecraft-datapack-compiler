import { execute } from "@mc-compiler/stdlib";
import { tag } from "@mc-compiler/stdlib";
import {
  BOX_X0,
  BOX_Y0,
  BOX_Z0,
  BOX_X1,
  BOX_Y1,
  BOX_Z1,
  T_TOUCH_EDGE,
  T_TOUCH_EDGE_COMPLEX,
  T_TOUCH_MARK,
} from "../sys/sys";
import { set } from "../sys/score";
import { cubeMain } from "../core/cube";
import { complexCube } from "../core/complex-cube";

export function box(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
): void {
  set(BOX_X0, x0);
  set(BOX_Y0, y0);
  set(BOX_Z0, z0);
  set(BOX_X1, x1);
  set(BOX_Y1, y1);
  set(BOX_Z1, z1);
  cubeMain();
}

export function boxComplex(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
): void {
  set(BOX_X0, x0);
  set(BOX_Y0, y0);
  set(BOX_Z0, z0);
  set(BOX_X1, x1);
  set(BOX_Y1, y1);
  set(BOX_Z1, z1);
  complexCube();
}

export function finishComplex(): void {
  execute()
    .ifEntity(`@e[tag=${T_TOUCH_MARK}]`)
    .run(() => tag("@s", "add", T_TOUCH_EDGE));
  execute()
    .ifEntity(`@e[tag=${T_TOUCH_MARK}]`)
    .run(() => tag("@s", "add", T_TOUCH_EDGE_COMPLEX));
}

export function fullBlock(): void {
  box(0, 0, 0, 1000, 1000, 1000);
}

function slabBottom(): void {
  box(0, 0, 0, 1000, 500, 1000);
}
function slabTop(): void {
  box(0, 500, 0, 1000, 1000, 1000);
}
function slabDouble(): void {
  box(0, 0, 0, 1000, 1000, 1000);
}

export function slab(): void {
  execute().ifBlock("~ ~ ~", "#minecraft:slabs[type=bottom]").run(slabBottom);
  execute().ifBlock("~ ~ ~", "#minecraft:slabs[type=top]").run(slabTop);
  execute().ifBlock("~ ~ ~", "#minecraft:slabs[type=double]").run(slabDouble);
}

function fencePost(): void {
  boxComplex(375, 0, 375, 625, 1000, 625);
}
function fenceNorth(): void {
  boxComplex(375, 0, 0, 625, 1000, 375);
}
function fenceSouth(): void {
  boxComplex(375, 0, 625, 625, 1000, 1000);
}
function fenceEast(): void {
  boxComplex(625, 0, 375, 1000, 1000, 625);
}
function fenceWest(): void {
  boxComplex(0, 0, 375, 375, 1000, 625);
}

export function fence(): void {
  fencePost();
  execute().ifBlock("~ ~ ~", "#minecraft:fences[north=true]").run(fenceNorth);
  execute().ifBlock("~ ~ ~", "#minecraft:fences[south=true]").run(fenceSouth);
  execute().ifBlock("~ ~ ~", "#minecraft:fences[east=true]").run(fenceEast);
  execute().ifBlock("~ ~ ~", "#minecraft:fences[west=true]").run(fenceWest);
  finishComplex();
}

function panePost(): void {
  boxComplex(437, 0, 437, 563, 1000, 563);
}
function paneNorth(): void {
  boxComplex(437, 0, 0, 563, 1000, 437);
}
function paneSouth(): void {
  boxComplex(437, 0, 563, 563, 1000, 1000);
}
function paneEast(): void {
  boxComplex(563, 0, 437, 1000, 1000, 563);
}
function paneWest(): void {
  boxComplex(0, 0, 437, 437, 1000, 563);
}

export function pane(): void {
  panePost();
  execute()
    .ifBlock("~ ~ ~", "#raycast:glass_pane_like[north=true]")
    .run(paneNorth);
  execute()
    .ifBlock("~ ~ ~", "#raycast:glass_pane_like[south=true]")
    .run(paneSouth);
  execute()
    .ifBlock("~ ~ ~", "#raycast:glass_pane_like[east=true]")
    .run(paneEast);
  execute()
    .ifBlock("~ ~ ~", "#raycast:glass_pane_like[west=true]")
    .run(paneWest);
  finishComplex();
}

function stairSlabBottom(): void {
  boxComplex(0, 0, 0, 1000, 500, 1000);
}
function stairSlabTop(): void {
  boxComplex(0, 500, 0, 1000, 1000, 1000);
}
function stairQuarterBottomEast(): void {
  boxComplex(500, 500, 0, 1000, 1000, 1000);
}
function stairQuarterBottomWest(): void {
  boxComplex(0, 500, 0, 500, 1000, 1000);
}
function stairQuarterBottomNorth(): void {
  boxComplex(0, 500, 0, 1000, 1000, 500);
}
function stairQuarterBottomSouth(): void {
  boxComplex(0, 500, 500, 1000, 1000, 1000);
}
function stairQuarterTopEast(): void {
  boxComplex(500, 0, 0, 1000, 500, 1000);
}
function stairQuarterTopWest(): void {
  boxComplex(0, 0, 0, 500, 500, 1000);
}
function stairQuarterTopNorth(): void {
  boxComplex(0, 0, 0, 1000, 500, 500);
}
function stairQuarterTopSouth(): void {
  boxComplex(0, 0, 500, 1000, 500, 1000);
}

export function stair(): void {
  execute()
    .ifBlock("~ ~ ~", "#minecraft:stairs[half=bottom]")
    .run(stairSlabBottom);
  execute().ifBlock("~ ~ ~", "#minecraft:stairs[half=top]").run(stairSlabTop);
  execute()
    .ifBlock("~ ~ ~", "#minecraft:stairs[half=bottom,facing=east]")
    .run(stairQuarterBottomEast);
  execute()
    .ifBlock("~ ~ ~", "#minecraft:stairs[half=bottom,facing=west]")
    .run(stairQuarterBottomWest);
  execute()
    .ifBlock("~ ~ ~", "#minecraft:stairs[half=bottom,facing=north]")
    .run(stairQuarterBottomNorth);
  execute()
    .ifBlock("~ ~ ~", "#minecraft:stairs[half=bottom,facing=south]")
    .run(stairQuarterBottomSouth);
  execute()
    .ifBlock("~ ~ ~", "#minecraft:stairs[half=top,facing=east]")
    .run(stairQuarterTopEast);
  execute()
    .ifBlock("~ ~ ~", "#minecraft:stairs[half=top,facing=west]")
    .run(stairQuarterTopWest);
  execute()
    .ifBlock("~ ~ ~", "#minecraft:stairs[half=top,facing=north]")
    .run(stairQuarterTopNorth);
  execute()
    .ifBlock("~ ~ ~", "#minecraft:stairs[half=top,facing=south]")
    .run(stairQuarterTopSouth);
  finishComplex();
}

function wallPost(): void {
  boxComplex(250, 0, 250, 750, 1000, 750);
}
function wallEastLow(): void {
  boxComplex(500, 0, 313, 1000, 875, 687);
}
function wallEastTall(): void {
  boxComplex(500, 0, 313, 1000, 1000, 687);
}
function wallWestLow(): void {
  boxComplex(0, 0, 313, 500, 875, 687);
}
function wallWestTall(): void {
  boxComplex(0, 0, 313, 500, 1000, 687);
}
function wallNorthLow(): void {
  boxComplex(313, 0, 0, 687, 875, 500);
}
function wallNorthTall(): void {
  boxComplex(313, 0, 0, 687, 1000, 500);
}
function wallSouthLow(): void {
  boxComplex(313, 0, 500, 687, 875, 1000);
}
function wallSouthTall(): void {
  boxComplex(313, 0, 500, 687, 1000, 1000);
}

export function wall(): void {
  execute().ifBlock("~ ~ ~", "#minecraft:walls[up=true]").run(wallPost);
  execute().ifBlock("~ ~ ~", "#minecraft:walls[east=low]").run(wallEastLow);
  execute().ifBlock("~ ~ ~", "#minecraft:walls[east=tall]").run(wallEastTall);
  execute().ifBlock("~ ~ ~", "#minecraft:walls[west=low]").run(wallWestLow);
  execute().ifBlock("~ ~ ~", "#minecraft:walls[west=tall]").run(wallWestTall);
  execute().ifBlock("~ ~ ~", "#minecraft:walls[north=low]").run(wallNorthLow);
  execute().ifBlock("~ ~ ~", "#minecraft:walls[north=tall]").run(wallNorthTall);
  execute().ifBlock("~ ~ ~", "#minecraft:walls[south=low]").run(wallSouthLow);
  execute().ifBlock("~ ~ ~", "#minecraft:walls[south=tall]").run(wallSouthTall);
  finishComplex();
}

function doorPanelSouth(): void {
  box(0, 0, 0, 1000, 1000, 188);
}
function doorPanelNorth(): void {
  box(0, 0, 812, 1000, 1000, 1000);
}
function doorPanelEast(): void {
  box(0, 0, 0, 188, 1000, 1000);
}
function doorPanelWest(): void {
  box(812, 0, 0, 1000, 1000, 1000);
}

export function door(): void {
  execute()
    .ifBlock("~ ~ ~", "#minecraft:doors[open=false,facing=south]")
    .run(doorPanelSouth);
  execute()
    .ifBlock("~ ~ ~", "#minecraft:doors[open=false,facing=north]")
    .run(doorPanelNorth);
  execute()
    .ifBlock("~ ~ ~", "#minecraft:doors[open=false,facing=east]")
    .run(doorPanelEast);
  execute()
    .ifBlock("~ ~ ~", "#minecraft:doors[open=false,facing=west]")
    .run(doorPanelWest);
  execute()
    .ifBlock("~ ~ ~", "#minecraft:doors[open=true,hinge=left,facing=south]")
    .run(doorPanelEast);
  execute()
    .ifBlock("~ ~ ~", "#minecraft:doors[open=true,hinge=left,facing=north]")
    .run(doorPanelWest);
  execute()
    .ifBlock("~ ~ ~", "#minecraft:doors[open=true,hinge=left,facing=east]")
    .run(doorPanelNorth);
  execute()
    .ifBlock("~ ~ ~", "#minecraft:doors[open=true,hinge=left,facing=west]")
    .run(doorPanelSouth);
  execute()
    .ifBlock("~ ~ ~", "#minecraft:doors[open=true,hinge=right,facing=north]")
    .run(doorPanelWest);
  execute()
    .ifBlock("~ ~ ~", "#minecraft:doors[open=true,hinge=right,facing=south]")
    .run(doorPanelEast);
  execute()
    .ifBlock("~ ~ ~", "#minecraft:doors[open=true,hinge=right,facing=east]")
    .run(doorPanelNorth);
  execute()
    .ifBlock("~ ~ ~", "#minecraft:doors[open=true,hinge=right,facing=west]")
    .run(doorPanelSouth);
}

function trapdoorBottom(): void {
  box(0, 0, 0, 1000, 188, 1000);
}
function trapdoorTop(): void {
  box(0, 812, 0, 1000, 1000, 1000);
}
function trapdoorNorth(): void {
  box(0, 0, 812, 1000, 1000, 1000);
}
function trapdoorSouth(): void {
  box(0, 0, 0, 1000, 1000, 188);
}
function trapdoorEast(): void {
  box(0, 0, 0, 188, 1000, 1000);
}
function trapdoorWest(): void {
  box(812, 0, 0, 1000, 1000, 1000);
}

export function trapdoor(): void {
  execute()
    .ifBlock("~ ~ ~", "#minecraft:trapdoors[half=bottom,open=false]")
    .run(trapdoorBottom);
  execute()
    .ifBlock("~ ~ ~", "#minecraft:trapdoors[half=top,open=false]")
    .run(trapdoorTop);
  execute()
    .ifBlock("~ ~ ~", "#minecraft:trapdoors[facing=south,open=true]")
    .run(trapdoorSouth);
  execute()
    .ifBlock("~ ~ ~", "#minecraft:trapdoors[facing=north,open=true]")
    .run(trapdoorNorth);
  execute()
    .ifBlock("~ ~ ~", "#minecraft:trapdoors[facing=east,open=true]")
    .run(trapdoorEast);
  execute()
    .ifBlock("~ ~ ~", "#minecraft:trapdoors[facing=west,open=true]")
    .run(trapdoorWest);
}

export function carpet(): void {
  box(0, 0, 0, 1000, 62, 1000);
}
export function pressurePlate(): void {
  box(62, 0, 62, 938, 31, 938);
}
export function snowLayer(): void {
  box(0, 0, 0, 1000, 125, 1000);
}
export function cake(): void {
  box(62, 0, 62, 938, 500, 938);
}
export function cactus(): void {
  box(62, 0, 62, 938, 938, 938);
}
export function lilyPad(): void {
  box(62, 0, 62, 938, 15, 938);
}
export function farmland(): void {
  box(0, 0, 0, 1000, 937, 1000);
}
