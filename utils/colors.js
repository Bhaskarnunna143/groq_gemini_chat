const ESCAPE = '\x1b';
const RESET = `${ESCAPE}[0m`;

const codes = {
  bold: '1',
  dim: '2',
  italic: '3',
  underline: '4',
  
  // Foreground Colors
  black: '30',
  red: '31',
  green: '32',
  yellow: '33',
  blue: '34',
  magenta: '35',
  cyan: '36',
  white: '37',
  gray: '90',
  
  // Bright colors
  brightRed: '91',
  brightGreen: '92',
  brightYellow: '93',
  brightBlue: '94',
  brightMagenta: '95',
  brightCyan: '96',
};

const colors = {};

Object.entries(codes).forEach(([name, code]) => {
  colors[name] = (text) => `${ESCAPE}[${code}m${text}${RESET}`;
});

export default colors;
export { RESET };
