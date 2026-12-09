/**
 * Style-bar pointerdown can blur the annotation input with relatedTarget=null
 * in some browsers. Suppress one commit cycle when chrome is being used.
 */

let suppressAnnotateBlurUntil = 0;

export function markDrawingChromePointer() {
  suppressAnnotateBlurUntil = Date.now() + 400;
}

export function shouldSuppressAnnotateBlur() {
  return Date.now() < suppressAnnotateBlurUntil;
}
