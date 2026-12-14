// Timing reference only: the three Nexus Eclipse flights. They share a dock, not a crop.
import { createOrbit } from './orbit.mjs'

export const period = 6
// Seconds, centre x/y, tangent angle, speed, signed depth and bank.
// Positions are original design units relative to the N at (618,465).
const leave = [[0,308,-188,-45,0,0,0],[.38,280,-160,-45,0,0,.04]]
const dock = [[5.07,-144,152,-23,712,.45,-.23],[5.27,85,25,-35,1585,.26,.08],
 [5.55,311,-191,-45,0,0,0],[5.74,308,-188,-45,0,0,0],[period,308,-188,-45,0,0,0]]
const flights = {
 avatar: [
  [.65,304,-234,-103,305,-.18,.53],
  [.96,189,-296,-178,469,-.56,.78],
  [1.53,-123,-149,141,690,-.89,.09],
  [1.97,-262,36,110,434,-.07,-.51],
  [2.30,-226,176,41,487,.41,-.81],
  [2.63,-55,218,-12,843,.93,-.28],
  [2.98,231,67,-45,761,.79,.5],
  [3.36,331,-139,-96,410,.01,.92],
  [3.74,182,-234,-174,556,-.51,.71],
  [4.24,-160,-108,143,747,-.93,.01],
  [4.64,-275,82,96,444,-.06,-.56],
  [4.89,-224,156,20,423,.26,-.79]],
 banner: [
  [.78,609,-268,0,917,-.16,.49],
  [1.09,764,-158,100,516,-.26,.91],
  [1.34,548,-73,177,1379,-.52,.44],
  [1.74,-151,-73,177,1838,-.96,-.06],
  [2.12,-707,74,129,952,-.06,-.75],
  [2.43,-606,259,14,1291,.52,-.81],
  [2.80,47,230,-12,2248,1,-.12],
  [3.13,661,40,-29,1273,.64,.44],
  [3.40,807,-155,-96,687,.08,.92],
  [3.71,534,-272,-177,1514,-.47,.63],
  [4.16,-204,-151,158,1527,-.95,.1],
  [4.57,-535,91,96,674,-.11,-.52],
  [4.85,-363,201,1,983,.26,-.66]],
 wide: [
  [.71,434,-252,-4,503,-.14,.48],
  [1.03,529,-183,112,422,-.34,.93],
  [1.42,85,-121,169,1483,-.96,.07],
  [1.88,-347,19,116,625,-.12,-.42],
  [2.21,-229,216,19,1210,.46,-.78],
  [2.60,430,249,0,2344,.88,-.26],
  [3.00,1345,196,-12,1722,.91,.36],
  [3.32,1600,-36,-100,947,-.03,.89],
  [3.68,1174,-244,-171,2175,-.59,.6],
  [4.13,138,-194,170,1969,-.96,.01],
  [4.53,-340,2,117,880,-.3,-.59],
  [4.83,-310,165,24,522,.27,-.74]]
}
export const nexusKeys = Object.fromEntries(Object.entries(flights).map(([k, mid]) => [k, [...leave, ...mid, ...dock]]))

// Where each composition placed the track. Avatar: centre as a fraction of the square and the
// square's size in track units. Banner and wide: pixel centre on 1920x1080 or 1920x640, and scale.
export const nexusLayout = { avatar: [.476, .508, 910], banner: [960, 390, 1], wide: [425, 320, .82] }

export function nexusOrbit(layout, seconds = period) {
  if (!Object.hasOwn(nexusKeys, layout)) throw new RangeError('Choose avatar, banner or wide')
  return createOrbit(nexusKeys[layout], {
    duration: seconds, smoothing: .069, depthScale: layout === 'wide' ? .38 : .46,
    holdHeading: [[0, .38, -45], [5.55, period, -45]],
    thrust: [.12, .48, 5.26, 5.6]
  })
}
