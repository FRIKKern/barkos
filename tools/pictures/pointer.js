/* A photograph of the desk has no pointer in it. This draws the one that would be there: the arrow, or on a phone the mark of a finger. It runs in the page. */

const SVG = 'http://www.w3.org/2000/svg';
/** Both have the point they are at in 0,0: the tip of the arrow, and the middle of the finger. */
const ARROW = 'M0 0V16.5L3.8 12.9L6.2 18.6L8.9 17.4L6.5 11.8H11.7Z';
const FINGER = 'M-20 0A20 20 0 0 0 20 0A20 20 0 0 0 -20 0Z';

/** @type {SVGPathElement | null} */
let drawn = null;

/** @param {{ x: number, y: number, light: number, size: number, isFinger: boolean }} how `light`: 0 to 1, and at 0 nothing is seen of it */
globalThis.point = ({ x, y, light, size, isFinger }) => {
  if (!drawn) {
    const paper = document.createElementNS(SVG, 'svg');
    Object.assign(paper.style, { position: 'fixed', left: '0', top: '0', width: '1px', height: '1px', overflow: 'visible', pointerEvents: 'none', zIndex: '2147483647' });
    drawn = document.createElementNS(SVG, 'path');
    drawn.setAttribute('d', isFinger ? FINGER : ARROW);
    Object.assign(drawn.style, { fill: isFinger ? 'rgb(128 128 128 / .4)' : '#000', stroke: '#fff', strokeWidth: '1.5px', strokeLinejoin: 'round', paintOrder: 'stroke' });
    paper.append(drawn);
    document.body.append(paper);
  }
  drawn.style.transform = `translate(${x}px, ${y}px) scale(${size})`;
  drawn.style.opacity = String(light);
};
