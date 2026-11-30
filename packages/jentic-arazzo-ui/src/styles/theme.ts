import { palette, themeTokens } from './palette';

const STYLE_ID = 'arazzo-ui-theme';

// react flow bakes each arrowhead color into its marker id (`...color=#rrggbb`) and sets it
// as an inline style, so the markers can only be recolored by matching that id and using
// !important. the selectors are generated from the palette so they can't drift from the edges.
const arrowheadTokens = {
  fgLighter: '--arazzo-fg-lighter',
  success: '--arazzo-success',
  danger: '--arazzo-danger',
  warning: '--arazzo-warning',
} as const;

const diagramCss = (): string => {
  const arrowheads = Object.entries(arrowheadTokens)
    .map(
      ([key, token]) =>
        `.arazzo-ui marker.react-flow__arrowhead[id*="color=${palette[key as keyof typeof arrowheadTokens]}"] polyline{stroke:var(${token})!important;fill:var(${token})!important;}`,
    )
    .join('');
  // background dots are drawn with a fill attribute, which any CSS rule overrides
  const dots = '.arazzo-ui .react-flow__background circle{fill:var(--arazzo-border);}';
  return arrowheads + dots;
};

/**
 * apply token defaults at the outermost viewer so nested panes inherit host overrides.
 * both :where() clauses keep the selector specificity at zero.
 */
export const injectTheme = (): void => {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const decls = Object.entries(themeTokens)
    .map(([name, value]) => `${name}:${value};`)
    .join('');
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `:where(.arazzo-ui,.arazzo-ui-standalone):not(:where(.arazzo-ui *,.arazzo-ui-standalone *)){${decls}}${diagramCss()}`;
  // prepend so host stylesheets of equal specificity come later and win
  document.head.prepend(style);
};
