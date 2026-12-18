const COLOR_PROPS = ['/color$/', 'background-color', 'fill', 'stroke'];

export default {
  plugins: ['stylelint-declaration-strict-value'],
  rules: {
    'color-no-hex': true,
    'color-named': 'never',
    'function-disallowed-list': ['rgb', 'rgba', 'hsl', 'hsla'],
    'unit-disallowed-list': [['px', 'ms', 's'], { ignoreMediaFeatureNames: { px: ['min-width', 'max-width'] } }],
    'scale-unlimited/declaration-strict-value': [
      [
        ...COLOR_PROPS,
        'font-size',
        'font-family',
        'z-index',
        'border-radius',
        'box-shadow',
        'transition-duration',
        'animation-duration',
        '/^(margin|padding|gap)/',
      ],
      {
        ignoreValues: ['0', 'auto', 'inherit', 'currentColor', 'transparent', 'none', '100%'],
        ignoreFunctions: false,
        message: 'Use a design token (var(--…)) for ${property}.',
      },
    ],
    'declaration-property-value-disallowed-list': {
      outline: ['none', '0'],
      'outline-width': ['0'],
    },
  },
};
