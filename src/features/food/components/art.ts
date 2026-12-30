/**
 * The small food pictures. The same textures fill the pieces of the plates, so a piece can be
 * recognized. Pictures, not interface colours, so they are the same in light and dark. Our own.
 */
export type Mark =
  | { dots: readonly (readonly [x: number, y: number])[]; radius: number; color: string }
  | { path: string; width: number; color: string };
export type Art = { fill: string; marks: readonly Mark[] };

const dots = (
  color: string,
  radius: number,
  ...at: readonly (readonly [number, number])[]
): Mark => ({ dots: at, radius, color });
const line = (color: string, width: number, path: string): Mark => ({ path, width, color });

const art: Record<string, Art> = {
  egg: { fill: '#FBF3E2', marks: [dots('#F3B230', 7, [12, 12], [34, 30])] },
  grain: { fill: '#E4CB97', marks: [dots('#B08B4C', 3, [10, 10], [29, 14], [16, 30], [36, 34])] },
  bread: {
    fill: '#DDB37C',
    marks: [dots('#A06C38', 2.6, [8, 9], [22, 16], [36, 7], [13, 30], [31, 33], [40, 22])],
  },
  dairy: { fill: '#F6EEDC', marks: [line('#D3BE96', 3, 'M4 16q8-9 16 0t16 0M4 34q8-9 16 0t16 0')] },
  fruit: {
    fill: '#E2655B',
    marks: [dots('#FBD0C6', 2.6, [10, 11], [30, 9], [20, 25], [37, 31], [9, 36])],
  },
  banana: { fill: '#F3D656', marks: [dots('#C9A52C', 2, [14, 14], [32, 28])] },
  veg: { fill: '#7FB069', marks: [line('#4C7D3C', 3.5, 'M8 10l9 5M27 34l9-5M29 12l5-6M9 34l6-5')] },
  nuts: { fill: '#B5814F', marks: [dots('#7F5227', 4.5, [11, 12], [31, 16], [20, 34])] },
  fatty: { fill: '#F0DA82', marks: [] },
  chicken: { fill: '#D08D4B', marks: [line('#84481D', 4, 'M-2 34L34-2M12 46L46 12')] },
  meat: { fill: '#8A4732', marks: [dots('#C48263', 4, [10, 14], [32, 10], [24, 33])] },
  fish: {
    fill: '#EE9A7B',
    marks: [line('#FFD9CA', 3, 'M-2 14q12-9 24 0t24 0M-2 34q12-9 24 0t24 0')],
  },
  rice: {
    fill: '#F1EEE4',
    marks: [line('#B8B09B', 3, 'M7 9l6 3M24 6l5-3M34 17l6 3M12 25l5-4M27 31l6 2M8 37l6-2')],
  },
  beans: { fill: '#7A3F37', marks: [dots('#B77468', 4.5, [11, 12], [33, 18], [17, 34])] },
  mixed: {
    fill: '#E3A94B',
    marks: [dots('#5C8A3A', 4, [10, 11], [34, 30]), dots('#B4442E', 4, [31, 9], [12, 34])],
  },
  burger: {
    fill: '#D99A4E',
    marks: [line('#7FB069', 6, 'M0 17h44'), line('#6F3A28', 10, 'M0 26h44')],
  },
  pizza: { fill: '#F0B446', marks: [dots('#C24A32', 6.5, [12, 13], [33, 32])] },
  sweet: { fill: '#8A5A44', marks: [dots('#4B2C20', 3.5, [12, 12], [31, 18], [18, 33])] },
  drink: { fill: '#8E6446', marks: [line('#C7A184', 7, 'M0 14h44')] },
  shake: { fill: '#C6A78C', marks: [line('#EADBCD', 7, 'M0 22h44')] },
  bar: { fill: '#6E4A38', marks: [line('#A77B5F', 5, 'M0 12h44M0 32h44')] },
  own: { fill: '#8F95D3', marks: [dots('#C3C7EE', 4, [12, 12], [32, 30])] },
};
export const pictures = Object.keys(art);
/** A picture that this version of the app does not know looks like an own food. */
export const pictureKey = (picture: string) => (picture in art ? picture : 'own');
export const artFor = (picture: string): Art => art[pictureKey(picture)]!;
