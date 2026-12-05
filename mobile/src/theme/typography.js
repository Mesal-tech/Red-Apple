import { StyleSheet, Text, TextInput } from 'react-native';

export const APP_FONTS = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
};

const SYSTEM_FONT_FAMILIES = new Set([
  'System',
  'sans-serif',
  'sans-serif-medium',
  'sans-serif-light',
  'sans-serif-thin',
  'sans-serif-condensed',
  'Roboto',
]);

export function resolveAppFontFamily(fontWeight) {
  if (!fontWeight) return APP_FONTS.regular;
  const weightStr = String(fontWeight).toLowerCase();
  if (weightStr === '800' || weightStr === '900' || weightStr === 'heavy' || weightStr === 'black') {
    return APP_FONTS.extrabold;
  }
  if (weightStr === '700' || weightStr === 'bold') {
    return APP_FONTS.bold;
  }
  if (weightStr === '600' || weightStr === 'semibold') {
    return APP_FONTS.semibold;
  }
  if (weightStr === '500' || weightStr === 'medium') {
    return APP_FONTS.medium;
  }
  return APP_FONTS.regular;
}

let isApplied = false;
let isFontLoaded = false;

export function setTypographyLoaded(loaded) {
  isFontLoaded = Boolean(loaded);
}

function withAppFontProps(type, props, deferClassName = false) {
  if (!isFontLoaded || (type !== Text && type !== TextInput)) {
    return props;
  }
  if (deferClassName && typeof props?.className === 'string' && props.className.length > 0) {
    return props;
  }
  const flatStyle = StyleSheet.flatten(props?.style);
  const existingFamily = flatStyle?.fontFamily;
  if (existingFamily && !SYSTEM_FONT_FAMILIES.has(existingFamily)) {
    return props;
  }
  const mappedFamily = resolveAppFontFamily(flatStyle?.fontWeight);
  return {
    ...props,
    style: [
      props?.style,
      {
        fontFamily: mappedFamily,
        fontWeight: undefined,
      },
    ],
  };
}

function patchMethod(target, key, wrap) {
  if (!target) return;
  const descriptor = Object.getOwnPropertyDescriptor(target, key);
  if (descriptor && !descriptor.writable && typeof descriptor.set !== 'function') {
    return;
  }
  const original = target[key];
  if (typeof original !== 'function' || original.__appFontPatched) {
    return;
  }
  const wrapped = wrap(original);
  wrapped.__appFontPatched = true;
  target[key] = wrapped;
}

function patchJsxExports(mod, deferClassName) {
  if (!mod) return;
  patchMethod(mod, 'jsx', (orig) => (type, props, key) =>
    orig(type, withAppFontProps(type, props, deferClassName), key)
  );
  patchMethod(mod, 'jsxs', (orig) => (type, props, key) =>
    orig(type, withAppFontProps(type, props, deferClassName), key)
  );
  patchMethod(
    mod,
    'jsxDEV',
    (orig) => (type, props, key, isStaticChildren, source, self) =>
      orig(type, withAppFontProps(type, props, deferClassName), key, isStaticChildren, source, self)
  );
  patchMethod(
    mod,
    'createInteropElement',
    (orig) => (type, props, ...children) =>
      orig(type, withAppFontProps(type, props, deferClassName), ...children)
  );
}

export function applyGlobalTypography() {
  if (isApplied) return;
  isApplied = true;

  try {
    patchJsxExports(require('react/jsx-runtime'), false);
  } catch (_) {}

  try {
    patchJsxExports(require('react/jsx-dev-runtime'), false);
  } catch (_) {}

  try {
    patchJsxExports(require('react-native-css-interop/jsx-runtime'), true);
  } catch (_) {}

  try {
    patchJsxExports(require('react-native-css-interop/jsx-dev-runtime'), true);
  } catch (_) {}

  try {
    const reactModule = require('react');
    patchMethod(reactModule, 'createElement', (orig) => (type, props, ...children) =>
      orig(type, withAppFontProps(type, props, false), ...children)
    );
  } catch (_) {}
}
